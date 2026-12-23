import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok, validate } from '../middleware/error';
import { AuthedRequest, requireAuth, requireRole } from '../middleware/auth';
import { Booking, Payment, WebhookEvent } from '../models/Inventory';
import { Coupon, KycSubmission, Notification, Payout, Review, SupportTicket } from '../models/Marketplace';
import { Property, Room } from '../models/Property';
import { User } from '../models/User';
import crypto from 'crypto';
import { runPayoutCycle } from '../services/payout.service';
import { refundPayment } from '../services/payment.service';
import { notify } from '../services/notification.service';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [users, hosts, properties, bookings, captured, webhooks, openTickets, pendingKyc] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ role: 'host' }),
      Property.countDocuments({}),
      Booking.countDocuments({}),
      Booking.countDocuments({ paymentStatus: 'captured' }),
      WebhookEvent.countDocuments({}),
      SupportTicket.countDocuments({ status: { $ne: 'resolved' } }),
      KycSubmission.countDocuments({ status: 'pending' }),
    ]);
    const gmv = await Booking.aggregate([
      { $match: { paymentStatus: 'captured' } },
      { $group: { _id: null, total: { $sum: '$pricing.total' }, commission: { $sum: '$pricing.hostCommission' }, count: { $sum: 1 } } },
    ]);
    return ok(res, {
      users,
      hosts,
      properties,
      bookings,
      capturedPayments: captured,
      webhooks,
      openTickets,
      pendingKyc,
      gmv: gmv[0]?.total ?? 0,
      commission: gmv[0]?.commission ?? 0,
      paidBookings: gmv[0]?.count ?? 0,
    });
  }),
);

router.get(
  '/properties',
  asyncHandler(async (_req, res) => {
    const docs = await Property.find({})
      .populate('hostId', 'name email hostProfile')
      .sort({ createdAt: -1 })
      .lean();
    const roomCounts = await Room.aggregate([
      { $match: { propertyId: { $in: docs.map((d: any) => d._id) } } },
      { $group: { _id: '$propertyId', count: { $sum: 1 } } },
    ]);
    const counts = new Map(roomCounts.map((r: any) => [String(r._id), r.count]));
    return ok(
      res,
      docs.map((d: any) => ({
        id: String(d._id),
        title: d.title,
        city: d.city,
        state: d.state,
        images: d.images,
        isPublished: d.isPublished,
        approvalStatus: d.approvalStatus ?? 'pending',
        roomCount: counts.get(String(d._id)) ?? 0,
        host: {
          id: String(d.hostId?._id ?? d.hostId),
          name: d.hostId?.name ?? 'Host',
          email: d.hostId?.email ?? '',
          kycStatus: d.hostId?.hostProfile?.kycStatus ?? 'not_started',
        },
        createdAt: d.createdAt,
      })),
    );
  }),
);

