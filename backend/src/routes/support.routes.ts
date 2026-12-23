import { Router } from 'express';
import { asyncHandler, ok } from '../middleware/error';
import { AuthedRequest, optionalAuth, requireAuth } from '../middleware/auth';
import { SupportTicket } from '../models/Marketplace';
import { FAQS } from '../services/labels';
import { notify } from '../services/notification.service';

const router = Router();

router.get(
  '/faqs',
  optionalAuth,
  asyncHandler(async (_req, res) => {
    return ok(res, FAQS);
  }),
);

router.use(requireAuth);

function serialize(t: any) {
  return {
    id: String(t._id),
    userId: String(t.userId),
    subject: t.subject,
    category: t.category,
    bookingId: t.bookingId ? String(t.bookingId) : undefined,
    status: t.status,
    messages: (t.messages ?? []).map((m: any) => ({ id: String(m._id ?? Math.random()), sender: m.sender, text: m.text, createdAt: m.at ?? m.createdAt })),
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

router.get(
  '/tickets',
  asyncHandler(async (req: AuthedRequest, res) => {
    const docs = await SupportTicket.find({ userId: req.user!.id }).sort({ updatedAt: -1 }).lean();
    return ok(res, docs.map(serialize));
  }),
);

router.post(
  '/tickets',
  asyncHandler(async (req: AuthedRequest, res) => {
    const { subject, category, bookingId, message } = req.body ?? {};
    if (!subject || !message) {
      return ok(res, { error: { code: 'VALIDATION', message: 'subject and message are required' } }, 400);
    }
    const ticket = await SupportTicket.create({
      userId: req.user!.id,
      subject: String(subject).slice(0, 160),
      category: String(category ?? 'other'),
      bookingId: bookingId ?? undefined,
      status: 'open',
      messages: [{ sender: 'user', text: String(message).slice(0, 4000), at: new Date() }],
    });
    await notify(req.user!.id, 'support', 'Support ticket created', `We have received "${ticket.subject}".`, { ticketId: String(ticket._id) });
    return ok(res, serialize(ticket), 201);
  }),
);

router.get(
  '/tickets/:id',
  asyncHandler(async (req: AuthedRequest, res) => {
    const ticket = await SupportTicket.findOne({ _id: req.params.id, userId: req.user!.id }).lean();
    if (!ticket) return ok(res, { error: { code: 'NOT_FOUND', message: 'Ticket not found' } }, 404);
    return ok(res, serialize(ticket));
  }),
);

router.post(
  '/tickets/:id/messages',
  asyncHandler(async (req: AuthedRequest, res) => {
    const ticket = await SupportTicket.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!ticket) return ok(res, { error: { code: 'NOT_FOUND', message: 'Ticket not found' } }, 404);
    const text = String(req.body?.text ?? '').trim();
    if (!text) return ok(res, { error: { code: 'VALIDATION', message: 'Message cannot be empty' } }, 400);
    ticket.messages.push({ sender: 'user', text: text.slice(0, 4000), at: new Date() } as any);
    if (ticket.status === 'resolved') ticket.status = 'open';
    ticket.updatedAt = new Date();
    await ticket.save();
    return ok(res, serialize(ticket));
  }),
);

export default router;