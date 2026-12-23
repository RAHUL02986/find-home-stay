import { FilterQuery } from 'mongoose';
import { ApiError } from '../middleware/error';
import { InventoryDay } from '../models/Inventory';
import { addDays, eachNight, isWeekend, todayISO } from '../lib/dates';

export interface DayState {
  date: string;
  totalUnits: number;
  unitsBooked: number;
  unitsAvailable: number;
  blocked: boolean;
  price: number;
  available: boolean;
}

export function weekendPrice(room: any, date: string): number {
  return isWeekend(date) ? Math.round((room.basePrice * 1.15) / 5000) * 5000 : room.basePrice;
}

/** Create (or refresh) inventory documents for the requested nights. */
export async function ensureDays(room: any, dates: string[]): Promise<void> {
  if (!dates.length) return;
  const ops = dates.map((date) => ({
    updateOne: {
      filter: { roomId: room._id, date },
      update: {
        $setOnInsert: {
          totalUnits: room.totalUnits,
          unitsBooked: 0,
          blocked: false,
          price: weekendPrice(room, date),
        },
      },
      upsert: true,
    },
  }));
  await InventoryDay.bulkWrite(ops, { ordered: false });
}

export async function dayStates(room: any, from: string, to: string): Promise<Map<string, DayState>> {
  const dates = eachNight(from, to);
  await ensureDays(room, dates);
  const docs = await InventoryDay.find({ roomId: room._id, date: { $in: dates } }).lean();
  const map = new Map<string, DayState>();
  for (const date of dates) {
    const doc = docs.find((d: any) => d.date === date);
    const unitsBooked = doc?.unitsBooked ?? 0;
    const totalUnits = doc?.totalUnits ?? room.totalUnits;
    const blocked = Boolean(doc?.blocked);
    const unitsAvailable = blocked ? 0 : Math.max(0, totalUnits - unitsBooked);
    map.set(date, {
      date,
      totalUnits,
      unitsBooked,
      unitsAvailable,
      blocked,
      price: doc?.price ?? weekendPrice(room, date),
      available: !blocked && unitsAvailable > 0,
    });
  }
  return map;
}

export async function availability(room: any, from: string, to: string): Promise<DayState[]> {
  const map = await dayStates(room, from, to);
  return [...map.values()];
}

/**
 * Atomically reserve `units` for every night in the range.
 *
 * Each night is a conditional `$inc` on a document guarded by the unique
 * index { roomId, date } and the condition `unitsBooked + units <= totalUnits`,
 * so two concurrent reservations can never both succeed for the same unit.
 * If any night fails, the nights already incremented are rolled back.
 */
export async function reserve(room: any, dates: string[], units: number): Promise<void> {
  await ensureDays(room, dates);
  const done: string[] = [];
  for (const date of dates) {
    const updated = await InventoryDay.findOneAndUpdate(
      {
        roomId: room._id,
        date,
        blocked: false,
        $expr: { $lte: [{ $add: ['$unitsBooked', units] }, '$totalUnits'] },
      },
      { $inc: { unitsBooked: units } },
      { new: true },
    );
    if (!updated) {
      // roll back the nights already reserved
      if (done.length) {
        await InventoryDay.updateMany({ roomId: room._id, date: { $in: done } }, { $inc: { unitsBooked: -units } });
      }
      throw new ApiError(409, 'UNAVAILABLE', 'Not enough rooms available for these dates');
    }
    done.push(date);
  }
}

/** Release units previously reserved (cancellation, expiry, host decline). */
export async function release(roomId: any, dates: string[], units: number): Promise<void> {
  if (!dates.length) return;
  await InventoryDay.updateMany(
    { roomId, date: { $in: dates } } as FilterQuery<any>,
    [{ $set: { unitsBooked: { $max: [0, { $subtract: ['$unitsBooked', units] }] } } }],
  );
}

/** Host calendar: block/unblock nights and set custom prices. */
export async function setAvailability(
  room: any,
  dates: string[],
  patch: { blocked?: boolean; price?: number },
): Promise<DayState[]> {
  await ensureDays(room, dates);
  for (const date of dates) {
    const filter: FilterQuery<any> = { roomId: room._id, date };
    const update: Record<string, unknown> = {};
    if (patch.blocked === true) {
      // never block nights that are already fully booked
      const doc = await InventoryDay.findOne(filter).lean();
      if (doc && (doc as any).unitsBooked >= room.totalUnits) continue;
      update.blocked = true;
    }
    if (patch.blocked === false) update.blocked = false;
    if (patch.price != null) update.price = Math.max(10000, Math.round(patch.price));
    if (Object.keys(update).length) {
      await InventoryDay.updateOne(filter, { $set: update });
    }
  }
  const states = await dayStates(room, dates[0], addDays(dates[dates.length - 1], 1));
  return dates.map((d) => states.get(d)!);
}

export function futureDate(days: number): string {
  return addDays(todayISO(), days);
}