router.patch(
  '/properties/:id',
  validate(z.object({ published: z.boolean() })),
  asyncHandler(async (req: AuthedRequest, res) => {
    const doc = await Property.findById(req.params.id);
    if (!doc) return ok(res, { error: { code: 'NOT_FOUND', message: 'Property not found' } }, 404);
    const published = (req as any).validated.published;
    if (published) {
      const host = await User.findById(doc.hostId);
      if (host?.hostProfile?.kycStatus !== 'verified') {
        return ok(res, { error: { code: 'KYC_REQUIRED', message: 'Approve the host identity before publishing this listing.' } }, 403);
      }
      if (!doc.images.length) return ok(res, { error: { code: 'NO_IMAGES', message: 'Add at least one photo before publishing.' } }, 400);
      if (!(await Room.exists({ propertyId: doc._id, isActive: true }))) {
        return ok(res, { error: { code: 'NO_ROOMS', message: 'Add at least one room before publishing.' } }, 400);
      }
      doc.approvalStatus = 'approved';
    }
    doc.isPublished = published;
    await doc.save();
    await notify(String(doc.hostId), 'system', published ? 'Listing approved' : 'Listing unpublished', published ? 'Your listing has been approved and is now visible to guests.' : 'Your listing was unpublished by an administrator.');
    return ok(res, { id: String(doc._id), isPublished: doc.isPublished, approvalStatus: doc.approvalStatus });
  }),
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const q = String(req.query.query ?? '').trim();
    const role = req.query.role ? String(req.query.role) : undefined;
    const filter: Record<string, unknown> = {};
    if (role) filter.role = role;
    if (q) filter.$or = [{ name: new RegExp(q, 'i') }, { email: new RegExp(q, 'i') }];
    const docs = await User.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    return ok(
      res,
      docs.map((d: any) => ({
        id: String(d._id),
        name: d.name,
        email: d.email,
        role: d.role,
        verified: d.verified,
        kycStatus: d.hostProfile?.kycStatus ?? 'not_started',
        superhost: Boolean(d.hostProfile?.superhost),
        payoutVerified: Boolean(d.hostProfile?.payoutVerified),
        createdAt: d.createdAt,
      })),
    );
  }),
);

const userPatch = z.object({
  role: z.enum(['customer', 'host', 'admin']).optional(),
  verified: z.boolean().optional(),
  superhost: z.boolean().optional(),
  payoutVerified: z.boolean().optional(),
  kycStatus: z.enum(['not_started', 'pending', 'verified', 'rejected']).optional(),
});

router.patch(
  '/users/:id',
  validate(userPatch),
  asyncHandler(async (req: AuthedRequest, res) => {
    const user = await User.findById(req.params.id);
    if (!user) return ok(res, { error: { code: 'NOT_FOUND', message: 'User not found' } }, 404);
    const patch = (req as any).validated;
    if (patch.role) user.role = patch.role;
    if (patch.verified != null) user.verified = patch.verified;
    const profile = (user.hostProfile ?? ({ kycStatus: 'not_started', joinedAt: new Date() } as any)) as any;
    user.hostProfile = profile;
    if (patch.superhost != null) profile.superhost = patch.superhost;
    if (patch.payoutVerified != null) profile.payoutVerified = patch.payoutVerified;
    if (patch.kycStatus) profile.kycStatus = patch.kycStatus;
    await user.save();
    await notify(String(user._id), 'system', 'Your account was updated', 'An administrator updated your account settings.');
    return ok(res, { id: String(user._id), role: user.role, verified: user.verified });
  }),
);

router.get(
  '/kyc',
  asyncHandler(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    const docs = await KycSubmission.find(status ? { status } : {})
      .sort({ submittedAt: -1 })
      .limit(200)
      .lean();
    return ok(
      res,
      docs.map((d: any) => ({
        id: String(d._id),
        userId: String(d.userId),
        legalName: d.legalName,
        documentType: d.documentType,
        documentNumberMasked: d.documentNumberMasked,
        documentFront: d.documentFront,
        documentBack: d.documentBack,
        selfie: d.selfie,
        status: d.status,
        submittedAt: d.submittedAt,
        reviewedAt: d.reviewedAt,
        rejectionReason: d.rejectionReason,
      })),
    );
  }),
);

