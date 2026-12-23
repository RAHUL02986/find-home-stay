import { Router } from 'express';
import { asyncHandler, ok } from '../middleware/error';
import { Room } from '../models/Property';
import { availability } from '../services/inventory';
import { addDays, todayISO } from '../lib/dates';

const router = Router();

router.get(
  '/:id/availability',
  asyncHandler(async (req, res) => {
    const room = await Room.findById(req.params.id);
    if (!room) return ok(res, { error: { code: 'NOT_FOUND', message: 'Room not found' } }, 404);
    const from = String(req.query.from ?? todayISO());
    const to = String(req.query.to ?? addDays(from, 60));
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

export default router;