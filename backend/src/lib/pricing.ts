import { addDays, eachNight, nightsBetween, todayISO } from './dates';
import { Coupon } from '../models/Marketplace';

/**
 * Money rules. All amounts are integer paise. These constants are the single
 * source of truth for the API; the mobile app keeps a mirrored copy in
 * `lib/pricing.ts` for its offline sandbox and for showing estimates before a
 * quote is fetched. The API response is always authoritative.
 */
export const HOST_COMMISSION_RATE = Number(process.env.HOST_COMMISSION_RATE || 0.15);
export const PLATFORM_FEE_RATE = Number(process.env.CUSTOMER_SERVICE_FEE_RATE || 0.05);
export const GST_RATE = Number(process.env.GST_RATE || 0.12);
export const HOLD_MINUTES = Number(process.env.HOLD_MINUTES || 15);

export interface PriceBreakdown {
  nights: number;
  nightlyRate: number;
  units: number;
  roomSubtotal: number;
  cleaningFee: number;
  serviceFee: number;
  taxes: number;
  discount: number;
  couponCode?: string;
  total: number;
  hostCommission: number;
  hostPayout: number;
}

export function computeQuote(input: {
  nightlyRate: number;
  nights: number;
  units: number;
  cleaningFee: number;
  discount?: number;
  couponCode?: string;
}): PriceBreakdown {
  const roomSubtotal = input.nightlyRate * input.nights * input.units;
  const cleaning = input.cleaningFee * input.units;
  const discount = Math.min(input.discount ?? 0, roomSubtotal);
  const discountedRoom = roomSubtotal - discount;
  const serviceFee = Math.round(discountedRoom * PLATFORM_FEE_RATE);
  const taxes = Math.round((discountedRoom + cleaning) * GST_RATE);
  const total = discountedRoom + cleaning + serviceFee + taxes;
  const hostCommission = Math.round((discountedRoom + cleaning) * HOST_COMMISSION_RATE);
  const hostPayout = discountedRoom + cleaning - hostCommission;
  return {
    nights: input.nights,
    nightlyRate: input.nightlyRate,
    units: input.units,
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

export function validateCoupon(coupon: any | undefined, ctx: { roomSubtotal: number; nights: number; city: string; firstBooking: boolean }): { ok: boolean; discount: number; message: string } {
  if (!coupon || !coupon.active) return { ok: false, discount: 0, message: 'Invalid coupon code' };
  if (new Date(coupon.expiresAt).getTime() < Date.now()) return { ok: false, discount: 0, message: 'This coupon has expired' };
  if (coupon.minOrder && ctx.roomSubtotal < coupon.minOrder) {
    return { ok: false, discount: 0, message: `Minimum booking value is ₹${Math.round(coupon.minOrder / 100).toLocaleString('en-IN')}` };
  }
  if (coupon.minNights && ctx.nights < coupon.minNights) {
    return { ok: false, discount: 0, message: `Valid on stays of ${coupon.minNights}+ nights` };
  }
  if (coupon.firstBookingOnly && !ctx.firstBooking) {
    return { ok: false, discount: 0, message: 'Valid on your first booking only' };
  }
  if (Array.isArray(coupon.applicableCities) && coupon.applicableCities.length && !coupon.applicableCities.includes(ctx.city)) {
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

export function estimateRefund(policy: string, totalPaid: number, checkIn: string, nowISO?: string): RefundEstimate {
  const now = nowISO ? new Date(`${nowISO.slice(0, 10)}T12:00:00`) : new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const checkInDate = new Date(`${checkIn.slice(0, 10)}T12:00:00`);
  const daysBefore = Math.floor((checkInDate.getTime() - today.getTime()) / 86_400_000);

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

export { addDays, eachNight, nightsBetween, todayISO };