router.post(
  '/kyc/:id/decision',
  validate(z.object({ approve: z.boolean(), reason: z.string().optional() })),
  asyncHandler(async (req: AuthedRequest, res) => {
    const doc = await KycSubmission.findById(req.params.id);
    if (!doc) return ok(res, { error: { code: 'NOT_FOUND', message: 'Submission not found' } }, 404);
    const { approve, reason } = (req as any).validated;
    doc.status = approve ? 'verified' : 'rejected';
    doc.reviewedAt = new Date();
    doc.reviewedBy = req.user!.id as any;
    doc.rejectionReason = approve ? undefined : reason ?? 'Documents could not be verified';
    await doc.save();
    const user = await User.findById(doc.userId);
    if (user) {
      const profile = (user.hostProfile ?? ({ kycStatus: 'not_started', joinedAt: new Date() } as any)) as any;
      user.hostProfile = profile;
      profile.kycStatus = approve ? 'verified' : 'rejected';
      profile.kycReviewedAt = doc.reviewedAt;
      profile.kycRejectionReason = doc.rejectionReason;
      user.markModified('hostProfile');
      await user.save();
      await notify(
        String(user._id),
        'kyc',
        approve ? 'Identity verified' : 'Identity verification rejected',
        approve ? 'Your KYC is complete. You can publish listings and receive payouts.' : doc.rejectionReason ?? 'Please resubmit your documents.',
      );
    }
    return ok(res, { id: String(doc._id), status: doc.status });
  }),
);

router.get(
  '/bookings',
  asyncHandler(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    const docs = await Booking.find(status ? { status } : {})
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return ok(
      res,
      docs.map((d: any) => ({
        id: String(d._id),
        code: d.code,
        status: d.status,
        paymentStatus: d.paymentStatus,
        checkIn: d.checkIn,
        checkOut: d.checkOut,
        total: d.pricing?.total,
        hostPayout: d.pricing?.hostPayout,
        commission: d.pricing?.hostCommission,
        customerId: String(d.customerId),
        hostId: String(d.hostId),
        createdAt: d.createdAt,
      })),
    );
  }),
);

