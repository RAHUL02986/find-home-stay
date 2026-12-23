import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok, validate } from '../middleware/error';
import { AuthedRequest, optionalAuth } from '../middleware/auth';
import { Property } from '../models/Property';
import { Room } from '../models/Property';
import { Review, WishlistCollection } from '../models/Marketplace';
import { User } from '../models/User';
import { serializeProperty } from '../services/booking.service';
import { dayStates } from '../services/inventory';
import { nightsBetween } from '../lib/dates';
import { inBounds } from '../lib/geo';

const router = Router();

const searchSchema = z.object({
  query: z.string().optional(),
  city: z.string().optional(),
  checkIn: z.string().optional(),
  checkOut: z.string().optional(),
  guests: z.coerce.number().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  types: z.string().optional(),
  amenities: z.string().optional(),
  minRating: z.coerce.number().optional(),
  instantBook: z.string().optional(),
  freeCancellation: z.string().optional(),
  sort: z.enum(['recommended', 'price_asc', 'price_desc', 'rating', 'newest']).optional(),
  north: z.coerce.number().optional(),
  south: z.coerce.number().optional(),
  east: z.coerce.number().optional(),
  west: z.coerce.number().optional(),
  limit: z.coerce.number().optional(),
});

const truthy = (v?: string) => v === '1' || v === 'true' || v === 'yes';

router.get(
  '/',
  optionalAuth,
  validate(searchSchema, 'query'),
  asyncHandler(async (req: AuthedRequest, res) => {
    const q = (req as any).validated as z.infer<typeof searchSchema>;
    const filter: Record<string, unknown> = { isPublished: true };
    if (q.city) filter.city = q.city;
    if (q.types) filter.type = { $in: q.types.split(',').map((s) => s.trim()) };
    if (q.amenities) filter.amenities = { $all: q.amenities.split(',').map((s) => s.trim()) };
    if (q.minRating) filter.rating = { $gte: q.minRating };
    if (q.instantBook && truthy(q.instantBook)) filter.instantBook = true;
    if (q.freeCancellation && truthy(q.freeCancellation)) filter.cancellationPolicy = 'flexible';

    const docs = await Property.find(filter).limit(q.limit ?? 200).lean();

    const roomsByProperty = await Room.find({ propertyId: { $in: docs.map((d: any) => d._id) }, isActive: true }).lean();
    const roomsMap = new Map<string, any[]>();
    roomsByProperty.forEach((r: any) => {
      const key = String(r.propertyId);
      roomsMap.set(key, [...(roomsMap.get(key) ?? []), r]);
    });

    let list = docs
      .map((d: any) => serializeProperty(d, roomsMap.get(String(d._id)) ?? []))
      .filter((p) => {
        if (q.minPrice != null && p.basePrice < q.minPrice) return false;
        if (q.maxPrice != null && p.basePrice > q.maxPrice) return false;
        if (q.guests && !(p.rooms ?? []).some((r) => r.maxGuests >= q.guests!)) return false;
        if (q.north != null) {
          const b = { north: q.north!, south: q.south!, east: q.east!, west: q.west! };
          if (!inBounds(p.location.lat, p.location.lng, b)) return false;
        }
        if (q.query) {
          const hay = `${p.title} ${p.city} ${p.state} ${p.type} ${p.description}`.toLowerCase();
          return q.query
            .toLowerCase()
            .split(/\s+/)
            .every((term) => hay.includes(term));
        }
        return true;
      });

    if (q.checkIn && q.checkOut && nightsBetween(q.checkIn, q.checkOut) > 0) {
      const results = await Promise.all(
        list.map(async (p) => {
          const docsForProperty = roomsMap.get(p.id);
          if (!docsForProperty?.length) return null;
          const states = await Promise.all(docsForProperty.map((doc: any) => dayStates(doc, q.checkIn!, q.checkOut!)));
          const bookable = states.some((perRoom) => [...perRoom.values()].every((s) => !s.blocked && s.unitsAvailable >= 1));
          return bookable ? p : null;
        }),
      );
      list = results.filter(Boolean) as typeof list;
    }

    const sort = q.sort ?? 'recommended';
    list.sort((a, b) => {
      if (sort === 'price_asc') return a.basePrice - b.basePrice;
      if (sort === 'price_desc') return b.basePrice - a.basePrice;
      if (sort === 'rating') return b.rating - a.rating;
      if (sort === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      const score = (p: any) => (p.featured ? 2 : 0) + p.rating / 5 + p.reviewCount / 1000;
      return score(b) - score(a);
    });

    if (req.user) {
      const wishlist = await WishlistCollection.find({ userId: req.user.id }).lean();
      const ids = new Set(wishlist.flatMap((w: any) => w.propertyIds.map((id: any) => String(id))));
      list = list.map((p) => ({ ...p, wishlisted: ids.has(p.id) }));
    }

    return ok(res, { properties: list, total: list.length });
  }),
);

router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const doc = await Property.findById(req.params.id).lean();
    if (!doc) return ok(res, { error: { code: 'NOT_FOUND', message: 'Property not found' } }, 404);
    const rooms = await Room.find({ propertyId: doc._id }).sort({ basePrice: 1 }).lean();
    let wishlisted = false;
    if (req.user) {
      wishlisted = Boolean(await WishlistCollection.exists({ userId: req.user.id, propertyIds: doc._id }));
    }
    const host = await User.findById(doc.hostId).lean();
    return ok(res, {
      ...serializeProperty(doc, rooms, wishlisted),
      host: host
        ? {
            id: String(host._id),
            name: host.name,
            avatar: host.avatar,
            city: host.city,
            verified: Boolean(host.verified),
            superhost: Boolean(host.hostProfile?.superhost),
          }
        : undefined,
    });
  }),
);

router.get(
  '/:id/reviews',
  asyncHandler(async (req, res) => {
    const reviews = await Review.find({ propertyId: req.params.id })
      .sort({ createdAt: -1 })
      .limit(50)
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
          city: r.authorId?.city,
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
