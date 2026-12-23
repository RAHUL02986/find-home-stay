import { FilterQuery, Types } from 'mongoose';
import { ApiError } from '../middleware/error';
import { Booking } from '../models/Inventory';
import { Property, Room } from '../models/Property';
import { Coupon, CouponRedemption, Review } from '../models/Marketplace';
import { User } from '../models/User';
import { Payment } from '../models/Inventory';
import { addDays, bookingCode, eachNight, nightsBetween, todayISO } from '../lib/dates';
import { computeQuote, HOLD_MINUTES, validateCoupon } from '../lib/pricing';
import { availability, dayStates, release, reserve } from './inventory';
import { notify } from './notification.service';
import { refundPayment } from './payment.service';

export interface QuotePayload {
  propertyId: string;
  roomId: string;
  checkIn: string;
  checkOut: string;
  units: number;
  guests: number;
  couponCode?: string;
}

export function summaryUser(u: any) {
  if (!u) return undefined;
  return {
    id: String(u._id ?? u.id),
    name: u.name,
    avatar: u.avatar,
    city: u.city,
    verified: Boolean(u.verified),
    superhost: Boolean(u.hostProfile?.superhost),
  };
}

export function serializeRoom(doc: any) {
  return {
    id: String(doc._id),
    propertyId: String(doc.propertyId),
    name: doc.name,
    description: doc.description,
    bedType: doc.bedType,
    bedCount: doc.bedCount,
    maxGuests: doc.maxGuests,
    sizeSqFt: doc.sizeSqFt,
    images: doc.images,
    amenities: doc.amenities,
    basePrice: doc.basePrice,
    cleaningFee: doc.cleaningFee,
    totalUnits: doc.totalUnits,
    minNights: doc.minNights,
    isActive: doc.isActive,
  };
}

export function serializeProperty(doc: any, rooms: any[] = [], wishlisted = false) {
  const active = rooms.filter((r) => r.isActive);
  return {
    id: String(doc._id),
    hostId: String(doc.hostId),
    title: doc.title,
    slug: doc.slug,
    type: doc.type,
    description: doc.description,
    city: doc.city,
    state: doc.state,
    country: doc.country,
    address: doc.address,
    location: doc.location,
    images: doc.images,
    amenities: doc.amenities,
    rating: doc.rating,
    reviewCount: doc.reviewCount,
    cancellationPolicy: doc.cancellationPolicy,
    houseRules: doc.houseRules,
    checkInTime: doc.checkInTime,
    checkOutTime: doc.checkOutTime,
    minNights: doc.minNights,
    maxNights: doc.maxNights,
    instantBook: doc.instantBook,
    featured: doc.featured,
    isPublished: doc.isPublished,
    approvalStatus: doc.approvalStatus ?? 'pending',
    createdAt: doc.createdAt,
    basePrice: active.length ? Math.min(...active.map((r) => r.basePrice)) : rooms[0]?.basePrice ?? 0,
    rooms: rooms.map(serializeRoom),
    wishlisted,
  };
}

export function serializeBooking(doc: any, extra?: { property?: any; room?: any; customer?: any; host?: any; reviewed?: boolean }) {
  return {
    id: String(doc._id),
    code: doc.code,
    propertyId: String(doc.propertyId),
    property: extra?.property,
    roomId: String(doc.roomId),
    room: extra?.room,
    customerId: String(doc.customerId),
    customer: extra?.customer,
    hostId: String(doc.hostId),
    host: extra?.host,
    checkIn: doc.checkIn,
    checkOut: doc.checkOut,
    nights: doc.nights,
    guests: doc.guests,
    units: doc.units,
    pricing: doc.pricing,
    status: doc.status,
    paymentStatus: doc.paymentStatus,
    razorpayOrderId: doc.razorpayOrderId,
    razorpayPaymentId: doc.razorpayPaymentId,
    authorizeNetOrderId: doc.authorizeNetOrderId,
    authorizeNetTransactionId: doc.authorizeNetTransactionId,
    holdExpiresAt: doc.holdExpiresAt,
    checkInCode: doc.checkInCode,
    cancellation: doc.cancellation,
    timeline: (doc.timeline ?? []).map((e: any) => ({ at: e.at, label: e.label, actor: e.actor, note: e.note })),
    couponCode: doc.couponCode,
    createdAt: doc.createdAt,
    isSimulated: false,
    reviewed: Boolean(extra?.reviewed),
  };
}