router.post(
  '/bookings/:id/refund',
  validate(z.object({ amount: z.coerce.number().optional(), reason: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return ok(res, { error: { code: 'NOT_FOUND', message: 'Booking not found' } }, 404);
    try {
      const refund = await refundPayment(booking, req.body?.amount != null ? Math.round(Number(req.body.amount)) : undefined, String(req.body?.reason ?? 'Admin refund'));
      return ok(res, { refundId: refund.id, amount: refund.amount, status: 'processed' });
    } catch (err: any) {
      return ok(res, { error: { code: err.code ?? 'REFUND_FAILED', message: err.message } }, err.status ?? 502);
    }
  }),
);

router.get(
  '/coupons',
  asyncHandler(async (_req, res) => {
    const docs = await Coupon.find({}).sort({ createdAt: -1 }).lean();
    return ok(res, docs.map((d: any) => ({ ...d, id: String(d._id) })));
  }),
);

const couponSchema = z.object({
  code: z.string().min(3).max(24),
  title: z.string().min(3),
  description: z.string().default(''),
  type: z.enum(['percent', 'flat']),
  value: z.coerce.number().min(1),
  maxDiscount: z.coerce.number().optional(),
  minOrder: z.coerce.number().optional(),
  minNights: z.coerce.number().optional(),
  firstBookingOnly: z.boolean().optional(),
  expiresAt: z.string(),
  applicableCities: z.array(z.string()).optional(),
  active: z.boolean().default(true),
});

router.post(
  '/coupons',
  validate(couponSchema),
  asyncHandler(async (req, res) => {
    const body = (req as any).validated;
    const doc = await Coupon.create({ ...body, code: body.code.toUpperCase(), expiresAt: new Date(body.expiresAt) });
    return ok(res, { ...doc.toObject(), id: String(doc._id) }, 201);
  }),
);

router.patch(
  '/coupons/:id',
  validate(z.object({ active: z.boolean().optional(), expiresAt: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const doc = await Coupon.findById(req.params.id);
    if (!doc) return ok(res, { error: { code: 'NOT_FOUND', message: 'Coupon not found' } }, 404);
    const patch = (req as any).validated;
    if (patch.active != null) doc.active = patch.active;
    if (patch.expiresAt) doc.expiresAt = new Date(patch.expiresAt);
    await doc.save();
    return ok(res, { ...doc.toObject(), id: String(doc._id) });
  }),
);

router.get(
  '/payouts',
  asyncHandler(async (_req, res) => {
    const docs = await Payout.find({}).sort({ createdAt: -1 }).limit(200).populate('hostId', 'name email').lean();
    return ok(
      res,
      docs.map((d: any) => ({
        id: String(d._id),
        host: { id: String(d.hostId?._id ?? d.hostId), name: d.hostId?.name ?? 'Host', email: d.hostId?.email },
        amount: d.amount,
        status: d.status,
        periodFrom: d.periodFrom,
        periodTo: d.periodTo,
        bookingCount: (d.bookingIds ?? []).length,
        reference: d.reference,
        createdAt: d.createdAt,
        paidAt: d.paidAt,
      })),
    );
  }),
);

router.post(
  '/payouts/run',
  asyncHandler(async (_req, res) => {
    return ok(res, await runPayoutCycle());
  }),
)

router.post(
  '/payouts/:id/mark-paid',
  validate(z.object({ reference: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const doc = await Payout.findById(req.params.id);
    if (!doc) return ok(res, { error: { code: 'NOT_FOUND', message: 'Payout not found' } }, 404);
    doc.status = 'paid';
    doc.paidAt = new Date();
    doc.reference = req.body?.reference ?? doc.reference ?? `NEFT-${Date.now()}`;
    await doc.save();
    await notify(String(doc.hostId), 'payout', 'Payout sent', `Your payout of ₹${Math.round(doc.amount / 100).toLocaleString('en-IN')} has been transferred.`, {
      bookingId: undefined,
    });
    return ok(res, { id: String(doc._id), status: doc.status, reference: doc.reference });
  }),
);

router.get(
  '/tickets',
  asyncHandler(async (_req, res) => {
    const docs = await SupportTicket.find({}).sort({ updatedAt: -1 }).limit(200).lean();
    return ok(
      res,
      docs.map((d: any) => ({
        id: String(d._id),
        userId: String(d.userId),
        subject: d.subject,
        category: d.category,
        status: d.status,
        bookingId: d.bookingId ? String(d.bookingId) : undefined,
        messages: (d.messages ?? []).map((m: any) => ({ sender: m.sender, text: m.text, createdAt: m.at })),
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      })),
    );
  }),
);

router.post(
  '/tickets/:id/reply',
  validate(z.object({ text: z.string().min(1), status: z.enum(['open', 'in_progress', 'resolved']).optional() })),
  asyncHandler(async (req: AuthedRequest, res) => {
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) return ok(res, { error: { code: 'NOT_FOUND', message: 'Ticket not found' } }, 404);
    const { text, status } = (req as any).validated;
    ticket.messages.push({ sender: 'support', text, at: new Date() } as any);
    if (status) ticket.status = status;
    else if (ticket.status === 'open') ticket.status = 'in_progress';
    ticket.updatedAt = new Date();
    await ticket.save();
    await notify(String(ticket.userId), 'support', 'Support replied', ticket.subject, { ticketId: String(ticket._id) });
    return ok(res, { id: String(ticket._id), status: ticket.status });
  }),
);

router.get(
  '/webhooks',
  asyncHandler(async (_req, res) => {
    const docs = await WebhookEvent.find({}).sort({ createdAt: -1 }).limit(100).lean();
    return ok(
      res,
      docs.map((d: any) => ({
        id: String(d._id),
        eventId: d.eventId,
        type: d.type,
        result: d.result,
        handledAt: d.handledAt,
        createdAt: d.createdAt,
      })),
    );
  }),
)

router.post(
  '/properties/:id/feature',
  validate(z.object({ featured: z.boolean() })),
  asyncHandler(async (req, res) => {
    const doc = await Property.findById(req.params.id);
    if (!doc) return ok(res, { error: { code: 'NOT_FOUND', message: 'Property not found' } }, 404);
    doc.featured = (req as any).validated.featured;
    await doc.save();
    return ok(res, { id: String(doc._id), featured: doc.featured });
  }),
);

export default router;