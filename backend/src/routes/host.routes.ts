import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok, validate } from '../middleware/error';
import { AuthedRequest, requireAuth, requireRole } from '../middleware/auth';
import { Booking, Payment } from '../models/Inventory';
import { Property } from '../models/Property';
import { Room } from '../models/Property';
import { Coupon, KycSubmission, Payout, Review } from '../models/Marketplace';
const PropertyModel = Property;
import { availability, setAvailability } from '../services/inventory';
import {
  cancelBooking,
  listHostBookings,
  serializeProperty,
  serializeRoom,
} from '../services/booking.service';
import { getEarnings, listPayouts } from '../services/payout.service';
import { addDays, eachNight, monthRange, todayISO } from '../lib/dates';
import { notify } from '../services/notification.service';
import { env } from '../config/env';
import crypto from 'crypto';

const router = Router();
router.use(requireAuth, requireRole('host'));

const hostCouponInput = z.object({
  code: z.string().min(3).max(24),
  title: z.string().min(3).max(80),
  description: z.string().max(300).default(''),
  type: z.enum(['percent', 'flat']),
  value: z.coerce.number().positive(),
  maxDiscount: z.coerce.number().positive().optional(),
  minOrder: z.coerce.number().positive().optional(),
  minNights: z.coerce.number().int().positive().optional(),
  firstBookingOnly: z.boolean().default(false),
  expiresAt: z.string().datetime(),
  applicableCities: z.array(z.string()).default([]),
});

function serializeHostCoupon(doc: any) {
  return {
    id: String(doc._id),
    code: doc.code,
    title: doc.title,
    description: doc.description,
    type: doc.type,
    value: doc.value,
    maxDiscount: doc.maxDiscount,
    minOrder: doc.minOrder,
    minNights: doc.minNights,
    firstBookingOnly: doc.firstBookingOnly,
    expiresAt: doc.expiresAt,
    applicableCities: doc.applicableCities,
    active: doc.active,
    usedCount: doc.usedCount,
  };
}

router.get(
  '/coupons',
  asyncHandler(async (req: AuthedRequest, res) => {
    const docs = await Coupon.find({ hostId: req.user!.id }).sort({ createdAt: -1 }).lean();
    return ok(res, docs.map(serializeHostCoupon));
  }),
);

router.post(
  '/coupons',
  validate(hostCouponInput),
  asyncHandler(async (req: AuthedRequest, res) => {
    const body = (req as any).validated;
    if (body.type === 'percent' && body.value > 100) {
      return ok(res, { error: { code: 'VALIDATION', message: 'Percentage discount cannot exceed 100%' } }, 400);
    }
    const doc = await Coupon.create({
      ...body,
      code: body.code.toUpperCase(),
      hostId: req.user!.id,
      expiresAt: new Date(body.expiresAt),
      active: true,
    });
    return ok(res, serializeHostCoupon(doc.toObject()), 201);
  }),
);

router.patch(
  '/coupons/:id',
  validate(z.object({ active: z.boolean() })),
  asyncHandler(async (req: AuthedRequest, res) => {
    const doc = await Coupon.findOne({ _id: req.params.id, hostId: req.user!.id });
    if (!doc) return ok(res, { error: { code: 'NOT_FOUND', message: 'Coupon not found' } }, 404);
    doc.active = (req as any).validated.active;
    await doc.save();
    return ok(res, serializeHostCoupon(doc.toObject()));
  }),
);

const propertyInput = z.object({
  title: z.string().min(6).max(120),
  type: z.string().min(2),
  description: z.string().min(20).max(4000),
  city: z.string().min(1),
  state: z.string().default(''),
  address: z.string().default(''),
  location: z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) }),
  images: z.array(z.string()).default([]),
  amenities: z.array(z.string()).default([]),
  cancellationPolicy: z.enum(['flexible', 'moderate', 'strict']).default('moderate'),
  houseRules: z.array(z.string()).default([]),
  checkInTime: z.string().default('2:00 PM'),
  checkOutTime: z.string().default('11:00 AM'),
  minNights: z.coerce.number().min(1).max(30).default(1),
  maxNights: z.coerce.number().min(1).max(90).default(28),
  instantBook: z.boolean().default(false),
});

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

async function hostProperties(hostId: string) {
  const props = await Property.find({ hostId }).sort({ createdAt: -1 }).lean();
  const rooms = await Room.find({ propertyId: { $in: props.map((p: any) => p._id) } }).lean();
  return props.map((p: any) => serializeProperty(p, rooms.filter((r: any) => String(r.propertyId) === String(p._id))));
}

