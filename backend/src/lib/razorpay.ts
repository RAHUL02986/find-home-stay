import crypto from 'crypto';
import { env, razorpayConfigured } from '../config/env';
import { ApiError } from '../middleware/error';

const API = 'https://api.razorpay.com/v1';
const auth = () => `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64')}`;

function assertConfigured() {
  if (!razorpayConfigured) {
    throw new ApiError(503, 'PAYMENTS_NOT_CONFIGURED', 'Payments are not configured on this server (missing Razorpay keys)');
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  assertConfigured();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: auth(),
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    throw new ApiError(res.status === 401 ? 502 : 502, 'PAYMENT_GATEWAY_ERROR', json?.error?.description || `Razorpay request failed (${res.status})`);
  }
  return json as T;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt?: string;
  status: string;
}

export const razorpay = {
  async createOrder(input: { amount: number; currency?: string; receipt: string; notes?: Record<string, string> }): Promise<RazorpayOrder> {
    return call<RazorpayOrder>('/orders', {
      method: 'POST',
      body: JSON.stringify({
        amount: input.amount,
        currency: input.currency ?? 'INR',
        receipt: input.receipt,
        notes: input.notes ?? {},
        payment_capture: 1,
      }),
    });
  },

  async fetchOrder(orderId: string): Promise<RazorpayOrder> {
    return call<RazorpayOrder>(`/orders/${orderId}`);
  },

  async fetchPayment(paymentId: string): Promise<any> {
    return call<any>(`/payments/${paymentId}`);
  },

  async refund(input: { paymentId: string; amount?: number; speed?: 'normal' | 'optimum'; notes?: Record<string, string> }): Promise<any> {
    const body: Record<string, unknown> = { speed: input.speed ?? 'normal' };
    // Omitting amount issues a full refund (per Razorpay docs).
    if (typeof input.amount === 'number') body.amount = input.amount;
    if (input.notes) body.notes = input.notes;
    return call<any>(`/payments/${input.paymentId}/refund`, { method: 'POST', body: JSON.stringify(body) });
  },
};

/** HMAC-SHA256 hex digest. */
export function hmacSha256(secret: string, payload: string | Buffer): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verify the checkout handshake signature:
 *   HMAC_SHA256(order_id + "|" + payment_id, KEY_SECRET)
 */
export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
  if (!env.RAZORPAY_KEY_SECRET) return false;
  return safeEqual(hmacSha256(env.RAZORPAY_KEY_SECRET, `${orderId}|${paymentId}`), signature);
}

/** Verify a webhook signature over the raw request body. */
export function verifyWebhookSignature(rawBody: string | Buffer, signature: string): boolean {
  if (!env.RAZORPAY_WEBHOOK_SECRET) return false;
  return safeEqual(hmacSha256(env.RAZORPAY_WEBHOOK_SECRET, rawBody), signature);
}