import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok, validate } from '../middleware/error';
import { AuthedRequest, requireAuth } from '../middleware/auth';
import { Booking } from '../models/Inventory';
import {
  cancelBooking,
  computeQuoteFor,
  createBooking,
  getBooking,
  listBookings,
  respondToBooking,
  upsertReview,
} from '../services/booking.service';
import { createOrder } from '../services/payment.service';
import { syncAuthorizeNetPayment } from '../services/payment.service';
import { sweep } from '../services/booking.service';

const router = Router();
router.use(requireAuth);

const bookingSchema = z.object({
  propertyId: z.string().min(1),
  roomId: z.string().min(1),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  units: z.coerce.number().min(1).max(20).default(1),
  guests: z.coerce.number().min(1).max(30),
  couponCode: z.string().optional(),
});

router.get(
  '/quote',
  asyncHandler(async (_req, res) => {
    return ok(res, { error: { code: 'METHOD', message: 'Use POST /api/bookings/quote' } }, 405);
  }),
);

router.post(
  '/quote',
  validate(bookingSchema),
  asyncHandler(async (req: AuthedRequest, res) => {
    const quote = await computeQuoteFor(req.user!.doc, (req as any).validated);
    return ok(res, quote);
  }),
);

router.post(
  '/',
  validate(bookingSchema),
  asyncHandler(async (req: AuthedRequest, res) => {
    const booking = await createBooking(req.user!.doc, (req as any).validated);
    return ok(res, booking, 201);
  }),
);

router.get(
  '/',
  asyncHandler(async (req: AuthedRequest, res) => {
    return ok(res, await listBookings(req.user!.doc));
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req: AuthedRequest, res) => {
    return ok(res, await getBooking(req.user!.doc, req.params.id));
  }),
);

router.post(
  '/:id/cancel',
  asyncHandler(async (req: AuthedRequest, res) => {
    const reason = String(req.body?.reason ?? '').slice(0, 300);
    return ok(res, await cancelBooking(req.user!.doc, req.params.id, reason));
  }),
);

router.post(
  '/:id/respond',
  asyncHandler(async (req: AuthedRequest, res) => {
    const action = req.body?.action === 'decline' ? 'decline' : 'accept';
    const message = String(req.body?.message ?? '').slice(0, 300);
    return ok(res, await respondToBooking(req.user!.doc, req.params.id, action as 'accept' | 'decline', message || undefined));
  }),
);

router.post(
  '/:id/payment-order',
  asyncHandler(async (req: AuthedRequest, res) => {
    return ok(res, await createOrder(req.user!.doc, req.params.id));
  }),
);

router.get(
  '/:id/payment-status',
  asyncHandler(async (req: AuthedRequest, res) => {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return ok(res, { error: { code: 'NOT_FOUND', message: 'Booking not found' } }, 404);
    if (String(booking.customerId) !== String(req.user!.id) && String(booking.hostId) !== String(req.user!.id)) {
      return ok(res, { error: { code: 'FORBIDDEN', message: 'Not allowed' } }, 403);
    }
    if (booking.authorizeNetOrderId && booking.paymentStatus === 'created') {
      await syncAuthorizeNetPayment(booking.authorizeNetOrderId);
    }
    return ok(res, await getBooking(req.user!.doc, req.params.id));
  }),
);

router.post(
  '/:id/verify-payment',
  asyncHandler(async (req: AuthedRequest, res) => {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return ok(res, { error: { code: 'NOT_FOUND', message: 'Booking not found' } }, 404);
    if (String(booking.customerId) !== String(req.user!.id)) {
      return ok(res, { error: { code: 'FORBIDDEN', message: 'Not allowed' } }, 403);
    }
    const body = req.body ?? {};
    if (!body.razorpay_order_id || !body.razorpay_payment_id || !body.razorpay_signature) {
      return ok(
        res,
        {
          error: {
            code: 'SIGNATURE_MISSING',
            message: 'razorpay_order_id, razorpay_payment_id and razorpay_signature are required. A booking is confirmed only after server-side verification.',
          },
        },
        400,
      );
    }
    const { verifyCheckout } = await import('../services/payment.service');
    const updated = await verifyCheckout({
      razorpay_order_id: String(body.razorpay_order_id),
      razorpay_payment_id: String(body.razorpay_payment_id),
      razorpay_signature: String(body.razorpay_signature),
    });
    return ok(res, await getBooking(req.user!.doc, String(updated._id)));
  }),
);

router.post(
  '/:id/review',
  validate(z.object({ rating: z.coerce.number().min(1).max(5), comment: z.string().min(10).max(2000) })),
  asyncHandler(async (req: AuthedRequest, res) => {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return ok(res, { error: { code: 'NOT_FOUND', message: 'Booking not found' } }, 404);
    if (String(booking.customerId) !== String(req.user!.id)) {
      return ok(res, { error: { code: 'FORBIDDEN', message: 'Only the guest can review this stay' } }, 403);
    }
    if (booking.status !== 'completed') {
      return ok(res, { error: { code: 'INVALID_STATE', message: 'You can review only after your stay' } }, 409);
    }
    const body = (req as any).validated;
    const review = await upsertReview(booking, body.rating, body.comment, req.user!.doc);
    return ok(
      res,
      {
        id: String(review._id),
        bookingId: String(booking._id),
        propertyId: String(booking.propertyId),
        author: { id: req.user!.id, name: req.user!.doc.name, avatar: req.user!.doc.avatar, verified: true },
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt,
        stayMonth: String(review.createdAt).slice(0, 7),
      },
      201,
    );
  }),
);

router.get(
  '/_sweep',
  asyncHandler(async (_req, res) => {
    return ok(res, await sweep());
  }),
);

export default router;