async function hydrateBooking(doc: any) {
  const [property, room, customer, host, review] = await Promise.all([
    Property.findById(doc.propertyId).lean(),
    Room.findById(doc.roomId).lean(),
    User.findById(doc.customerId).lean(),
    User.findById(doc.hostId).lean(),
    Review.findOne({ bookingId: doc._id }).lean(),
  ]);
  return serializeBooking(doc, {
    property: property
      ? {
          id: String(property._id),
          title: property.title,
          city: property.city,
          state: property.state,
          images: property.images.slice(0, 3),
          type: property.type,
          cancellationPolicy: property.cancellationPolicy,
          checkInTime: property.checkInTime,
          checkOutTime: property.checkOutTime,
          location: property.location,
        }
      : undefined,
    room: room
      ? {
          id: String(room._id),
          name: room.name,
          bedType: room.bedType,
          bedCount: room.bedCount,
          maxGuests: room.maxGuests,
          images: room.images,
        }
      : undefined,
    customer: summaryUser(customer),
    host: summaryUser(host),
    reviewed: Boolean(review),
  });
}

export async function computeQuoteFor(user: any, payload: QuotePayload) {
  const room = await Room.findById(payload.roomId);
  if (!room || !room.isActive) throw new ApiError(404, 'NOT_FOUND', 'Room not found');
  const property = await Property.findById(room.propertyId).lean();
  if (!property) throw new ApiError(404, 'NOT_FOUND', 'Property not found');
  if (!property.isPublished && String(property.hostId) !== String(user._id)) {
    throw new ApiError(404, 'NOT_FOUND', 'Property not found');
  }
  const nights = nightsBetween(payload.checkIn, payload.checkOut);
  if (nights <= 0) throw new ApiError(400, 'INVALID_DATES', 'Select a valid date range');
  if (payload.checkIn < todayISO()) throw new ApiError(400, 'INVALID_DATES', 'Check-in cannot be in the past');
  if (nights > property.maxNights) throw new ApiError(400, 'INVALID_DATES', `Maximum stay is ${property.maxNights} nights`);
  if (nights < room.minNights) throw new ApiError(400, 'MIN_NIGHTS', `Minimum stay is ${room.minNights} night(s)`);
  if (payload.guests > room.maxGuests * payload.units) {
    throw new ApiError(400, 'CAPACITY', `This room hosts up to ${room.maxGuests * payload.units} guest(s)`);
  }
  const states = await dayStates(room, payload.checkIn, payload.checkOut);
  const list = [...states.values()];
  const nightsList = eachNight(payload.checkIn, payload.checkOut);
  const subtotal = nightsList.reduce((sum, date) => sum + (states.get(date)?.price ?? room.basePrice), 0);
  const minUnits = Math.min(...list.map((s) => s.unitsAvailable));
  const blocked = list.some((s) => s.blocked);

  let discount = 0;
  let couponCode: string | undefined;
  if (payload.couponCode) {
    const coupon = await Coupon.findOne({ code: payload.couponCode.toUpperCase() }).lean();
    if (coupon?.hostId && String(coupon.hostId) !== String(property.hostId)) {
      throw new ApiError(400, 'COUPON_INVALID', 'This coupon is not valid for this property');
    }
    const firstBooking = !(await Booking.exists({ customerId: user._id, paymentStatus: 'captured' }));
    const res = validateCoupon(coupon, {
      roomSubtotal: Math.round(subtotal / nights) * nights * payload.units,
      nights,
      city: property.city,
      firstBooking,
    });
    if (!res.ok) throw new ApiError(400, 'COUPON_INVALID', res.message);
    discount = res.discount;
    couponCode = coupon!.code;
  }

  const nightlyRate = Math.round(subtotal / nights);
  const pricing = computeQuote({ nightlyRate, nights, units: payload.units, cleaningFee: room.cleaningFee, discount, couponCode });
  const available = !blocked && minUnits >= payload.units;
  return {
    ...pricing,
    available,
    unitsAvailable: minUnits,
    reason: blocked ? 'Some dates are blocked by the host' : available ? undefined : 'Not enough rooms available for these dates',
    roomId: String(room._id),
    checkIn: payload.checkIn,
    checkOut: payload.checkOut,
    guests: payload.guests,
  };
}