router.get(
  '/properties',
  asyncHandler(async (req: AuthedRequest, res) => {
    return ok(res, await hostProperties(req.user!.id));
  }),
);

router.post(
  '/properties',
  validate(propertyInput),
  asyncHandler(async (req: AuthedRequest, res) => {
    const input = (req as any).validated;
    const doc = await PropertyModel.create({
      ...input,
      slug: slugify(`${input.title}-${input.city}`),
      hostId: req.user!.id,
      isPublished: false,
      approvalStatus: 'pending',
    });
    const rooms = await Room.find({ propertyId: doc._id }).lean();
    return ok(res, serializeProperty(doc.toObject(), rooms), 201);
  }),
);

router.patch(
  '/properties/:id',
  validate(propertyInput.partial()),
  asyncHandler(async (req: AuthedRequest, res) => {
    const doc = await PropertyModel.findOne({ _id: req.params.id, hostId: req.user!.id });
    if (!doc) return ok(res, { error: { code: 'NOT_FOUND', message: 'Property not found' } }, 404);
    Object.assign(doc, (req as any).validated);
    if ((req as any).validated.title || (req as any).validated.city) doc.slug = slugify(`${doc.title}-${doc.city}`);
    await doc.save();
    const rooms = await Room.find({ propertyId: doc._id }).lean();
    return ok(res, serializeProperty(doc.toObject(), rooms));
  }),
);

router.delete(
  '/properties/:id',
  asyncHandler(async (req: AuthedRequest, res) => {
    const doc = await PropertyModel.findOne({ _id: req.params.id, hostId: req.user!.id });
    if (!doc) return ok(res, { error: { code: 'NOT_FOUND', message: 'Property not found' } }, 404);
    const live = await Booking.exists({ propertyId: doc._id, status: { $in: ['hold', 'payment_verified', 'confirmed'] } });
    if (live) return ok(res, { error: { code: 'HAS_BOOKINGS', message: 'This property has live bookings. Unpublish it instead.' } }, 409);
    await Room.deleteMany({ propertyId: doc._id });
    await doc.deleteOne();
    return ok(res, { deleted: true });
  }),
)

router.post(
  '/properties/:id/publish',
  asyncHandler(async (req: AuthedRequest, res) => {
    const doc = await PropertyModel.findOne({ _id: req.params.id, hostId: req.user!.id });
    if (!doc) return ok(res, { error: { code: 'NOT_FOUND', message: 'Property not found' } }, 404);
    const published = Boolean(req.body?.published);
    if (published) {
      if (req.user!.doc.hostProfile?.kycStatus !== 'verified') {
        return ok(res, { error: { code: 'KYC_REQUIRED', message: 'Verify your identity before publishing a listing.' } }, 403);
      }
      const roomCount = await Room.countDocuments({ propertyId: doc._id, isActive: true });
      if (!roomCount) return ok(res, { error: { code: 'NO_ROOMS', message: 'Add at least one room before publishing.' } }, 400);
      if (!doc.images.length) return ok(res, { error: { code: 'NO_IMAGES', message: 'Add at least one photo.' } }, 400);
      if (doc.approvalStatus !== 'approved') {
        return ok(res, { error: { code: 'ADMIN_APPROVAL_REQUIRED', message: 'An admin must approve this listing before it can be published.' } }, 403);
      }
    }
    doc.isPublished = published;
    await doc.save();
    const rooms = await Room.find({ propertyId: doc._id }).lean();
    return ok(res, serializeProperty(doc.toObject(), rooms));
  }),
);

const roomInput = z.object({
  name: z.string().min(2).max(120),
  description: z.string().default(''),
  bedType: z.string().default('queen'),
  bedCount: z.coerce.number().min(1).max(8).default(1),
  maxGuests: z.coerce.number().min(1).max(20).default(2),
  sizeSqFt: z.coerce.number().min(0).max(100000).default(0),
  images: z.array(z.string()).default([]),
  amenities: z.array(z.string()).default([]),
  basePrice: z.coerce.number().min(10000),
  cleaningFee: z.coerce.number().min(0).default(0),
  totalUnits: z.coerce.number().min(1).max(50).default(1),
  minNights: z.coerce.number().min(1).max(30).default(1),
  isActive: z.boolean().default(true),
});

