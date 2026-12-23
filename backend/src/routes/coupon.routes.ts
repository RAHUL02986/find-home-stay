import { Router } from 'express';
import { asyncHandler, ok } from '../middleware/error';
import { optionalAuth } from '../middleware/auth';
import { Coupon } from '../models/Marketplace';

const router = Router();

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (_req, res) => {
    const docs = await Coupon.find({ active: true }).sort({ createdAt: -1 }).lean();
    return ok(
      res,
      docs.map((d: any) => ({
        code: d.code,
        title: d.title,
        description: d.description,
        type: d.type,
        value: d.value,
        maxDiscount: d.maxDiscount,
        minOrder: d.minOrder,
        minNights: d.minNights,
        firstBookingOnly: d.firstBookingOnly,
        expiresAt: d.expiresAt,
        applicableCities: d.applicableCities,
        active: d.active,
      })),
    );
  }),
);

router.post(
  '/apply',
  asyncHandler(async (req, res) => {
    const { code, roomSubtotal, nights, city } = req.body ?? {};
    const { validateCoupon } = await import('../lib/pricing');
    const coupon = await Coupon.findOne({ code: String(code ?? '').toUpperCase() }).lean();
    const result = validateCoupon(coupon, {
      roomSubtotal: Number(roomSubtotal ?? 0),
      nights: Number(nights ?? 1),
      city: String(city ?? ''),
      firstBooking: true,
    });
    if (!result.ok) return ok(res, { error: { code: 'COUPON_INVALID', message: result.message } }, 400);
    return ok(res, { code: coupon!.code, discount: result.discount, message: result.message });
  }),
);

export default router;