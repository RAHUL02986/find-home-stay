import { API_URL } from './env';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
  formData?: FormData;
  signal?: AbortSignal;
}

const TIMEOUT_MS = 20000;

export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  if (!API_URL) throw new ApiError('No API configured (sandbox mode)', 0, 'SANDBOX');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    let body: BodyInit | undefined;
    if (opts.formData) {
      body = opts.formData;
    } else if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    const res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body,
      signal: opts.signal ?? controller.signal,
    });
    const text = await res.text();
    let json: any = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    if (!res.ok) {
      const message = json?.error?.message || json?.message || `Request failed (${res.status})`;
      throw new ApiError(message, res.status, json?.error?.code, json?.error?.details);
    }
    return (json && typeof json === 'object' && Object.prototype.hasOwnProperty.call(json, 'data') ? json.data : json) as T;
  } catch (err: any) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError') throw new ApiError('Request timed out. Check your connection.', 0, 'TIMEOUT');
    throw new ApiError(err?.message || 'Network error', 0, 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
}

/** Route map — single source of truth for the client and the API docs. */
export const routes = {
  auth: {
    register: '/api/auth/register',
    login: '/api/auth/login',
    me: '/api/auth/me',
    profile: '/api/auth/profile',
    becomeHost: '/api/auth/become-host',
    pushToken: '/api/auth/push-token',
    forgotPassword: '/api/auth/forgot-password',
  },
  uploads: '/api/uploads',
  properties: {
    search: '/api/properties',
    detail: (id: string) => `/api/properties/${id}`,
    availability: (roomId: string) => `/api/rooms/${roomId}/availability`,
  },
  wishlist: {
    list: '/api/wishlist',
    collections: '/api/wishlist/collections',
    toggle: (propertyId: string) => `/api/wishlist/${propertyId}`,
  },
  bookings: {
    quote: '/api/bookings/quote',
    create: '/api/bookings',
    list: '/api/bookings',
    detail: (id: string) => `/api/bookings/${id}`,
    cancel: (id: string) => `/api/bookings/${id}/cancel`,
    respond: (id: string) => `/api/bookings/${id}/respond`,
    paymentOrder: (id: string) => `/api/bookings/${id}/payment-order`,
    paymentStatus: (id: string) => `/api/bookings/${id}/payment-status`,
    verify: (id: string) => `/api/bookings/${id}/verify-payment`,
  },
  reviews: {
    create: (bookingId: string) => `/api/bookings/${bookingId}/review`,
    reply: (reviewId: string) => `/api/reviews/${reviewId}/reply`,
  },
  coupons: {
    list: '/api/coupons',
    apply: '/api/coupons/apply',
  },
  messages: {
    threads: '/api/messages/threads',
    messages: (threadId: string) => `/api/messages/threads/${threadId}`,
    send: (threadId: string) => `/api/messages/threads/${threadId}`,
    start: '/api/messages/threads',
  },
  notifications: {
    list: '/api/notifications',
    read: (id: string) => `/api/notifications/${id}/read`,
    readAll: '/api/notifications/read-all',
  },
  support: {
    faqs: '/api/support/faqs',
    tickets: '/api/support/tickets',
    ticket: (id: string) => `/api/support/tickets/${id}`,
    reply: (id: string) => `/api/support/tickets/${id}/messages`,
  },
  host: {
    dashboard: '/api/host/dashboard',
    properties: '/api/host/properties',
    property: (id: string) => `/api/host/properties/${id}`,
    publish: (id: string) => `/api/host/properties/${id}/publish`,
    rooms: (propertyId: string) => `/api/host/properties/${propertyId}/rooms`,
    room: (roomId: string) => `/api/host/rooms/${roomId}`,
    availability: (roomId: string) => `/api/host/rooms/${roomId}/availability`,
    bookings: '/api/host/bookings',
    earnings: '/api/host/earnings',
    payouts: '/api/host/payouts',
    payoutMethod: '/api/host/payout-method',
    kyc: '/api/host/kyc',
    coupons: '/api/host/coupons',
    coupon: (id: string) => `/api/host/coupons/${id}`,
  },
  admin: {
    properties: '/api/admin/properties',
    property: (id: string) => `/api/admin/properties/${id}`,
    kyc: '/api/admin/kyc?status=pending',
    kycDecision: (id: string) => `/api/admin/kyc/${id}/decision`,
  },
};