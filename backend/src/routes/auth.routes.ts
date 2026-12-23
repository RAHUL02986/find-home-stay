import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { asyncHandler, ok, validate } from '../middleware/error';
import { AuthedRequest, requireAuth } from '../middleware/auth';
import { User } from '../models/User';
import { WishlistCollection } from '../models/Marketplace';
import { notify } from '../services/notification.service';

const router = Router();

const authLimiter = rateLimit({ windowMs: 15 * 60_000, max: env.AUTH_RATE_LIMIT_MAX, standardHeaders: true, legacyHeaders: false });

function signToken(user: any) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as any,
  });
}

async function ensureWishlist(userId: string) {
  const existing = await WishlistCollection.findOne({ userId });
  if (!existing) await WishlistCollection.create({ userId, name: 'Saved', propertyIds: [] });
}

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  phone: z.string().optional(),
  role: z.enum(['customer', 'host']).default('customer'),
});

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const body = (req as any).validated;
    const email = body.email.toLowerCase();
    if (await User.exists({ email })) {
      return ok(res, { error: { code: 'EMAIL_TAKEN', message: 'An account with this email already exists' } }, 400);
    }
    const user = await User.create({
      name: body.name,
      email,
      passwordHash: await bcrypt.hash(body.password, 10),
      phone: body.phone,
      role: body.role,
      verified: false,
      hostProfile: body.role === 'host' ? { kycStatus: 'not_started', joinedAt: new Date() } : undefined,
    });
    await ensureWishlist(String(user._id));
    await notify(String(user._id), 'system', 'Welcome to StayFinder', 'Your account is ready. Verify your email to receive booking updates.');
    return ok(res, { token: signToken(user), user: (user as any).toPublic() }, 201);
  }),
);

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const body = (req as any).validated;
    const user = await User.findOne({ email: body.email.toLowerCase() });
    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
      return ok(res, { error: { code: 'INVALID_CREDENTIALS', message: 'Incorrect email or password' } }, 401);
    }
    return ok(res, { token: signToken(user), user: (user as any).toPublic() });
  }),
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    return ok(res, req.user!.doc.toPublic());
  }),
);

const profileSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  avatar: z.string().optional(),
  bio: z.string().max(600).optional(),
  city: z.string().optional(),
  languages: z.array(z.string()).optional(),
  notificationPrefs: z
    .object({
      bookingUpdates: z.boolean().optional(),
      messages: z.boolean().optional(),
      offers: z.boolean().optional(),
      push: z.boolean().optional(),
    })
    .optional(),
});

router.patch(
  '/profile',
  requireAuth,
  validate(profileSchema),
  asyncHandler(async (req: AuthedRequest, res) => {
    const patch = (req as any).validated;
    Object.assign(req.user!.doc, patch);
    if (patch.notificationPrefs) {
      req.user!.doc.notificationPrefs = { ...(req.user!.doc.notificationPrefs ?? {}), ...patch.notificationPrefs };
    }
    await req.user!.doc.save();
    return ok(res, req.user!.doc.toPublic());
  }),
);

const becomeHostSchema = z.object({ phone: z.string().optional(), city: z.string().optional(), bio: z.string().optional() });

router.post(
  '/become-host',
  requireAuth,
  validate(becomeHostSchema),
  asyncHandler(async (req: AuthedRequest, res) => {
    const patch = (req as any).validated;
    const user = req.user!.doc;
    if (patch.phone) user.phone = patch.phone;
    if (patch.city) user.city = patch.city;
    if (patch.bio) user.bio = patch.bio;
    if (!user.hostProfile) {
      user.hostProfile = { kycStatus: 'not_started', joinedAt: new Date() } as any;
    }
    await user.save();
    await ensureWishlist(String(user._id));
    return ok(res, user.toPublic());
  }),
);

router.post(
  '/push-token',
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const token = typeof req.body?.token === 'string' ? req.body.token : undefined;
    if (!token) return ok(res, { error: { code: 'VALIDATION', message: 'token is required' } }, 400);
    req.user!.doc.pushToken = token.slice(0, 512);
    await req.user!.doc.save();
    return ok(res, { registered: true });
  }),
);

router.post(
  '/forgot-password',
  authLimiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email ?? '').toLowerCase();
    const user = await User.findOne({ email });
    if (user) {
      // A real deployment emails this token. The API only stores the hash.
      const token = crypto.randomBytes(24).toString('hex');
      user.resetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
      user.resetTokenExpiresAt = new Date(Date.now() + 30 * 60_000);
      await user.save();
    }
    // Always the same response so accounts cannot be enumerated.
    return ok(res, { message: 'If an account exists for that email, a password reset link has been sent.' });
  }),
);

export default router;