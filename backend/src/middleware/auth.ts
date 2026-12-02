import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { User, type UserRole } from '../models/User.js';

export interface AuthUser {
  id: string;
  email: string;
  username?: string;
  name: string;
  role: UserRole;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

interface JwtAccessPayload {
  sub: string;
  role: UserRole;
  type: 'access';
}

export function getJwtSecret(): string {
  if (env.JWT_SECRET) return env.JWT_SECRET;
  if (env.NODE_ENV === 'test') return 'test-jwt-secret-key-min-32-chars!!';
  throw new Error('JWT_SECRET is not configured');
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const cookieToken =
      typeof req.cookies?.catalogx_access === 'string' ? req.cookies.catalogx_access : null;

    const token = bearerToken || cookieToken;
    if (!token) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const decoded = jwt.verify(token, getJwtSecret()) as JwtAccessPayload;
    if (decoded.type !== 'access' || !decoded.sub) {
      throw new AppError('Invalid access token', 401, 'INVALID_TOKEN');
    }

    const user = await User.findById(decoded.sub).lean();
    if (!user || !user.isActive) {
      throw new AppError('Account is inactive or not found', 401, 'ACCOUNT_INACTIVE');
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      username: user.username,
      name: user.name,
      role: user.role,
    };

    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      next(new AppError('Access token expired', 401, 'TOKEN_EXPIRED'));
      return;
    }
    if (err instanceof jwt.JsonWebTokenError) {
      next(new AppError('Invalid authentication token', 401, 'INVALID_TOKEN'));
      return;
    }
    next(err);
  }
}

export async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const cookieToken =
      typeof req.cookies?.catalogx_access === 'string' ? req.cookies.catalogx_access : null;

    const token = bearerToken || cookieToken;
    if (!token) {
      next();
      return;
    }

    const decoded = jwt.verify(token, getJwtSecret()) as JwtAccessPayload;
    if (decoded.type === 'access' && decoded.sub) {
      const user = await User.findById(decoded.sub).lean();
      if (user && user.isActive) {
        req.user = {
          id: user._id.toString(),
          email: user.email,
          username: user.username,
          name: user.name,
          role: user.role,
        };
      }
    }
  } catch {
    // Ignore invalid/expired token on optional-auth routes
  }
  next();
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          `Role '${req.user.role}' is not permitted to perform this action`,
          403,
          'FORBIDDEN'
        )
      );
      return;
    }

    next();
  };
}
