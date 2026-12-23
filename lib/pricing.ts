import { CancellationPolicy, Coupon, PriceBreakdown } from '../types';
import { nightsBetween, parseISODate } from './format';

/**
 * Money rules. Every amount is integer paise.
 * The API is authoritative in live mode; the sandbox uses the same constants so the
 * two never drift. Keep in sync with backend/src/services/pricing.ts.
 */
export const PLATFORM_FEE_RATE = 0.05; // customer-side service fee
export const GST_RATE = 0.12; // GST on room tariff + cleaning fee
export const HOST_COMMISSION_RATE = 0.15; // deducted from host payout
export const HOLD_MINUTES = 15;

export interface QuoteInput {
  nightlyRate: number; // paise (average or base)
  nights: number;
  units: number;
  cleaningFee: number; // paise per stay (per unit)
  discount?: number;
  couponCode?: string;
}

export function computeQuote(input: QuoteInput): PriceBreakdown {
  const { nightlyRate, nights, units, cleaningFee } = input;
  const roomSubtotal = nightlyRate * nights * units;
  const cleaning = cleaningFee * units;
  const discount = Math.min(input.discount ?? 0, roomSubtotal);
  const discountedRoom = roomSubtotal - discount;
  const serviceFee = Math.round(discountedRoom * PLATFORM_FEE_RATE);
  const taxes = Math.round((discountedRoom + cleaning) * GST_RATE);
  const total = discountedRoom + cleaning + serviceFee + taxes;
  const hostCommission = Math.round((discountedRoom + cleaning) * HOST_COMMISSION_RATE);
  const hostPayout = discountedRoom + cleaning - hostCommission;
  return {
    nights,
    nightlyRate,
    units,
    roomSubtotal,
    cleaningFee: cleaning,
    serviceFee,
    taxes,
    discount,
    couponCode: input.couponCode,
    total,
    hostCommission,
    hostPayout,
  };
}

export interface CouponContext {
  roomSubtotal: number;
  nights: number;
  city: string;
  firstBooking: boolean;
  now?: Date;
}

export interface CouponResult {
  ok: boolean;
  discount: number;
  message: string;
}

export function validateCoupon(coupon: Coupon | undefined, ctx: CouponContext): CouponResult {
  if (!coupon) return { ok: false, discount: 0, message: 'Invalid coupon code' };
  if (!coupon.active) return { ok: false, discount: 0, message: 'This coupon is no longer active' };
  const now = ctx.now ?? new Date();
  if (new Date(coupon.expiresAt).getTime() < now.getTime()) {
    return { ok: false, discount: 0, message: 'This coupon has expired' };
  }
  if (coupon.minOrder && ctx.roomSubtotal < coupon.minOrder) {
    return {
      ok: false,
      discount: 0,
      message: `Minimum booking value is ₹${Math.round(coupon.minOrder / 100).toLocaleString('en-IN')}`,
    };
  }
  if (coupon.minNights && ctx.nights < coupon.minNights) {
    return { ok: false, discount: 0, message: `Valid on stays of ${coupon.minNights}+ nights` };
  }
  if (coupon.firstBookingOnly && !ctx.firstBooking) {
    return { ok: false, discount: 0, message: 'Valid on your first booking only' };
  }
  if (coupon.applicableCities?.length && !coupon.applicableCities.includes(ctx.city)) {
    return { ok: false, discount: 0, message: `Valid only in ${coupon.applicableCities.join(', ')}` };
  }
  let discount = coupon.type === 'percent' ? Math.round((ctx.roomSubtotal * coupon.value) / 100) : coupon.value;
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(discount, ctx.roomSubtotal);
  return { ok: true, discount, message: `Saved ₹${Math.round(discount / 100).toLocaleString('en-IN')}` };
}

export interface RefundEstimate {
  refundPercent: number;
  refundAmount: number;
  note: string;
}

/**
 * Cancellation refund estimate. Refund is a percentage of the total captured amount
 * (including the service fee when the guest cancels early enough for a 100% refund).
 */
export function estimateRefund(
  policy: CancellationPolicy,
  totalPaid: number,
  checkIn: string,
  nowISO?: string,
): RefundEstimate {
  const now = nowISO ? parseISODate(nowISO) : new Date();
  const checkInDate = parseISODate(checkIn);
  const daysBefore = Math.floor((checkInDate.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);

  let percent = 0;
  let note = '';
  if (policy === 'flexible') {
    if (daysBefore >= 1) {
      percent = 100;
      note = 'Full refund — cancelled at least 24 hours before check-in.';
    } else {
      percent = 0;
      note = 'No refund — cancelled within 24 hours of check-in.';
    }
  } else if (policy === 'moderate') {
    if (daysBefore >= 5) {
      percent = 100;
      note = 'Full refund — cancelled 5+ days before check-in.';
    } else if (daysBefore >= 1) {
      percent = 50;
      note = '50% refund — cancelled between 1 and 5 days before check-in.';
    } else {
      percent = 0;
      note = 'No refund — cancelled within 24 hours of check-in.';
    }
  } else {
    if (daysBefore >= 14) {
      percent = 100;
      note = 'Full refund — cancelled 14+ days before check-in.';
    } else if (daysBefore >= 7) {
      percent = 50;
      note = '50% refund — cancelled between 7 and 14 days before check-in.';
    } else {
      percent = 0;
      note = 'No refund — cancelled within 7 days of check-in.';
    }
  }
  return { refundPercent: percent, refundAmount: Math.round((totalPaid * percent) / 100), note };
}

export function nightsFor(checkIn?: string, checkOut?: string): number {
  if (!checkIn || !checkOut) return 0;
  return nightsBetween(checkIn, checkOut);
}