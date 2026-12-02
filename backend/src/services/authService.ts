import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User, type IUser, type UserRole } from '../models/User.js';
import { Product } from '../models/Product.js';
import { ProductAlert } from '../models/ProductAlert.js';
import { UserNotification } from '../models/UserNotification.js';
import { Shortlist } from '../models/Shortlist.js';
import { Enquiry } from '../models/Enquiry.js';
import { SupportTicket } from '../models/SupportTicket.js';
import { RefreshSession } from '../models/RefreshSession.js';
import { getJwtSecret } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { recordAuditLog } from './auditService.js';

const ACCESS_TOKEN_TTL = '30m';
const REFRESH_TTL_DAYS = 7;

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function signAccessToken(user: { id: string; role: UserRole }): string {
  return jwt.sign({ sub: user.id, role: user.role, type: 'access' }, getJwtSecret(), {
    expiresIn: ACCESS_TOKEN_TTL,
  });
}

async function issueSessionTokens(
  user: IUser,
  meta: { userAgent?: string; ipAddress?: string }
): Promise<{
  user: Omit<IUser, 'passwordHash'>;
  accessToken: string;
  refreshToken: string;
}> {
  const accessToken = signAccessToken({ id: user._id.toString(), role: user.role });
  const refreshToken = crypto.randomBytes(48).toString('hex');
  const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

  await RefreshSession.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });

  const userJson = user.toJSON() as unknown as Omit<IUser, 'passwordHash'>;
  return { user: userJson, accessToken, refreshToken };
}

export async function registerCustomerAccount(
  input: {
    name: string;
    username: string;
    email: string;
    password: string;
  },
  meta: { userAgent?: string; ipAddress?: string }
) {
  const email = input.email.toLowerCase().trim();
  const username = input.username.toLowerCase().trim();

  const [existingEmail, existingUsername] = await Promise.all([
    User.findOne({ email }).select('_id').lean(),
    User.findOne({ username }).select('_id').lean(),
  ]);

  if (existingEmail) {
    throw new AppError('An account with this email already exists', 409, 'DUPLICATE_EMAIL');
  }
  if (existingUsername) {
    throw new AppError(`User ID "${username}" is already taken`, 409, 'DUPLICATE_USERNAME');
  }

  const passwordHash = await hashPassword(input.password);
  const created = await User.create({
    name: input.name.trim(),
    username,
    email,
    passwordHash,
    role: 'customer',
    isActive: true,
    lastLoginAt: new Date(),
  });

  await recordAuditLog({
    actor: { id: created._id.toString(), email: created.email, role: created.role },
    action: 'USER_REGISTER',
    entityType: 'User',
    entityId: created._id.toString(),
    summary: `New member registered (@${username})`,
    ipAddress: meta.ipAddress,
  });

  return issueSessionTokens(created, meta);
}

export async function loginWithEmailOrUsername(
  identifier: string,
  password: string,
  meta: { userAgent?: string; ipAddress?: string }
) {
  const normalized = identifier.toLowerCase().trim();
  const user = await User.findOne({
    $or: [{ email: normalized }, { username: normalized }],
  }).select('+passwordHash');

  if (!user || !user.isActive) {
    throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save();

  await recordAuditLog({
    actor: { id: user._id.toString(), email: user.email, role: user.role },
    action: 'AUTH_LOGIN',
    entityType: 'User',
    entityId: user._id.toString(),
    summary: `Account sign-in (${user.role})`,
    ipAddress: meta.ipAddress,
  });

  return issueSessionTokens(user, meta);
}

export async function updateOwnProfile(
  userId: string,
  input: {
    name?: string;
    username?: string;
    email?: string;
    phone?: string;
    bio?: string;
    currentPassword?: string;
    newPassword?: string;
  },
  meta: { ipAddress?: string }
) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || !user.isActive) {
    throw new AppError('Account not found', 404, 'USER_NOT_FOUND');
  }

  const before = {
    name: user.name,
    username: user.username,
    email: user.email,
    phone: user.phone,
    bio: user.bio,
  };

  if (input.username && input.username.toLowerCase().trim() !== user.username) {
    const cleanUsername = input.username.toLowerCase().trim();
    const taken = await User.findOne({
      username: cleanUsername,
      _id: { $ne: user._id },
    })
      .select('_id')
      .lean();
    if (taken) {
      throw new AppError(`User ID "${cleanUsername}" is already taken`, 409, 'DUPLICATE_USERNAME');
    }
    user.username = cleanUsername;
  }

  if (input.email && input.email.toLowerCase().trim() !== user.email) {
    const cleanEmail = input.email.toLowerCase().trim();
    const taken = await User.findOne({
      email: cleanEmail,
      _id: { $ne: user._id },
    })
      .select('_id')
      .lean();
    if (taken) {
      throw new AppError('This email address is already in use', 409, 'DUPLICATE_EMAIL');
    }
    user.email = cleanEmail;
  }

  if (input.name !== undefined) user.name = input.name.trim();
  if (input.phone !== undefined) user.phone = input.phone.trim();
  if (input.bio !== undefined) user.bio = input.bio.trim();

  if (input.newPassword) {
    const valid = await bcrypt.compare(input.currentPassword || '', user.passwordHash);
    if (!valid) {
      throw new AppError('Current password is incorrect', 401, 'INVALID_PASSWORD');
    }
    user.passwordHash = await hashPassword(input.newPassword);
  }

  await user.save();

  await recordAuditLog({
    actor: { id: user._id.toString(), email: user.email, role: user.role },
    action: 'PROFILE_UPDATE',
    entityType: 'User',
    entityId: user._id.toString(),
    summary: `Updated profile details (@${user.username ?? user.email})`,
    before,
    after: {
      name: user.name,
      username: user.username,
      email: user.email,
      phone: user.phone,
      bio: user.bio,
    },
    ipAddress: meta.ipAddress,
  });

  return user.toJSON() as unknown as Omit<IUser, 'passwordHash'>;
}

