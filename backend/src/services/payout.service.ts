import { Booking } from '../models/Inventory';
import { Payout } from '../models/Marketplace';
import { Property } from '../models/Property';
import { User } from '../models/User';
import { HOST_COMMISSION_RATE } from '../lib/pricing';
import { monthRange, todayISO } from '../lib/dates';
import { monthLabel } from './labels';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export { monthLabel };

export async function getEarnings(host: any) {
  const bookings = await Booking.find({
    hostId: host._id,
    paymentStatus: 'captured',
    status: { $in: ['confirmed', 'completed'] },
  }).lean();

  const months = monthRange(6).map((ym) => {
    const inMonth = bookings.filter((b: any) => String(b.checkIn).slice(0, 7) === ym);
    return {
      month: ym,
      label: MONTHS[Number(ym.slice(5, 7)) - 1] + ' ' + ym.slice(2, 4),
      gross: inMonth.reduce((s: number, b: any) => s + b.pricing.roomSubtotal + b.pricing.cleaningFee, 0),
      commission: inMonth.reduce((s: number, b: any) => s + b.pricing.hostCommission, 0),
      net: inMonth.reduce((s: number, b: any) => s + b.pricing.hostPayout, 0),
      bookings: inMonth.length,
    };
  });

  const payouts = await Payout.find({ hostId: host._id }).lean();
  const paidBookingIds = new Set(payouts.flatMap((p: any) => p.bookingIds.map((id: any) => String(id))));
  const pendingBookings = bookings.filter(
    (b: any) => b.status === 'completed' && b.checkOut <= todayISO() && !paidBookingIds.has(String(b._id)),
  );

  const properties = await Property.find({ hostId: host._id, reviewCount: { $gt: 0 } }).lean();
  return {
    months,
    grossTotal: months.reduce((s, m) => s + m.gross, 0),
    commissionTotal: months.reduce((s, m) => s + m.commission, 0),
    netTotal: months.reduce((s, m) => s + m.net, 0),
    pendingPayout: pendingBookings.reduce((s: number, b: any) => s + b.pricing.hostPayout, 0),
    nextPayoutDate: payouts.length
      ? String(payouts.sort((a: any, b: any) => (a.periodTo < b.periodTo ? 1 : -1))[0].periodTo).slice(0, 10)
      : todayISO(),
    completedBookings: bookings.filter((b: any) => b.status === 'completed').length,
    averageRating: properties.length
      ? Number((properties.reduce((s: number, p: any) => s + p.rating, 0) / properties.length).toFixed(2))
      : 0,
    commissionRate: HOST_COMMISSION_RATE,
  };
}

export async function listPayouts(host: any) {
  const docs = await Payout.find({ hostId: host._id }).sort({ createdAt: -1 }).lean();
  return docs.map((d: any) => ({
    id: String(d._id),
    hostId: String(d.hostId),
    amount: d.amount,
    status: d.status,
    periodFrom: d.periodFrom ? String(d.periodFrom).slice(0, 10) : undefined,
    periodTo: d.periodTo ? String(d.periodTo).slice(0, 10) : undefined,
    bookingCount: (d.bookingIds ?? []).length,
    createdAt: d.createdAt,
    paidAt: d.paidAt,
    reference: d.reference,
  }));
}

/** Creates `processing` payouts for every eligible host (admin action). */
export async function runPayoutCycle(): Promise<{ created: number; total: number; skipped: string[] }> {
  const hosts = await User.find({ role: 'host', 'hostProfile.kycStatus': 'verified', 'hostProfile.payoutVerified': true }).lean();
  const today = todayISO();
  const skipped: string[] = [];
  let created = 0;
  let total = 0;

  for (const host of hosts) {
    const payouts = await Payout.find({ hostId: host._id }).lean();
    const paidBookingIds = new Set(payouts.flatMap((p: any) => p.bookingIds.map((id: any) => String(id))));
    const bookings = await Booking.find({
      hostId: host._id,
      status: 'completed',
      paymentStatus: { $in: ['captured', 'refunded', 'partially_refunded'] },
      checkOut: { $lte: today },
    }).lean();
    const eligible = bookings.filter((b: any) => !paidBookingIds.has(String(b._id)) && b.pricing?.hostPayout > 0);
    if (!eligible.length) {
      skipped.push(String(host._id));
      continue;
    }
    const amount = eligible.reduce((s: number, b: any) => s + b.pricing.hostPayout, 0);
    const periodFrom = eligible.map((b: any) => b.checkIn).sort()[0];
    const periodTo = eligible.map((b: any) => b.checkOut).sort().reverse()[0];
    await Payout.create({
      hostId: host._id,
      amount,
      status: 'processing',
      periodFrom,
      periodTo,
      bookingIds: eligible.map((b: any) => b._id),
      reference: `PAYOUT-${Date.now().toString(36).toUpperCase()}`,
    });
    created += 1;
    total += amount;
  }
  return { created, total, skipped };
}