export async function createBooking(user: any, payload: QuotePayload) {
  const quote = await computeQuoteFor(user, payload);
  if (!quote.available) throw new ApiError(409, 'UNAVAILABLE', quote.reason ?? 'Not available');

  const room = await Room.findById(payload.roomId);
  const property = await Property.findById(room!.propertyId).lean();
  const host = await User.findById(property!.hostId).lean();
  if (!host) throw new ApiError(404, 'NOT_FOUND', 'Host not found');

  const nightsList = eachNight(payload.checkIn, payload.checkOut);
  // Atomic reservation — throws 409 and rolls back on conflict.
  await reserve(room, nightsList, payload.units);

  const now = new Date();
  const booking = await Booking.create({
    code: bookingCode(),
    propertyId: property!._id,
    roomId: room!._id,
    customerId: user._id,
    hostId: host._id,
    checkIn: payload.checkIn,
    checkOut: payload.checkOut,
    nights: quote.nights,
    guests: payload.guests,
    units: payload.units,
    nightlyRate: quote.nightlyRate,
    pricing: quote,
    status: 'hold',
    paymentStatus: 'unpaid',
    holdExpiresAt: new Date(now.getTime() + HOLD_MINUTES * 60_000),
    couponCode: quote.couponCode,
    timeline: [
      {
        at: now,
        label: 'Booking requested — room held',
        actor: 'customer',
        note: `Hold expires in ${HOLD_MINUTES} minutes unless payment is completed.`,
      },
    ],
  });

  if (booking.couponCode) {
    await CouponRedemption.create({ code: booking.couponCode, userId: user._id, bookingId: booking._id, discount: quote.discount });
    await Coupon.updateOne({ code: booking.couponCode }, { $inc: { usedCount: 1 } });
  }

  await notify(String(host._id), 'booking', 'New booking request', `${user.name} requested ${quote.nights} night(s) at ${property!.title}.`, {
    bookingId: String(booking._id),
  });
  return hydrateBooking(booking.toObject());
}

export async function listBookings(user: any) {
  await sweep();
  const docs = await Booking.find({ customerId: user._id }).sort({ createdAt: -1 }).limit(200).lean();
  return Promise.all(docs.map((d) => hydrateBooking(d)));
}

export async function listHostBookings(host: any, filter?: FilterQuery<any>) {
  await sweep();
  const docs = await Booking.find({ hostId: host._id, ...(filter ?? {}) }).sort({ createdAt: -1 }).limit(300).lean();
  return Promise.all(docs.map((d) => hydrateBooking(d)));
}

export async function getBooking(user: any, id: string) {
  const doc = await Booking.findById(id).lean();
  if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
  if (String(doc.customerId) !== String(user._id) && String(doc.hostId) !== String(user._id) && user.role !== 'admin') {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this booking');
  }
  return hydrateBooking(doc);
}

export async function cancelBooking(user: any, id: string, reason: string) {
  const doc = await Booking.findById(id);
  if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
  const isHost = String(doc.hostId) === String(user._id);
  const isCustomer = String(doc.customerId) === String(user._id);
  if (!isHost && !isCustomer && user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'Not allowed');
  if (['cancelled', 'declined', 'expired', 'completed'].includes(doc.status)) {
    throw new ApiError(409, 'INVALID_STATE', 'This booking can no longer be cancelled');
  }

  const by = isHost ? 'host' : user.role === 'admin' ? 'admin' : 'customer';
  const property = await Property.findById(doc.propertyId).lean();
  const paid = doc.paymentStatus === 'captured';
  const { estimateRefund } = await import('../lib/pricing');
  const est = estimateRefund(property?.cancellationPolicy ?? 'moderate', doc.pricing.total, doc.checkIn);
  const refundAmount = by === 'customer' && paid ? est.refundAmount : by === 'host' && paid ? doc.pricing.total : 0;

  doc.status = 'cancelled';
  doc.cancellation = {
    at: new Date(),
    by,
    reason,
    refundPercent: by === 'customer' ? est.refundPercent : 100,
    refundAmount,
    refundStatus: refundAmount > 0 ? 'pending' : 'none',
  };
  if (refundAmount > 0) doc.paymentStatus = 'refund_pending';
  doc.timeline.push({ at: new Date(), label: by === 'host' ? 'Cancelled by host' : 'Cancelled by guest', actor: by, note: reason || undefined });
  if (refundAmount > 0) {
    doc.timeline.push({ at: new Date(), label: 'Refund initiated', actor: 'system', note: 'Waiting for the payment gateway to confirm the refund.' });
  }
  await doc.save();

  await release(doc.roomId, eachNight(doc.checkIn, doc.checkOut), doc.units);

  if (refundAmount > 0 && paid) {
    try {
      await refundPayment(doc, refundAmount, reason || 'Booking cancelled');
    } catch (err: any) {
      doc.timeline.push({ at: new Date(), label: 'Refund needs manual review', actor: 'system', note: err?.message });
      await doc.save();
    }
  }

  await notify(
    by === 'host' ? String(doc.customerId) : String(doc.hostId),
    'booking',
    by === 'host' ? 'Host cancelled your booking' : 'Booking cancelled',
    `${property?.title ?? 'Your stay'} · ${doc.code}`,
    { bookingId: String(doc._id) },
  );
  return hydrateBooking(doc.toObject());
}

