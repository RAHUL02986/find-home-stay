import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { env, corsOrigins, isProd, rateLimits } from './config/env';
import { errorHandler, notFound } from './middleware/error';

import authRoutes from './routes/auth.routes';
import propertyRoutes from './routes/property.routes';
import roomRoutes from './routes/room.routes';
import wishlistRoutes from './routes/wishlist.routes';
import bookingRoutes from './routes/booking.routes';
import paymentRoutes from './routes/payment.routes';
import couponRoutes from './routes/coupon.routes';
import messageRoutes from './routes/message.routes';
import notificationRoutes from './routes/notification.routes';
import supportRoutes from './routes/support.routes';
import hostRoutes from './routes/host.routes';
import adminRoutes from './routes/admin.routes';
import uploadRoutes from './routes/upload.routes';

export function createApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: corsOrigins.includes('*') ? true : corsOrigins,
      credentials: true,
    }),
  );
  if (!isProd) app.use(morgan('dev'));

  app.get('/healthz', (_req, res) => res.json({ ok: true, uptime: process.uptime() }));

  // Authorize.Net webhook needs the RAW body for HMAC verification — mounted before the JSON parser.
  app.use('/api/payments/webhook', express.raw({ type: '*/*', limit: '256kb' }));

  const limiter = rateLimit({ windowMs: rateLimits.windowMs, max: rateLimits.max, standardHeaders: true, legacyHeaders: false });
  app.use(limiter);

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/uploads', express.static(path.resolve(process.cwd(), env.UPLOAD_DIR), { maxAge: '7d' }));

  app.use('/api/auth', authRoutes);
  app.use('/api/properties', propertyRoutes);
  app.use('/api/rooms', roomRoutes);
  app.use('/api/wishlist', wishlistRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/coupons', couponRoutes);
  app.use('/api/messages', messageRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/support', supportRoutes);
  app.use('/api/host', hostRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/uploads', uploadRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}