router.post(
  '/properties/:id/rooms',
  validate(roomInput),
  asyncHandler(async (req: AuthedRequest, res) => {
    const property = await PropertyModel.findOne({ _id: req.params.id, hostId: req.user!.id });
    if (!property) return ok(res, { error: { code: 'NOT_FOUND', message: 'Property not found' } }, 404);
    const room = await Room.create({ ...(req as any).validated, propertyId: property._id });
    return ok(res, serializeRoom(room), 201);
  }),
);

router.patch(
  '/rooms/:roomId',
  validate(roomInput.partial()),
  asyncHandler(async (req: AuthedRequest, res) => {
    const room = await Room.findById(req.params.roomId);
    if (!room) return ok(res, { error: { code: 'NOT_FOUND', message: 'Room not found' } }, 404);
    const property = await PropertyModel.findOne({ _id: room.propertyId, hostId: req.user!.id });
    if (!property) return ok(res, { error: { code: 'FORBIDDEN', message: 'Not allowed' } }, 403);
    Object.assign(room, (req as any).validated);
    await room.save();
    return ok(res, serializeRoom(room));
  }),
);

router.delete(
  '/rooms/:roomId',
  asyncHandler(async (req: AuthedRequest, res) => {
    const room = await Room.findById(req.params.roomId);
    if (!room) return ok(res, { error: { code: 'NOT_FOUND', message: 'Room not found' } }, 404);
    const property = await PropertyModel.findOne({ _id: room.propertyId, hostId: req.user!.id });
    if (!property) return ok(res, { error: { code: 'FORBIDDEN', message: 'Not allowed' } }, 403);
    const live = await Booking.exists({ roomId: room._id, status: { $in: ['hold', 'payment_verified', 'confirmed'] } });
    if (live) return ok(res, { error: { code: 'HAS_BOOKINGS', message: 'This room has live bookings. Deactivate it instead.' } }, 409);
    await room.deleteOne();
    return ok(res, { deleted: true });
  }),
);

router.post(
  '/rooms/:roomId/availability',
  asyncHandler(async (req: AuthedRequest, res) => {
    const room = await Room.findById(req.params.roomId);
    if (!room) return ok(res, { error: { code: 'NOT_FOUND', message: 'Room not found' } }, 404);
    const property = await PropertyModel.findOne({ _id: room.propertyId, hostId: req.user!.id });
    if (!property) return ok(res, { error: { code: 'FORBIDDEN', message: 'Not allowed' } }, 403);
    const dates: string[] = Array.isArray(req.body?.dates) ? req.body.dates.slice(0, 400) : [];
    const patch: { blocked?: boolean; price?: number } = {};
    if (typeof req.body?.blocked === 'boolean') patch.blocked = req.body.blocked;
    if (req.body?.price != null) patch.price = Number(req.body.price);
    const states = await setAvailability(room, dates, patch);
    return ok(
      res,
      states.map((d) => ({
        date: d.date,
        available: d.available,
        unitsAvailable: d.unitsAvailable,
        totalUnits: d.totalUnits,
        price: d.price,
        blocked: d.blocked,
      })),
    );
  }),
);

router.get(
  '/rooms/:roomId/availability',
  asyncHandler(async (req: AuthedRequest, res) => {
    const room = await Room.findById(req.params.roomId);
    if (!room) return ok(res, { error: { code: 'NOT_FOUND', message: 'Room not found' } }, 404);
    const property = await PropertyModel.findOne({ _id: room.propertyId, hostId: req.user!.id });
    if (!property) return ok(res, { error: { code: 'FORBIDDEN', message: 'Not allowed' } }, 403);
    const from = String(req.query.from ?? todayISO());
    const to = String(req.query.to ?? addDays(from, 90));
    const days = await availability(room, from, to);
    return ok(
      res,
      days.map((d) => ({
        date: d.date,
        available: d.available,
        unitsAvailable: d.unitsAvailable,
        totalUnits: d.totalUnits,
        price: d.price,
        blocked: d.blocked,
      })),
    );
  }),
);

router.get(
  '/bookings',
  asyncHandler(async (req: AuthedRequest, res) => {
    return ok(res, await listHostBookings(req.user!.doc));
  }),
);

router.get(
  '/bookings/:id/cancel',
  asyncHandler(async (_req, res) => {
    return ok(res, { error: { code: 'METHOD', message: 'Use POST /api/bookings/:id/cancel' } }, 405);
  }),
)

