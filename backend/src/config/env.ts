import { z } from 'zod';

const bool = (v: string | undefined, fallback = false) =>
  v === undefined ? fallback : ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(8),
  JWT_EXPIRES_IN: z.string().default('30d'),
  CORS_ORIGINS: z.string().default('*'),
  RAZORPAY_KEY_ID: z.string().default(''),
  RAZORPAY_KEY_SECRET: z.string().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().default(''),
  RAZORPAY_ACCOUNT_IDS: z.string().default(''),
  AUTHORIZENET_API_LOGIN_ID: z.string().default(''),
  AUTHORIZENET_TRANSACTION_KEY: z.string().default(''),
  AUTHORIZENET_SIGNATURE_KEY: z.string().default(''),
  AUTHORIZENET_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
  HOST_COMMISSION_RATE: z.coerce.number().default(0.15),
  CUSTOMER_SERVICE_FEE_RATE: z.coerce.number().default(0.05),
  GST_RATE: z.coerce.number().default(0.12),
  HOLD_MINUTES: z.coerce.number().default(15),
  UPLOAD_DIR: z.string().default('./uploads'),
  PUBLIC_BASE_URL: z.string().default('http://localhost:4000'),
  RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().default(15),
  RATE_LIMIT_MAX: z.coerce.number().default(300),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().default(30),
});

const parsed = schema.safeParse({
  NODE_ENV: process.env.NODE_ENV,
  PORT: process.env.PORT,
  MONGODB_URI: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/stayfinder',
  JWT_SECRET: process.env.JWT_SECRET ?? (process.env.NODE_ENV === 'production' ? undefined : 'dev-only-secret-change-me'),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
  CORS_ORIGINS: process.env.CORS_ORIGINS,
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET,
  RAZORPAY_ACCOUNT_IDS: process.env.RAZORPAY_ACCOUNT_IDS,
  AUTHORIZENET_API_LOGIN_ID: process.env.AUTHORIZENET_API_LOGIN_ID,
  AUTHORIZENET_TRANSACTION_KEY: process.env.AUTHORIZENET_TRANSACTION_KEY,
  AUTHORIZENET_SIGNATURE_KEY: process.env.AUTHORIZENET_SIGNATURE_KEY,
  AUTHORIZENET_ENV: process.env.AUTHORIZENET_ENV,
  HOST_COMMISSION_RATE: process.env.HOST_COMMISSION_RATE,
  CUSTOMER_SERVICE_FEE_RATE: process.env.CUSTOMER_SERVICE_FEE_RATE,
  GST_RATE: process.env.GST_RATE,
  HOLD_MINUTES: process.env.HOLD_MINUTES,
  UPLOAD_DIR: process.env.UPLOAD_DIR,
  PUBLIC_BASE_URL: process.env.PUBLIC_BASE_URL,
  RATE_LIMIT_WINDOW_MINUTES: process.env.RATE_LIMIT_WINDOW_MINUTES,
  RATE_LIMIT_MAX: process.env.RATE_LIMIT_MAX,
  AUTH_RATE_LIMIT_MAX: process.env.AUTH_RATE_LIMIT_MAX,
});

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
export const razorpayConfigured = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
export const authorizeNetConfigured = Boolean(
  env.AUTHORIZENET_API_LOGIN_ID && env.AUTHORIZENET_TRANSACTION_KEY,
);
export const webhookConfigured = Boolean(env.AUTHORIZENET_SIGNATURE_KEY);
export const allowedAccounts = env.RAZORPAY_ACCOUNT_IDS.split(',').map((s) => s.trim()).filter(Boolean);
export const corsOrigins = env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
export const rateLimits = {
  windowMs: num(process.env.RATE_LIMIT_WINDOW_MINUTES, env.RATE_LIMIT_WINDOW_MINUTES) * 60_000,
  max: env.RATE_LIMIT_MAX,
  authMax: env.AUTH_RATE_LIMIT_MAX,
};
export const boolEnv = bool;