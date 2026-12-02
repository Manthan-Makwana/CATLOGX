import type { Request, Response } from 'express';
import {
  registerCustomerAccount,
  loginWithEmailOrUsername,
  updateOwnProfile,
  deleteOwnAccount,
  getUserPreferences,
  updateUserPreferences,
  rotateRefreshSession,
  revokeRefreshSession,
  hashPassword,
} from '../services/authService.js';
import { User } from '../models/User.js';
import { sendSuccess } from '../utils/http.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { recordAuditLog } from '../services/auditService.js';

const REFRESH_COOKIE_NAME = 'catalogx_refresh';

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });
}

export async function register(req: Request, res: Response): Promise<void> {
  const { name, username, email, password } = req.body;
  const result = await registerCustomerAccount(
    { name, username, email, password },
    { userAgent: req.headers['user-agent'], ipAddress: req.ip }
  );

  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, {
    statusCode: 201,
    data: {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
    message: 'Account created successfully',
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const identifier = String(req.body.identifier || req.body.email || '');
  const { password } = req.body;
  const result = await loginWithEmailOrUsername(identifier, password, {
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
  });

  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, {
    data: {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
    message: 'Authenticated successfully',
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const token =
    (typeof req.cookies?.[REFRESH_COOKIE_NAME] === 'string' &&
      req.cookies[REFRESH_COOKIE_NAME]) ||
    (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '');

  const result = await rotateRefreshSession(token, {
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
  });

  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, {
    data: {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
  });
}

export async function logout(req: Request, res: Response): Promise<void> {
  const token =
    (typeof req.cookies?.[REFRESH_COOKIE_NAME] === 'string' &&
      req.cookies[REFRESH_COOKIE_NAME]) ||
    (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined);

  await revokeRefreshSession(token);
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
  sendSuccess(res, { data: { loggedOut: true }, message: 'Session ended' });
}

export async function me(req: Request, res: Response): Promise<void> {
  const user = await User.findById(req.user?.id).lean();
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  sendSuccess(res, { data: user });
}

export async function patchMe(req: Request, res: Response): Promise<void> {
  const updated = await updateOwnProfile(req.user!.id, req.body, { ipAddress: req.ip });
  sendSuccess(res, { data: updated, message: 'Profile updated successfully' });
}

export async function deleteMe(req: Request, res: Response): Promise<void> {
  await deleteOwnAccount(req.user!.id, req.body.password, { ipAddress: req.ip });
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
  sendSuccess(res, { data: { deleted: true }, message: 'Account permanently deleted' });
}

export async function getMyPreferences(req: Request, res: Response): Promise<void> {
  const prefs = await getUserPreferences(req.user!.id);
  sendSuccess(res, { data: prefs });
}

export async function putMyPreferences(req: Request, res: Response): Promise<void> {
  const prefs = await updateUserPreferences(req.user!.id, req.body);
  sendSuccess(res, { data: prefs, message: 'Preferences synced to account' });
}

export async function listUsers(_req: Request, res: Response): Promise<void> {
  const users = await User.find().sort({ createdAt: -1 }).lean();
  sendSuccess(res, { data: users });
}

export async function createStaffUser(req: Request, res: Response): Promise<void> {
  const { name, username, email, password, role } = req.body;
  const existing = await User.findOne({ email: email.toLowerCase() }).lean();
  if (existing) {
    throw new AppError('User with this email already exists', 409, 'DUPLICATE_EMAIL');
  }
  if (username) {
    const dupUser = await User.findOne({ username: username.toLowerCase() }).lean();
    if (dupUser) {
      throw new AppError(`User ID "${username}" is already taken`, 409, 'DUPLICATE_USERNAME');
    }
  }
  const passwordHash = await hashPassword(password);
  const created = await User.create({
    name,
    ...(username ? { username: username.toLowerCase() } : {}),
    email: email.toLowerCase(),
    passwordHash,
    role,
  });
  await recordAuditLog({
    actor: req.user,
    action: 'USER_CREATE',
    entityType: 'User',
    entityId: created._id.toString(),
    summary: `Created staff account ${created.email} (${created.role})`,
  });
  sendSuccess(res, { statusCode: 201, data: created.toJSON(), message: 'Staff user created' });
}

export async function updateStaffUser(req: Request, res: Response): Promise<void> {
  const user = await User.findById(String(req.params.id));
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  if (req.user?.id === user._id.toString() && req.body.isActive === false) {
    throw new AppError('You cannot deactivate your own account', 400, 'SELF_DEACTIVATE');
  }
  Object.assign(user, req.body);
  await user.save();
  sendSuccess(res, { data: user.toJSON(), message: 'User updated' });
}
