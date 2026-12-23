import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User } from '../models/User';
import { ApiError } from './error';

export type Role = 'customer' | 'host' | 'admin';

export interface AuthPayload {
  sub: string;
  role: Role;
}

export interface AuthedRequest extends Request {
  user?: {
    id: string;
    role: Role;
    doc: any;
  };
}

export async function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue');
    }
    let payload: AuthPayload;
    try {
      payload = jwt.verify(header.slice(7), env.JWT_SECRET) as AuthPayload;
    } catch {
      throw new ApiError(401, 'TOKEN_INVALID', 'Your session has expired. Please sign in again.');
    }
    const doc = await User.findById(payload.sub);
    if (!doc) throw new ApiError(401, 'TOKEN_INVALID', 'Account no longer exists');
    req.user = { id: String(doc._id), role: doc.role as Role, doc };
    next();
  } catch (err) {
    next(err);
  }
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  (async () => {
    try {
      const header = req.headers.authorization;
      if (header?.startsWith('Bearer ')) {
        const payload = jwt.verify(header.slice(7), env.JWT_SECRET) as AuthPayload;
        const doc = await User.findById(payload.sub);
        if (doc) req.user = { id: String(doc._id), role: doc.role as Role, doc };
      }
      next();
    } catch {
      next();
    }
  })();
}

export function requireRole(...roles: Role[]) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue'));
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'FORBIDDEN', 'Your account does not have access to this action'));
    }
    next();
  };
}