export async function deleteOwnAccount(
  userId: string,
  password: string,
  meta: { ipAddress?: string }
) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError('Account not found', 404, 'USER_NOT_FOUND');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError('Password confirmation failed', 401, 'INVALID_PASSWORD');
  }

  if (user.role === 'admin') {
    const remainingAdmins = await User.countDocuments({
      role: 'admin',
      isActive: true,
      _id: { $ne: user._id },
    });
    if (remainingAdmins === 0) {
      throw new AppError(
        'Cannot delete the only active administrator account',
        409,
        'LAST_ADMIN_PROTECTED'
      );
    }
  }

  await Promise.all([
    RefreshSession.deleteMany({ userId: user._id }),
    ProductAlert.deleteMany({ userId: user._id }),
    UserNotification.deleteMany({ userId: user._id }),
    Shortlist.deleteMany({ userId: user._id }),
    Enquiry.updateMany({ userId: user._id }, { $set: { userId: null } }),
    SupportTicket.updateMany({ userId: user._id }, { $set: { userId: null } }),
  ]);
  await User.deleteOne({ _id: user._id });

  await recordAuditLog({
    actor: { id: userId, email: user.email, role: user.role },
    action: 'ACCOUNT_DELETE',
    entityType: 'User',
    entityId: userId,
    summary: `User deleted own account (${user.email})`,
    ipAddress: meta.ipAddress,
  });
}

export async function rotateRefreshSession(
  rawRefreshToken: string,
  meta: { userAgent?: string; ipAddress?: string }
): Promise<{
  user: Omit<IUser, 'passwordHash'>;
  accessToken: string;
  refreshToken: string;
}> {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token missing', 401, 'REFRESH_REQUIRED');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const session = await RefreshSession.findOne({
    tokenHash,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!session) {
    throw new AppError('Invalid or expired refresh session', 401, 'INVALID_REFRESH');
  }

  const user = await User.findById(session.userId);
  if (!user || !user.isActive) {
    throw new AppError('Account is inactive', 401, 'ACCOUNT_INACTIVE');
  }

  session.revokedAt = new Date();
  await session.save();

  return issueSessionTokens(user, meta);
}

export async function revokeRefreshSession(rawRefreshToken?: string): Promise<void> {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await RefreshSession.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

async function hydratePublishedProductsInOrder(ids: mongoose.Types.ObjectId[]) {
  if (!ids || ids.length === 0) return [];
  const docs = await Product.find({
    _id: { $in: ids },
    status: 'published',
  })
    .select('-costPrice -barcode -lowStockThreshold -createdBy -updatedBy -__v')
    .populate('categoryId', 'name slug')
    .lean();

  const map = new Map(docs.map((d) => [d._id.toString(), d]));
  return ids
    .map((id) => map.get(id.toString()))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
}

export async function getUserPreferences(userId: string) {
  const user = await User.findById(userId)
    .select('wishlistProductIds compareProductIds recentlyViewedIds')
    .lean();
  if (!user) {
    throw new AppError('Account not found', 404, 'USER_NOT_FOUND');
  }

  const [wishlist, compareList, recentlyViewed] = await Promise.all([
    hydratePublishedProductsInOrder(user.wishlistProductIds ?? []),
    hydratePublishedProductsInOrder(user.compareProductIds ?? []),
    hydratePublishedProductsInOrder(user.recentlyViewedIds ?? []),
  ]);

  return { wishlist, compareList, recentlyViewed };
}

export async function updateUserPreferences(
  userId: string,
  input: {
    wishlistProductIds?: string[];
    compareProductIds?: string[];
    recentlyViewedIds?: string[];
  }
) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('Account not found', 404, 'USER_NOT_FOUND');
  }

  const dedupeIds = (raw: string[], cap: number) =>
    Array.from(new Set(raw)).slice(0, cap).map((id) => new mongoose.Types.ObjectId(id));

  if (input.wishlistProductIds !== undefined) {
    user.wishlistProductIds = dedupeIds(input.wishlistProductIds, 40);
  }
  if (input.compareProductIds !== undefined) {
    user.compareProductIds = dedupeIds(input.compareProductIds, 4);
  }
  if (input.recentlyViewedIds !== undefined) {
    user.recentlyViewedIds = dedupeIds(input.recentlyViewedIds, 8);
  }

  await user.save();
  return getUserPreferences(userId);
}