router.get(
  '/dashboard',
  asyncHandler(async (req: AuthedRequest, res) => {
    const hostId = req.user!.id;
    const [properties, bookings] = await Promise.all([
      PropertyModel.find({ hostId }).lean(),
      Booking.find({ hostId }).sort({ createdAt: -1 }).limit(300).lean(),
    ]);
    const rooms = await Room.find({ propertyId: { $in: properties.map((p: any) => p._id) }, isActive: true }).lean();
    const today = todayISO();
    const month = today.slice(0, 7);
    let bookedNights = 0;
    for (const room of rooms) {
      const nights = eachNight(today, addDays(today, 30));
      const docs = await (await import('../models/Inventory')).InventoryDay.find({ roomId: room._id, date: { $in: nights } }).lean();
      bookedNights += nights.reduce((sum, d) => {
        const doc = docs.find((x: any) => x.date === d);
        return sum + Math.min(doc?.unitsBooked ?? 0, room.totalUnits);
      }, 0);
    }
    const capacity = rooms.reduce((s: number, r: any) => s + r.totalUnits * 30, 0);
    const monthEarnings = bookings
      .filter((b: any) => b.paymentStatus === 'captured' && ['confirmed', 'completed'].includes(b.status) && String(b.checkIn).slice(0, 7) === month)
      .reduce((s: number, b: any) => s + (b.pricing?.hostPayout ?? 0), 0);
    const trendMonths = monthRange(6);
    const earningsTrend = trendMonths.map((ym) => {
      const inMonth = bookings.filter(
        (b: any) => b.paymentStatus === 'captured' && ['confirmed', 'completed'].includes(b.status) && String(b.checkIn).slice(0, 7) === ym,
      );
      return {
        month: ym,
        label: ym,
        gross: inMonth.reduce((s: number, b: any) => s + (b.pricing?.roomSubtotal ?? 0) + (b.pricing?.cleaningFee ?? 0), 0),
        commission: inMonth.reduce((s: number, b: any) => s + (b.pricing?.hostCommission ?? 0), 0),
        net: inMonth.reduce((s: number, b: any) => s + (b.pricing?.hostPayout ?? 0), 0),
        bookings: inMonth.length,
      };
    });
    const rated = properties.filter((p: any) => p.reviewCount > 0);
    const { summaryUser } = await import('../services/booking.service');
    return ok(res, {
      propertiesCount: properties.length,
      publishedCount: properties.filter((p: any) => p.isPublished).length,
      pendingRequests: bookings.filter((b: any) => b.status === 'payment_verified').length,
      upcomingCheckIns: bookings.filter(
        (b: any) => b.status === 'confirmed' && b.checkIn >= today && b.checkIn <= addDays(today, 7),
      ).length,
      monthEarnings,
      occupancyRate: capacity ? Math.min(100, Math.round((bookedNights / capacity) * 100)) : 0,
      averageRating: rated.length ? Number((rated.reduce((s: number, p: any) => s + p.rating, 0) / rated.length).toFixed(2)) : 0,
      kycStatus: req.user!.doc.hostProfile?.kycStatus ?? 'not_started',
      earningsTrend,
      recentBookings: [],
      commissionRate: env.HOST_COMMISSION_RATE,
    });
  }),
);

router.get(
  '/earnings',
  asyncHandler(async (req: AuthedRequest, res) => {
    return ok(res, await getEarnings(req.user!.doc));
  }),
);

router.get(
  '/payouts',
  asyncHandler(async (req: AuthedRequest, res) => {
    return ok(res, await listPayouts(req.user!.doc));
  }),
);

const payoutMethodSchema = z.object({
  type: z.enum(['bank', 'upi']),
  accountHolder: z.string().optional(),
  accountLast4: z.string().optional(),
  ifsc: z.string().optional(),
  upiId: z.string().optional(),
  verified: z.boolean().optional(),
});

router.put(
  '/payout-method',
  validate(payoutMethodSchema),
  asyncHandler(async (req: AuthedRequest, res) => {
    const input = (req as any).validated;
    const user = req.user!.doc;
    if (!user.hostProfile) user.hostProfile = { kycStatus: 'not_started', joinedAt: new Date() } as any;
    user.hostProfile.payoutMethod = {
      type: input.type,
      accountHolder: input.accountHolder,
      accountLast4: input.accountLast4,
      ifsc: input.ifsc,
      upiId: input.upiId,
      verified: false,
    } as any;
    user.hostProfile.payoutVerified = false;
    await user.save();
    await notify(user.id, 'payout', 'Payout details updated', 'Bank details are verified before the first transfer.');
    return ok(res, user.toPublic());
  }),
);