export async function respondToBooking(host: any, id: string, action: 'accept' | 'decline', message?: string) {
  const doc = await Booking.findById(id);
  if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
  if (String(doc.hostId) !== String(host._id)) throw new ApiError(403, 'FORBIDDEN', 'Only the host can respond');
  if (doc.status !== 'payment_verified') {
    throw new ApiError(
      409,
      'INVALID_STATE',
      doc.paymentStatus !== 'captured'
        ? 'Payment has not been verified yet, so this booking cannot be confirmed.'
        : 'This booking is not awaiting your response.',
    );
  }
  const property = await Property.findById(doc.propertyId).lean();
  if (action === 'accept') {
    doc.status = 'confirmed';
    doc.checkInCode = String(Math.floor(1000 + Math.random() * 9000));
    doc.timeline.push({ at: new Date(), label: 'Host accepted — booking confirmed', actor: 'host', note: message });
    await doc.save();
    await notify(String(doc.customerId), 'booking', 'Booking confirmed', `${property?.title ?? 'Your stay'} is confirmed. Check-in code ${doc.checkInCode}.`, {
      bookingId: String(doc._id),
    });
  } else {
    doc.status = 'declined';
    doc.cancellation = { at: new Date(), by: 'host', reason: message, refundPercent: 100, refundAmount: doc.pricing.total, refundStatus: 'pending' };
    doc.paymentStatus = 'refund_pending';
    doc.timeline.push({ at: new Date(), label: 'Host declined', actor: 'host', note: message });
    doc.timeline.push({ at: new Date(), label: 'Full refund initiated', actor: 'system' });
    await doc.save();
    await release(doc.roomId, eachNight(doc.checkIn, doc.checkOut), doc.units);
    if (doc.authorizeNetTransactionId || doc.razorpayPaymentId) {
      try {
        await refundPayment(doc, doc.pricing.total, 'Host declined the request');
      } catch (err: any) {
        doc.timeline.push({ at: new Date(), label: 'Refund needs manual review', actor: 'system', note: err?.message });
        await doc.save();
      }
    }
    await notify(String(doc.customerId), 'booking', 'Host declined your request', `${property?.title ?? 'Your stay'} — a full refund has been initiated.`, {
      bookingId: String(doc._id),
    });
  }
  return hydrateBooking(doc.toObject());
}

export async function sweep(): Promise<{ expired: number; completed: number }> {
  const now = new Date();
  const expiredDocs = await Booking.find({ status: 'hold', holdExpiresAt: { $lt: now } }).limit(50);
  for (const doc of expiredDocs) {
    doc.status = 'expired';
    doc.paymentStatus = 'failed';
    doc.timeline.push({ at: now, label: 'Hold expired', actor: 'system', note: 'Payment was not completed in time; the room was released.' });
    await doc.save();
    await release(doc.roomId, eachNight(doc.checkIn, doc.checkOut), doc.units);
    await notify(String(doc.customerId), 'booking', 'Booking hold expired', 'The room has been released.', { bookingId: String(doc._id) });
  }

  const today = todayISO();
  const completedDocs = await Booking.find({ status: 'confirmed', checkOut: { $lte: today } }).limit(200);
  for (const doc of completedDocs) {
    doc.status = 'completed';
    doc.timeline.push({ at: now, label: 'Stay completed', actor: 'system' });
    await doc.save();
    await notify(String(doc.customerId), 'review', 'How was your stay?', 'Leave a review for your recent stay.', { bookingId: String(doc._id) });
  }
  return { expired: expiredDocs.length, completed: completedDocs.length };
}

export async function upsertReview(booking: any, rating: number, comment: string, author: any) {
  const review = await Review.create({
    bookingId: booking._id,
    propertyId: booking.propertyId,
    roomId: booking.roomId,
    authorId: author._id,
    rating,
    comment,
  });
  const property = await Property.findById(booking.propertyId);
  if (property) {
    const agg = await Review.aggregate([{ $match: { propertyId: property._id } }, { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }]);
    property.rating = Number((agg[0]?.avg ?? rating).toFixed(2));
    property.reviewCount = agg[0]?.count ?? property.reviewCount + 1;
    await property.save();
  }
  await notify(String(booking.hostId), 'review', `${author.name} left a ${rating}★ review`, comment.slice(0, 90), {
    bookingId: String(booking._id),
  });
  return review;
}

export function bookingsForPropertyInMonth(hostId: string, month: string) {
  const filter = { hostId: new Types.ObjectId(hostId), paymentStatus: 'captured', status: { $in: ['confirmed', 'completed'] } };
  void filter;
  return addDays(todayISO(), 0);
}