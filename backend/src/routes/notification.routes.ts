import { Router } from 'express';
import { asyncHandler, ok } from '../middleware/error';
import { AuthedRequest, requireAuth } from '../middleware/auth';
import { Notification } from '../models/Marketplace';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req: AuthedRequest, res) => {
    const docs = await Notification.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(100).lean();
    return ok(
      res,
      docs.map((d: any) => ({
        id: String(d._id),
        userId: String(d.userId),
        type: d.type,
        title: d.title,
        body: d.body,
        bookingId: d.bookingId ? String(d.bookingId) : undefined,
        threadId: d.threadId ? String(d.threadId) : undefined,
        ticketId: d.ticketId ? String(d.ticketId) : undefined,
        read: d.read,
        createdAt: d.createdAt,
      })),
    );
  }),
);

router.post(
  '/:id/read',
  asyncHandler(async (req: AuthedRequest, res) => {
    await Notification.updateOne({ _id: req.params.id, userId: req.user!.id }, { $set: { read: true } });
    return ok(res, { read: true });
  }),
);

router.post(
  '/read-all',
  asyncHandler(async (req: AuthedRequest, res) => {
    await Notification.updateMany({ userId: req.user!.id, read: false }, { $set: { read: true } });
    return ok(res, { read: true });
  }),
);

export default router;