router.get(
  '/kyc',
  asyncHandler(async (req: AuthedRequest, res) => {
    const doc = await KycSubmission.findOne({ userId: req.user!.id }).lean();
    if (!doc) return ok(res, null);
    return ok(res, {
      id: String(doc._id),
      userId: String(doc.userId),
      legalName: doc.legalName,
      documentType: doc.documentType,
      documentNumberMasked: doc.documentNumberMasked,
      documentFrontUri: doc.documentFront,
      documentBackUri: doc.documentBack,
      selfieUri: doc.selfie,
      status: doc.status === 'verified' ? 'verified' : doc.status === 'rejected' ? 'rejected' : 'pending',
      submittedAt: doc.submittedAt,
      reviewedAt: doc.reviewedAt,
      rejectionReason: doc.rejectionReason,
    });
  }),
);

const kycSchema = z.object({
  legalName: z.string().min(3),
  documentType: z.enum(['aadhaar', 'passport', 'pan', 'driving_license']),
  documentNumber: z.string().min(4).max(40),
  documentFrontUri: z.string().min(1),
  documentBackUri: z.string().optional(),
  selfieUri: z.string().optional(),
});

router.post(
  '/kyc',
  validate(kycSchema),
  asyncHandler(async (req: AuthedRequest, res) => {
    const input = (req as any).validated;
    if (req.user!.doc.hostProfile?.kycStatus === 'verified') {
      return ok(res, { error: { code: 'INVALID_STATE', message: 'Your identity is already verified' } }, 409);
    }
    const masked = input.documentNumber.replace(/\s+/g, '').slice(-4).padStart(Math.min(8, input.documentNumber.length), '\u2022');
    const doc = await KycSubmission.findOneAndUpdate(
      { userId: req.user!.id },
      {
        userId: req.user!.id,
        legalName: input.legalName,
        documentType: input.documentType,
        documentNumberMasked: masked,
        documentNumberHash: crypto.createHash('sha256').update(input.documentNumber).digest('hex'),
        documentFront: input.documentFrontUri,
        documentBack: input.documentBackUri,
        selfie: input.selfieUri,
        status: 'pending',
        submittedAt: new Date(),
        rejectionReason: undefined,
        reviewedAt: undefined,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    req.user!.doc.hostProfile = req.user!.doc.hostProfile ?? ({ kycStatus: 'not_started', joinedAt: new Date() } as any);
    req.user!.doc.hostProfile.kycStatus = 'pending';
    req.user!.doc.hostProfile.kycSubmittedAt = new Date();
    req.user!.doc.hostProfile.kycRejectionReason = undefined;
    await req.user!.doc.save();
    await notify(req.user!.id, 'kyc', 'Identity verification submitted', 'Our team reviews KYC documents within 24 hours.');
    return ok(
      res,
      {
        id: String(doc!._id),
        userId: req.user!.id,
        legalName: doc!.legalName,
        documentType: doc!.documentType,
        documentNumberMasked: doc!.documentNumberMasked,
        documentFrontUri: doc!.documentFront,
        documentBackUri: doc!.documentBack,
        selfieUri: doc!.selfie,
        status: 'pending',
        submittedAt: doc!.submittedAt,
      },
      201,
    );
  }),
);

router.get(
  '/reviews',
  asyncHandler(async (req: AuthedRequest, res) => {
    const properties = await PropertyModel.find({ hostId: req.user!.id }).select('_id').lean();
    const reviews = await Review.find({ propertyId: { $in: properties.map((p: any) => p._id) } })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('authorId', 'name avatar city verified')
      .lean();
    return ok(
      res,
      reviews.map((r: any) => ({
        id: String(r._id),
        bookingId: String(r.bookingId),
        propertyId: String(r.propertyId),
        author: {
          id: String(r.authorId?._id ?? r.authorId),
          name: r.authorId?.name ?? 'Guest',
          avatar: r.authorId?.avatar,
          verified: Boolean(r.authorId?.verified),
        },
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        stayMonth: String(r.createdAt).slice(0, 7),
        hostReply: r.hostReply?.text ? { text: r.hostReply.text, at: r.hostReply.at } : undefined,
      })),
    );
  }),
);

export default router;