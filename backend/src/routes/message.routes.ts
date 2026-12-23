import { Router } from 'express';
import { asyncHandler, ok } from '../middleware/error';
import { AuthedRequest, requireAuth } from '../middleware/auth';
import { Message, Thread } from '../models/Marketplace';
import { Property } from '../models/Property';
import { User } from '../models/User';
import { summaryUser } from '../services/booking.service';
import { notify } from '../services/notification.service';

const router = Router();
router.use(requireAuth);

async function serializeThreads(userId: string) {
  const docs = await Thread.find({ participantIds: userId }).sort({ lastMessageAt: -1 }).limit(100).lean();
  return Promise.all(
    docs.map(async (t: any) => {
      const participants = await User.find({ _id: { $in: t.participantIds } }).lean();
      const messages = await Message.find({ threadId: t._id }).sort({ createdAt: 1 }).lean();
      const last = messages[messages.length - 1];
      const unreadCount = messages.filter((m: any) => !m.read && String(m.senderId) !== String(userId)).length;
      const property = t.propertyId ? await Property.findById(t.propertyId).lean() : null;
      return {
        id: String(t._id),
        propertyId: property ? String(property._id) : undefined,
        propertyTitle: property?.title,
        propertyImage: property?.images?.[0],
        participants: participants.map((p: any) => summaryUser(p)),
        lastMessage: last
          ? { id: String(last._id), threadId: String(last.threadId), senderId: String(last.senderId), text: last.text, createdAt: last.createdAt, read: last.read }
          : undefined,
        unreadCount,
        updatedAt: last?.createdAt ?? t.updatedAt,
      };
    }),
  );
}

router.get(
  '/threads',
  asyncHandler(async (req: AuthedRequest, res) => {
    return ok(res, await serializeThreads(req.user!.id));
  }),
);

router.post(
  '/threads',
  asyncHandler(async (req: AuthedRequest, res) => {
    const { propertyId, hostId, text } = req.body ?? {};
    if (!propertyId || !hostId || !text) {
      return ok(res, { error: { code: 'VALIDATION', message: 'propertyId, hostId and text are required' } }, 400);
    }
    const property = await Property.findById(propertyId).lean();
    if (!property) return ok(res, { error: { code: 'NOT_FOUND', message: 'Property not found' } }, 404);
    let thread = await Thread.findOne({ propertyId, participantIds: { $all: [req.user!.id, hostId] } });
    if (!thread) {
      thread = await Thread.create({ propertyId, participantIds: [req.user!.id, hostId], lastMessageAt: new Date() });
    }
    const message = await Message.create({ threadId: thread._id, senderId: req.user!.id, text: String(text).slice(0, 2000) });
    thread.lastMessageAt = message.createdAt;
    thread.updatedAt = message.createdAt;
    await thread.save();
    await notify(String(hostId), 'message', `${req.user!.doc.name} asked about ${property.title}`, String(text).slice(0, 90), {
      threadId: String(thread._id),
    });
    const threads = await serializeThreads(req.user!.id);
    return ok(res, threads.find((t) => t.id === String(thread!._id)) ?? threads[0], 201);
  }),
);

router.get(
  '/threads/:id',
  asyncHandler(async (req: AuthedRequest, res) => {
    const thread = await Thread.findOne({ _id: req.params.id, participantIds: req.user!.id });
    if (!thread) return ok(res, { error: { code: 'NOT_FOUND', message: 'Conversation not found' } }, 404);
    const messages = await Message.find({ threadId: thread._id }).sort({ createdAt: 1 }).lean();
    await Message.updateMany({ threadId: thread._id, read: false, senderId: { $ne: req.user!.id } }, { $set: { read: true } });
    return ok(
      res,
      messages.map((m: any) => ({
        id: String(m._id),
        threadId: String(m.threadId),
        senderId: String(m.senderId),
        text: m.text,
        createdAt: m.createdAt,
        read: true,
      })),
    );
  }),
);

router.post(
  '/threads/:id',
  asyncHandler(async (req: AuthedRequest, res) => {
    const thread = await Thread.findOne({ _id: req.params.id, participantIds: req.user!.id });
    if (!thread) return ok(res, { error: { code: 'NOT_FOUND', message: 'Conversation not found' } }, 404);
    const text = String(req.body?.text ?? '').trim();
    if (!text) return ok(res, { error: { code: 'VALIDATION', message: 'Message cannot be empty' } }, 400);
    const message = await Message.create({ threadId: thread._id, senderId: req.user!.id, text: text.slice(0, 2000) });
    thread.lastMessageAt = message.createdAt;
    thread.updatedAt = message.createdAt;
    await thread.save();
    const other = thread.participantIds.find((p: any) => String(p) !== req.user!.id);
    if (other) await notify(String(other), 'message', `${req.user!.doc.name} sent a message`, text.slice(0, 90), { threadId: String(thread._id) });
    return ok(
      res,
      { id: String(message._id), threadId: String(thread._id), senderId: req.user!.id, text, createdAt: message.createdAt, read: false },
      201,
    );
  }),
);

export default router;