import { storage } from '../storage';
import { buildSeed, DEMO_PASSWORD, SeedBundle } from './seed';
import { ClientError, DataClient } from '../client';
import {
  AppNotification,
  AuthResult,
  AvailabilityDay,
  Booking,
  Coupon,
  CouponInput,
  AdminProperty,
  AdminKycSubmission,
  EarningsMonth,
  EarningsSummary,
  Faq,
  HostDashboard,
  KycSubmission,
  Message,
  PaymentOrder,
  Payout,
  PayoutMethod,
  Property,
  PropertyInput,
  Quote,
  RegisterPayload,
  Review,
  Room,
  RoomInput,
  SearchParams,
  SearchResult,
  SupportTicket,
  Thread,
  User,
  WishlistCollection,
} from '../../types';
import { addDays, bookingCode, eachNight, maskDocument, nightsBetween, parseISODate, todayISO, uid } from '../format';
import { computeQuote, estimateRefund, HOLD_MINUTES, validateCoupon } from '../pricing';
import { inBounds } from '../geo';

const STORE_KEY = 'stayfinder.sandbox.v1';
const HOLD_MS = HOLD_MINUTES * 60 * 1000;

interface SandboxState extends SeedBundle {
  passwords: Record<string, string>;
  wishlists: Record<string, WishlistCollection[]>;
  version: number;
}

let state: SandboxState | null = null;
let loading: Promise<SandboxState> | null = null;
let lock: Promise<unknown> = Promise.resolve();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function freshState(): SandboxState {
  const seed = buildSeed();
  const passwords: Record<string, string> = {};
  seed.users.forEach((u) => {
    passwords[u.email.toLowerCase()] = DEMO_PASSWORD;
  });
  const wishlists: Record<string, WishlistCollection[]> = {};
  seed.users.forEach((u) => {
    wishlists[u.id] = [{ id: `wl_${u.id}_saved`, name: 'Saved', propertyIds: [], createdAt: new Date().toISOString() }];
  });
  wishlists['u_cust_aarav'] = [
    { id: 'wl_aarav_saved', name: 'Saved', propertyIds: ['p_goa_solitude', 'p_udaipur_noor', 'p_wayanad_banyan'], createdAt: new Date().toISOString() },
    { id: 'wl_aarav_winter', name: 'Winter trip', propertyIds: ['p_manali_mistwood', 'p_nainital_pinewood'], createdAt: new Date().toISOString() },
  ];
  return { ...seed, passwords, wishlists, version: 1 };
}

async function load(): Promise<SandboxState> {
  if (state) return state;
  if (loading) return loading;
  loading = (async () => {
    const stored = await storage.get<SandboxState>(STORE_KEY);
    if (stored && stored.version === 1 && stored.properties?.length) {
      state = stored;
    } else {
      state = freshState();
      await storage.set(STORE_KEY, state);
    }
    return state;
  })();
  return loading;
}

function persist(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (state) void storage.set(STORE_KEY, state);
  }, 120);
}

/** Serialises mutations — the local analogue of the API's atomic reservation. */
function withLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const next = lock.then(fn, fn);
  lock = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

const wait = (ms = 220) => new Promise((r) => setTimeout(r, ms));

function userFromToken(s: SandboxState, token: string | null): User {
  if (!token) throw new ClientError('Sign in to continue', 'UNAUTHENTICATED');
  const id = token.replace(/^sandbox:/, '');
  const user = s.users.find((u) => u.id === id);
  if (!user) throw new ClientError('Your session has expired. Please sign in again.', 'UNAUTHENTICATED');
  return user;
}

function summary(u: User) {
  return { id: u.id, name: u.name, avatar: u.avatar, city: u.city, verified: u.verified, superhost: u.hostProfile?.superhost };
}

function isWeekend(iso: string): boolean {
  const d = parseISODate(iso).getDay();
  return d === 5 || d === 6;
}

const ACTIVE_STATUSES: Booking['status'][] = ['hold', 'payment_verified', 'confirmed', 'completed'];

function nightPrice(s: SandboxState, room: Room, date: string): number {
  const custom = s.prices[room.id]?.[date];
  if (custom) return custom;
  return isWeekend(date) ? Math.round((room.basePrice * 1.15) / 5000) * 5000 : room.basePrice;
}

function unitsBooked(s: SandboxState, roomId: string, date: string): number {
  let units = 0;
  for (const b of s.bookings) {
    if (b.roomId !== roomId) continue;
    if (!ACTIVE_STATUSES.includes(b.status)) continue;
    if (date >= b.checkIn && date < b.checkOut) units += b.units;
  }
  return units;
}

function dayInfo(s: SandboxState, room: Room, date: string): AvailabilityDay {
  const blocked = (s.blocked[room.id] ?? []).includes(date);
  const booked = unitsBooked(s, room.id, date);
  const unitsAvailable = blocked ? 0 : Math.max(0, room.totalUnits - booked);
  return { date, available: unitsAvailable > 0, unitsAvailable, totalUnits: room.totalUnits, price: nightPrice(s, room, date), blocked };
}

function rangeAvailability(s: SandboxState, room: Room, checkIn: string, checkOut: string, units: number) {
  const nights = eachNight(checkIn, checkOut);
  let minUnits = room.totalUnits;
  let subtotal = 0;
  let blocked = false;
  for (const night of nights) {
    const info = dayInfo(s, room, night);
    if (info.blocked) blocked = true;
    minUnits = Math.min(minUnits, info.unitsAvailable);
    subtotal += info.price;
  }
  return { nights: nights.length, unitsAvailable: blocked ? 0 : minUnits, subtotal, blocked };
}

function sweep(s: SandboxState): void {
  const nowMs = Date.now();
  for (const b of s.bookings) {
    if (b.status === 'hold' && b.holdExpiresAt && new Date(b.holdExpiresAt).getTime() < nowMs) {
      b.status = 'expired';
      b.paymentStatus = 'failed';
      b.timeline.push({ at: new Date().toISOString(), label: 'Hold expired', actor: 'system', note: 'Payment was not completed in time; the room was released.' });
      notify(s, b.customerId, 'booking', 'Booking hold expired', `${b.property.title} — the room has been released.`, { bookingId: b.id });
    }
    if (b.status === 'confirmed' && b.checkOut <= todayISO()) {
      b.status = 'completed';
      b.timeline.push({ at: new Date().toISOString(), label: 'Stay completed', actor: 'system' });
      notify(s, b.customerId, 'review', `How was ${b.property.title}?`, 'Leave a review for your recent stay.', { bookingId: b.id });
    }
  }
}

function notify(
  s: SandboxState,
  userId: string,
  type: AppNotification['type'],
  title: string,
  body: string,
  data: { bookingId?: string; threadId?: string; ticketId?: string } = {},
): void {
  s.notifications.unshift({
    id: uid('ntf'),
    userId,
    type,
    title,
    body,
    ...data,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

function hydrateProperty(s: SandboxState, p: Property, user?: User | null): Property {
  const host = s.users.find((u) => u.id === p.hostId);
  const rooms = s.rooms.filter((r) => r.propertyId === p.id);
  const active = rooms.filter((r) => r.isActive);
  const basePrice = active.length ? Math.min(...active.map((r) => r.basePrice)) : p.basePrice;
  const wishlisted = user ? (s.wishlists[user.id] ?? []).some((c) => c.propertyIds.includes(p.id)) : false;
  return { ...p, host: host ? summary(host) : undefined, rooms, basePrice, wishlisted };
}

function decorateBooking(s: SandboxState, b: Booking): Booking {
  return { ...b, reviewed: s.reviews.some((r) => r.bookingId === b.id) };
}

function quoteFor(
  s: SandboxState,
  user: User,
  payload: { propertyId: string; roomId: string; checkIn: string; checkOut: string; units: number; guests: number; couponCode?: string },
): Quote {
  const room = s.rooms.find((r) => r.id === payload.roomId);
  if (!room) throw new ClientError('Room not found', 'NOT_FOUND');
  const property = s.properties.find((p) => p.id === room.propertyId);
  if (!property) throw new ClientError('Property not found', 'NOT_FOUND');
  const nights = nightsBetween(payload.checkIn, payload.checkOut);
  if (nights <= 0) throw new ClientError('Select a valid date range', 'INVALID_DATES');
  if (payload.checkIn < todayISO()) throw new ClientError('Check-in cannot be in the past', 'INVALID_DATES');
  if (nights < room.minNights) throw new ClientError(`Minimum stay is ${room.minNights} night(s)`, 'MIN_NIGHTS');
  if (payload.guests > room.maxGuests * payload.units) {
    throw new ClientError(`This room hosts up to ${room.maxGuests * payload.units} guest(s)`, 'CAPACITY');
  }
  const avail = rangeAvailability(s, room, payload.checkIn, payload.checkOut, payload.units);
  const nightlyRate = Math.round(avail.subtotal / nights);
  let discount = 0;
  let couponCode: string | undefined;
  if (payload.couponCode) {
    const coupon = s.coupons.find((c) => c.code.toUpperCase() === payload.couponCode!.toUpperCase());
      if (coupon?.hostId && coupon.hostId !== property.hostId) {
        throw new ClientError('This coupon is not valid for this property', 'COUPON_INVALID');
      }
    const firstBooking = !s.bookings.some((b) => b.customerId === user.id && b.paymentStatus === 'captured');
    const res = validateCoupon(coupon, { roomSubtotal: nightlyRate * nights * payload.units, nights, city: property.city, firstBooking });
    if (!res.ok) throw new ClientError(res.message, 'COUPON_INVALID');
    discount = res.discount;
    couponCode = coupon!.code;
  }
  const pricing = computeQuote({
    nightlyRate, nights, units: payload.units, cleaningFee: room.cleaningFee, discount, couponCode,
  });
  const enough = avail.unitsAvailable >= payload.units;
  return {
    ...pricing,
    available: enough,
    unitsAvailable: avail.unitsAvailable,
    reason: avail.blocked ? 'Some dates are blocked by the host' : enough ? undefined : 'Not enough rooms available for these dates',
    roomId: room.id,
    checkIn: payload.checkIn,
    checkOut: payload.checkOut,
    guests: payload.guests,
  };
}

function monthsBetween(count: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

export function createSandboxClient(): DataClient {
  const client: DataClient = {
    mode: 'sandbox',

    /* ------------------------------- auth ------------------------------- */
    async login(email, password) {
      await wait();
      const s = await load();
      const user = s.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!user || s.passwords[email.trim().toLowerCase()] !== password) {
        throw new ClientError('Incorrect email or password', 'INVALID_CREDENTIALS');
      }
      return { token: `sandbox:${user.id}`, user };
    },

    async register(payload: RegisterPayload) {
      await wait();
      return withLock(async () => {
        const s = await load();
        const email = payload.email.trim().toLowerCase();
        if (s.users.some((u) => u.email.toLowerCase() === email)) {
          throw new ClientError('An account with this email already exists', 'EMAIL_TAKEN');
        }
        const user: User = {
          id: uid('u'),
          name: payload.name.trim(),
          email,
          phone: payload.phone,
          role: payload.role,
          verified: false,
          createdAt: new Date().toISOString(),
          notificationPrefs: { bookingUpdates: true, messages: true, offers: true, push: true },
        };
        if (payload.role === 'host') {
          user.hostProfile = {
            kycStatus: 'not_started', superhost: false, responseRate: 100, responseTime: 'within a day',
            joinedAt: new Date().toISOString(), payoutVerified: false,
          };
        }
        s.users.push(user);
        s.passwords[email] = payload.password;
        s.wishlists[user.id] = [{ id: uid('wl'), name: 'Saved', propertyIds: [], createdAt: new Date().toISOString() }];
        notify(s, user.id, 'system', 'Welcome to StayFinder', 'Your account is ready. Verify your email to receive booking updates.');
        persist();
        return { token: `sandbox:${user.id}`, user } as AuthResult;
      });
    },

    async me(token) {
      await wait(120);
      const s = await load();
      return userFromToken(s, token);
    },

    async updateProfile(token, patch) {
      await wait();
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        Object.assign(user, patch);
        persist();
        return user;
      });
    },

    async becomeHost(token, payload) {
      await wait();
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        user.phone = payload.phone ?? user.phone;
        user.city = payload.city ?? user.city;
        user.bio = payload.bio ?? user.bio;
        if (!user.hostProfile) {
          user.hostProfile = {
            kycStatus: 'not_started', superhost: false, responseRate: 100, responseTime: 'within a day',
            joinedAt: new Date().toISOString(), payoutVerified: false,
          };
          s.wishlists[user.id] ??= [{ id: uid('wl'), name: 'Saved', propertyIds: [], createdAt: new Date().toISOString() }];
        }
        persist();
        return user;
      });
    },

    async registerPushToken() {
      /* sandbox: no push provider */
    },

    async requestPasswordReset(email) {
      await wait();
      const s = await load();
      const exists = s.users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      return {
        message: exists
          ? 'Sandbox accounts are not linked to an email provider. Demo accounts use the password "demo1234".'
          : 'If an account exists for that email, a reset link has been sent.',
      };
    },

    async uploadImage(_token, uri) {
      await wait(200);
      return uri;
    },

    /* ----------------------------- catalogue ---------------------------- */
    async searchProperties(token, params: SearchParams) {
      await wait(160);
      const s = await load();
      sweep(s);
      const user = token ? s.users.find((u) => `sandbox:${u.id}` === token) ?? null : null;
      const q = (params.query ?? '').trim().toLowerCase();
      let list = s.properties.filter((p) => p.isPublished).map((p) => hydrateProperty(s, p, user));

      if (q) {
        list = list.filter((p) => {
          const hay = `${p.title} ${p.city} ${p.state} ${p.type} ${p.description}`.toLowerCase();
          return q.split(/\s+/).every((term) => hay.includes(term));
        });
      }
      if (params.city) list = list.filter((p) => p.city.toLowerCase() === params.city!.toLowerCase());
      if (params.types?.length) list = list.filter((p) => params.types!.includes(p.type));
      if (params.amenities?.length) list = list.filter((p) => params.amenities!.every((a) => p.amenities.includes(a)));
      if (params.minPrice != null) list = list.filter((p) => p.basePrice >= params.minPrice!);
      if (params.maxPrice != null) list = list.filter((p) => p.basePrice <= params.maxPrice!);
      if (params.minRating != null) list = list.filter((p) => p.rating >= params.minRating!);
      if (params.instantBook) list = list.filter((p) => p.instantBook);
      if (params.freeCancellation) list = list.filter((p) => p.cancellationPolicy === 'flexible');
      if (params.bounds) {
        const b = params.bounds;
        list = list.filter((p) => inBounds(p.location.lat, p.location.lng, b));
      }
      if (params.guests && params.guests > 0) {
        list = list.filter((p) => (p.rooms ?? []).some((r) => r.isActive && r.maxGuests >= params.guests!));
      }
      if (params.checkIn && params.checkOut && nightsBetween(params.checkIn, params.checkOut) > 0) {
        list = list.filter((p) =>
          (p.rooms ?? []).some((r) => {
            if (!r.isActive) return false;
            const avail = rangeAvailability(s, r, params.checkIn!, params.checkOut!, 1);
            return avail.unitsAvailable >= 1 && !avail.blocked;
          }),
        );
      }
      const sort = params.sort ?? 'recommended';
      list.sort((a, b) => {
        if (sort === 'price_asc') return a.basePrice - b.basePrice;
        if (sort === 'price_desc') return b.basePrice - a.basePrice;
        if (sort === 'rating') return b.rating - a.rating;
        if (sort === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        const score = (p: Property) => (p.featured ? 2 : 0) + p.rating / 5 + p.reviewCount / 1000;
        return score(b) - score(a);
      });
      return { properties: list, total: list.length };
    },

    async getProperty(token, id) {
      await wait(160);
      const s = await load();
      const p = s.properties.find((x) => x.id === id);
      if (!p) throw new ClientError('Property not found', 'NOT_FOUND');
      const user = token ? s.users.find((u) => `sandbox:${u.id}` === token) ?? null : null;
      return hydrateProperty(s, p, user);
    },

    async getRoomAvailability(roomId, from, to) {
      await wait(120);
      const s = await load();
      sweep(s);
      const room = s.rooms.find((r) => r.id === roomId);
      if (!room) throw new ClientError('Room not found', 'NOT_FOUND');
      return eachNight(from, to).map((d) => dayInfo(s, room, d));
    },

    async getReviews(propertyId) {
      await wait(140);
      const s = await load();
      return s.reviews.filter((r) => r.propertyId === propertyId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },

    /* ----------------------------- wishlist ----------------------------- */
    async getWishlist(token) {
      await wait(120);
      const s = await load();
      const user = userFromToken(s, token);
      return s.wishlists[user.id] ?? [];
    },

    async toggleWishlist(token, propertyId, collectionId) {
      await wait(100);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const cols = (s.wishlists[user.id] ??= [{ id: uid('wl'), name: 'Saved', propertyIds: [], createdAt: new Date().toISOString() }]);
        const target = collectionId ? cols.find((c) => c.id === collectionId) ?? cols[0] : cols[0];
        if (target.propertyIds.includes(propertyId)) {
          target.propertyIds = target.propertyIds.filter((id) => id !== propertyId);
        } else {
          target.propertyIds.unshift(propertyId);
        }
        persist();
        return cols;
      });
    },

    async createCollection(token, name) {
      await wait();
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const cols = (s.wishlists[user.id] ??= []);
        cols.push({ id: uid('wl'), name: name.trim() || 'New list', propertyIds: [], createdAt: new Date().toISOString() });
        persist();
        return cols;
      });
    },

    async deleteCollection(token, collectionId) {
      await wait();
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const cols = (s.wishlists[user.id] ??= []);
        if (cols.length <= 1) throw new ClientError('Keep at least one list', 'LAST_COLLECTION');
        s.wishlists[user.id] = cols.filter((c) => c.id !== collectionId);
        persist();
        return s.wishlists[user.id];
      });
    },

    /* ------------------------------ booking ----------------------------- */
    async getQuote(token, payload) {
      await wait(180);
      const s = await load();
      sweep(s);
      const user = userFromToken(s, token);
      return quoteFor(s, user, payload);
    },

    async createBooking(token, payload) {
      await wait(320);
      return withLock(async () => {
        const s = await load();
        sweep(s);
        const user = userFromToken(s, token);
        const quote = quoteFor(s, user, payload);
        if (!quote.available) throw new ClientError(quote.reason ?? 'Room unavailable', 'UNAVAILABLE');
        const room = s.rooms.find((r) => r.id === payload.roomId)!;
        const property = s.properties.find((p) => p.id === room.propertyId)!;
        const host = s.users.find((u) => u.id === property.hostId)!;
        const now = new Date().toISOString();
        const booking: Booking = {
          id: uid('bk'),
          code: bookingCode(),
          propertyId: property.id,
          property: {
            id: property.id, title: property.title, city: property.city, state: property.state,
            images: property.images.slice(0, 3), type: property.type, cancellationPolicy: property.cancellationPolicy,
            checkInTime: property.checkInTime, checkOutTime: property.checkOutTime, location: property.location,
          },
          roomId: room.id,
          room: { id: room.id, name: room.name, bedType: room.bedType, bedCount: room.bedCount, maxGuests: room.maxGuests, images: room.images },
          customerId: user.id,
          customer: summary(user),
          hostId: host.id,
          host: summary(host),
          checkIn: payload.checkIn,
          checkOut: payload.checkOut,
          nights: quote.nights,
          guests: payload.guests,
          units: payload.units,
          pricing: quote,
          status: 'hold',
          paymentStatus: 'unpaid',
          holdExpiresAt: new Date(Date.now() + HOLD_MS).toISOString(),
          timeline: [{ at: now, label: 'Booking requested — room held', actor: 'customer', note: `Hold expires in ${HOLD_MINUTES} minutes unless payment is completed.` }],
          createdAt: now,
          isSimulated: true,
        };
        s.bookings.unshift(booking);
        notify(s, host.id, 'booking', 'New booking request', `${user.name} requested ${quote.nights} night(s) at ${property.title}.`, { bookingId: booking.id });
        persist();
        return booking;
      });
    },

    async listBookings(token) {
      await wait(180);
      const s = await load();
      sweep(s);
      persist();
      const user = userFromToken(s, token);
      return s.bookings
        .filter((b) => b.customerId === user.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .map((b) => decorateBooking(s, b));
    },

    async listHostBookings(token) {
      await wait(180);
      const s = await load();
      sweep(s);
      persist();
      const user = userFromToken(s, token);
      return s.bookings
        .filter((b) => b.hostId === user.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .map((b) => decorateBooking(s, b));
    },

    async getBooking(token, id) {
      await wait(140);
      const s = await load();
      sweep(s);
      const user = userFromToken(s, token);
      const b = s.bookings.find((x) => x.id === id);
      if (!b) throw new ClientError('Booking not found', 'NOT_FOUND');
      if (b.customerId !== user.id && b.hostId !== user.id) throw new ClientError('You do not have access to this booking', 'FORBIDDEN');
      return decorateBooking(s, b);
    },

    async syncPaymentStatus(token, id) {
      await wait(140);
      const s = await load();
      sweep(s);
      const user = userFromToken(s, token);
      const b = s.bookings.find((x) => x.id === id);
      if (!b) throw new ClientError('Booking not found', 'NOT_FOUND');
      if (b.customerId !== user.id && b.hostId !== user.id) throw new ClientError('You do not have access to this booking', 'FORBIDDEN');
      return decorateBooking(s, b);
    },

    async cancelBooking(token, id, reason) {
      await wait(300);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const b = s.bookings.find((x) => x.id === id);
        if (!b) throw new ClientError('Booking not found', 'NOT_FOUND');
        if (b.customerId !== user.id && b.hostId !== user.id) throw new ClientError('Not allowed', 'FORBIDDEN');
        if (['cancelled', 'declined', 'expired', 'completed'].includes(b.status)) {
          throw new ClientError('This booking can no longer be cancelled', 'INVALID_STATE');
        }
        const by: 'customer' | 'host' = b.hostId === user.id ? 'host' : 'customer';
        const paid = b.paymentStatus === 'captured';
        const est = estimateRefund(b.property.cancellationPolicy, b.pricing.total, b.checkIn);
        const refundAmount = by === 'host' ? (paid ? b.pricing.total : 0) : paid ? est.refundAmount : 0;
        b.status = 'cancelled';
        b.cancellation = {
          at: new Date().toISOString(),
          by,
          reason,
          refundPercent: by === 'host' ? 100 : est.refundPercent,
          refundAmount,
          refundStatus: refundAmount > 0 ? 'pending' : 'none',
        };
        if (refundAmount > 0) b.paymentStatus = 'refund_pending';
        b.timeline.push({
          at: new Date().toISOString(),
          label: by === 'host' ? 'Cancelled by host' : 'Cancelled by guest',
          actor: by,
          note: reason || undefined,
        });
        if (refundAmount > 0) {
          b.timeline.push({ at: new Date().toISOString(), label: 'Refund initiated', actor: 'system', note: 'Waiting for the payment gateway to confirm the refund.' });
        }
        const other = by === 'host' ? b.customerId : b.hostId;
        notify(s, other, 'booking', by === 'host' ? 'Host cancelled your booking' : 'Booking cancelled', `${b.property.title} · ${b.code}`, { bookingId: b.id });
        persist();
        return decorateBooking(s, b);
      });
    },

    async respondToBooking(token, id, action, message) {
      await wait(300);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const b = s.bookings.find((x) => x.id === id);
        if (!b) throw new ClientError('Booking not found', 'NOT_FOUND');
        if (b.hostId !== user.id) throw new ClientError('Only the host can respond', 'FORBIDDEN');
        if (b.status !== 'payment_verified') {
          throw new ClientError(
            b.paymentStatus !== 'captured'
              ? 'Payment has not been verified yet, so this booking cannot be confirmed.'
              : 'This booking is not awaiting your response.',
            'INVALID_STATE',
          );
        }
        const now = new Date().toISOString();
        if (action === 'accept') {
          b.status = 'confirmed';
          b.checkInCode = `${Math.floor(1000 + Math.random() * 9000)}`;
          b.timeline.push({ at: now, label: 'Host accepted — booking confirmed', actor: 'host', note: message });
          notify(s, b.customerId, 'booking', 'Booking confirmed', `${user.name} accepted your stay at ${b.property.title}. Check-in code ${b.checkInCode}.`, { bookingId: b.id });
        } else {
          b.status = 'declined';
          b.cancellation = { at: now, by: 'host', reason: message, refundPercent: 100, refundAmount: b.pricing.total, refundStatus: 'pending' };
          b.paymentStatus = 'refund_pending';
          b.timeline.push({ at: now, label: 'Host declined', actor: 'host', note: message });
          b.timeline.push({ at: now, label: 'Full refund initiated', actor: 'system' });
          notify(s, b.customerId, 'booking', 'Host declined your request', `${b.property.title} — a full refund has been initiated.`, { bookingId: b.id });
        }
        persist();
        return decorateBooking(s, b);
      });
    },

    async createPaymentOrder(token, bookingId) {
      await wait(260);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const b = s.bookings.find((x) => x.id === bookingId);
        if (!b) throw new ClientError('Booking not found', 'NOT_FOUND');
        if (b.customerId !== user.id) throw new ClientError('Not allowed', 'FORBIDDEN');
        if (b.status !== 'hold') throw new ClientError('This booking is not awaiting payment', 'INVALID_STATE');
        b.razorpayOrderId = b.razorpayOrderId ?? `order_sandbox_${b.id.slice(-8)}`;
        b.paymentStatus = 'created';
        b.holdExpiresAt = new Date(Date.now() + HOLD_MS).toISOString();
        b.timeline.push({ at: new Date().toISOString(), label: 'Payment order created', actor: 'gateway', note: 'Sandbox order — no real payment is processed.' });
        persist();
        return {
          orderId: b.razorpayOrderId,
          amount: b.pricing.total,
          currency: 'INR',
          keyId: 'sandbox',
          bookingId: b.id,
          isSimulated: true,
        } as PaymentOrder;
      });
    },

    async verifyPayment(token, bookingId, payload) {
      await wait(380);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const b = s.bookings.find((x) => x.id === bookingId);
        if (!b) throw new ClientError('Booking not found', 'NOT_FOUND');
        if (b.customerId !== user.id) throw new ClientError('Not allowed', 'FORBIDDEN');
        if (!('simulate' in payload)) {
          throw new ClientError('Sandbox mode cannot verify a real gateway signature. Connect the API to process live payments.', 'SANDBOX');
        }
        if (b.paymentStatus === 'captured') return decorateBooking(s, b);
        if (b.status !== 'hold') throw new ClientError('This booking is not awaiting payment', 'INVALID_STATE');
        b.razorpayPaymentId = `pay_sandbox_${b.id.slice(-8)}`;
        b.paymentStatus = 'captured';
        const property = s.properties.find((p) => p.id === b.propertyId);
        b.timeline.push({
          at: new Date().toISOString(),
          label: 'Payment captured — verified (simulated)',
          actor: 'gateway',
          note: 'Sandbox simulation of the payment.captured webhook. No real money moved.',
        });
        if (property?.instantBook) {
          b.status = 'confirmed';
          b.checkInCode = `${Math.floor(1000 + Math.random() * 9000)}`;
          b.timeline.push({ at: new Date().toISOString(), label: 'Instant Book — booking confirmed', actor: 'system' });
          notify(s, b.customerId, 'booking', 'Booking confirmed', `${b.property.title} is confirmed. Check-in code ${b.checkInCode}.`, { bookingId: b.id });
        } else {
          b.status = 'payment_verified';
          b.timeline.push({ at: new Date().toISOString(), label: 'Awaiting host response', actor: 'system' });
          notify(s, b.customerId, 'payment', 'Payment verified', `Your payment for ${b.property.title} is verified. Waiting for the host to accept.`, { bookingId: b.id });
        }
        notify(s, b.hostId, 'payment', 'Payment verified for a booking', `${b.customer.name} · ${b.property.title}`, { bookingId: b.id });
        persist();
        return decorateBooking(s, b);
      });
    },

    /* ------------------------------ reviews ----------------------------- */
    async createReview(token, bookingId, rating, comment) {
      await wait(300);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const b = s.bookings.find((x) => x.id === bookingId);
        if (!b) throw new ClientError('Booking not found', 'NOT_FOUND');
        if (b.customerId !== user.id) throw new ClientError('Only the guest can review this stay', 'FORBIDDEN');
        if (b.status !== 'completed') throw new ClientError('You can review only after your stay', 'INVALID_STATE');
        if (s.reviews.some((r) => r.bookingId === bookingId)) throw new ClientError('You have already reviewed this stay', 'DUPLICATE');
        const review: Review = {
          id: uid('rev'),
          bookingId,
          propertyId: b.propertyId,
          author: summary(user),
          rating,
          comment: comment.trim(),
          createdAt: new Date().toISOString(),
          stayMonth: b.checkIn.slice(0, 7),
        };
        s.reviews.unshift(review);
        const property = s.properties.find((p) => p.id === b.propertyId);
        if (property) {
          const all = s.reviews.filter((r) => r.propertyId === property.id);
          property.reviewCount += 1;
          property.rating = Number(((property.rating * (property.reviewCount - 1) + rating) / property.reviewCount).toFixed(2));
          void all;
        }
        notify(s, b.hostId, 'review', `${user.name} left a ${rating}★ review`, comment.slice(0, 90), { bookingId: b.id });
        persist();
        return review;
      });
    },

    async replyToReview(token, reviewId, text) {
      await wait(240);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const review = s.reviews.find((r) => r.id === reviewId);
        if (!review) throw new ClientError('Review not found', 'NOT_FOUND');
        const property = s.properties.find((p) => p.id === review.propertyId);
        if (property?.hostId !== user.id) throw new ClientError('Only the host can reply', 'FORBIDDEN');
        review.hostReply = { text: text.trim(), at: new Date().toISOString() };
        persist();
        return review;
      });
    },

    /* ------------------------------ coupons ----------------------------- */
    async listCoupons() {
      await wait(120);
      const s = await load();
      return s.coupons.filter((c) => c.active);
    },

    async listHostCoupons(token) {
      await wait(120);
      const s = await load();
      const user = userFromToken(s, token);
      return s.coupons.filter((c) => c.hostId === user.id);
    },

    async createHostCoupon(token, input: CouponInput) {
      await wait(240);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const code = input.code.toUpperCase();
        if (s.coupons.some((c) => c.code === code)) throw new ClientError('That coupon code already exists', 'COUPON_EXISTS');
        const coupon: Coupon = {
          ...input,
          id: uid('coupon'),
          hostId: user.id,
          code,
          active: true,
          usedCount: 0,
        };
        s.coupons.unshift(coupon);
        persist();
        return coupon;
      });
    },

    async setHostCouponActive(token, id, active) {
      await wait(180);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const coupon = s.coupons.find((c) => c.id === id && c.hostId === user.id);
        if (!coupon) throw new ClientError('Coupon not found', 'NOT_FOUND');
        coupon.active = active;
        persist();
        return coupon;
      });
    },

    async listAdminProperties() {
      throw new ClientError('Admin tools are unavailable in sandbox mode', 'SANDBOX');
    },
    async setAdminPropertyPublished() {
      throw new ClientError('Admin tools are unavailable in sandbox mode', 'SANDBOX');
    },
    async listPendingKyc() {
      throw new ClientError('Admin tools are unavailable in sandbox mode', 'SANDBOX');
    },
    async decideKyc() {
      throw new ClientError('Admin tools are unavailable in sandbox mode', 'SANDBOX');
    },

    /* ------------------------------ messages ---------------------------- */
    async listThreads(token) {
      await wait(160);
      const s = await load();
      const user = userFromToken(s, token);
      return s.threads
        .filter((t) => t.participants.some((p) => p.id === user.id))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .map((t) => {
          const msgs = s.messages.filter((m) => m.threadId === t.id);
          const last = msgs[msgs.length - 1];
          const unreadCount = msgs.filter((m) => !m.read && m.senderId !== user.id).length;
          return { ...t, lastMessage: last, unreadCount };
        });
    },

    async listMessages(token, threadId) {
      await wait(140);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const thread = s.threads.find((t) => t.id === threadId);
        if (!thread || !thread.participants.some((p) => p.id === user.id)) throw new ClientError('Conversation not found', 'NOT_FOUND');
        const msgs = s.messages.filter((m) => m.threadId === threadId);
        msgs.forEach((m) => {
          if (m.senderId !== user.id) m.read = true;
        });
        persist();
        return msgs;
      });
    },

    async sendMessage(token, threadId, text) {
      await wait(140);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const thread = s.threads.find((t) => t.id === threadId);
        if (!thread) throw new ClientError('Conversation not found', 'NOT_FOUND');
        const msg: Message = { id: uid('msg'), threadId, senderId: user.id, text: text.trim(), createdAt: new Date().toISOString(), read: false };
        s.messages.push(msg);
        thread.updatedAt = msg.createdAt;
        const other = thread.participants.find((p) => p.id !== user.id);
        if (other) notify(s, other.id, 'message', `${user.name} sent a message`, msg.text.slice(0, 90), { threadId });
        persist();
        return msg;
      });
    },

    async startThread(token, payload) {
      await wait(240);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const property = s.properties.find((p) => p.id === payload.propertyId);
        const host = s.users.find((u) => u.id === payload.hostId);
        if (!property || !host) throw new ClientError('Property not found', 'NOT_FOUND');
        let thread = s.threads.find(
          (t) => t.propertyId === payload.propertyId && t.participants.some((p) => p.id === user.id) && t.participants.some((p) => p.id === host.id),
        );
        if (!thread) {
          thread = {
            id: uid('th'),
            propertyId: property.id,
            propertyTitle: property.title,
            propertyImage: property.images[0],
            participants: [summary(user), summary(host)],
            unreadCount: 0,
            updatedAt: new Date().toISOString(),
          };
          s.threads.unshift(thread);
        }
        const msg: Message = { id: uid('msg'), threadId: thread.id, senderId: user.id, text: payload.text.trim(), createdAt: new Date().toISOString(), read: false };
        s.messages.push(msg);
        thread.updatedAt = msg.createdAt;
        notify(s, host.id, 'message', `${user.name} asked about ${property.title}`, msg.text.slice(0, 90), { threadId: thread.id });
        persist();
        return thread;
      });
    },

    /* --------------------------- notifications -------------------------- */
    async listNotifications(token) {
      await wait(140);
      const s = await load();
      const user = userFromToken(s, token);
      return s.notifications.filter((n) => n.userId === user.id).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },

    async markNotificationRead(token, id) {
      const s = await load();
      const user = userFromToken(s, token);
      const n = s.notifications.find((x) => x.id === id && x.userId === user.id);
      if (n) {
        n.read = true;
        persist();
      }
    },

    async markAllNotificationsRead(token) {
      const s = await load();
      const user = userFromToken(s, token);
      s.notifications.forEach((n) => {
        if (n.userId === user.id) n.read = true;
      });
      persist();
    },

    /* ------------------------------ support ----------------------------- */
    async listFaqs() {
      await wait(120);
      const s = await load();
      return s.faqs;
    },

    async listTickets(token) {
      await wait(160);
      const s = await load();
      const user = userFromToken(s, token);
      return s.tickets.filter((t) => t.userId === user.id).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    },

    async getTicket(token, id) {
      await wait(140);
      const s = await load();
      const user = userFromToken(s, token);
      const t = s.tickets.find((x) => x.id === id && x.userId === user.id);
      if (!t) throw new ClientError('Ticket not found', 'NOT_FOUND');
      return t;
    },

    async createTicket(token, payload) {
      await wait(300);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const now = new Date().toISOString();
        const ticket: SupportTicket = {
          id: uid('tk'),
          userId: user.id,
          subject: payload.subject.trim(),
          category: payload.category,
          bookingId: payload.bookingId,
          status: 'open',
          messages: [{ id: uid('tm'), sender: 'user', text: payload.message.trim(), createdAt: now }],
          createdAt: now,
          updatedAt: now,
        };
        s.tickets.unshift(ticket);
        notify(s, user.id, 'support', 'Support ticket created', `We have received "${ticket.subject}".`, { ticketId: ticket.id });
        persist();
        setTimeout(() => {
          void withLock(async () => {
            const st = await load();
            const t = st.tickets.find((x) => x.id === ticket.id);
            if (!t) return;
            const at = new Date().toISOString();
            t.messages.push({
              id: uid('tm'),
              sender: 'support',
              text: 'Thanks for reaching out. A StayFinder support specialist has picked this up and will reply here. (Sandbox auto-reply — connect the API and admin dashboard for real support workflows.)',
              createdAt: at,
            });
            t.status = 'in_progress';
            t.updatedAt = at;
            notify(st, t.userId, 'support', 'Support replied', t.subject, { ticketId: t.id });
            persist();
          });
        }, 6000);
        return ticket;
      });
    },

    async replyTicket(token, id, text) {
      await wait(200);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const t = s.tickets.find((x) => x.id === id && x.userId === user.id);
        if (!t) throw new ClientError('Ticket not found', 'NOT_FOUND');
        const at = new Date().toISOString();
        t.messages.push({ id: uid('tm'), sender: 'user', text: text.trim(), createdAt: at });
        t.updatedAt = at;
        if (t.status === 'resolved') t.status = 'open';
        persist();
        return t;
      });
    },

    /* -------------------------------- host ------------------------------ */
    async getHostDashboard(token) {
      await wait(220);
      const s = await load();
      sweep(s);
      const user = userFromToken(s, token);
      const props = s.properties.filter((p) => p.hostId === user.id);
      const bookings = s.bookings.filter((b) => b.hostId === user.id);
      const today = todayISO();
      const month = today.slice(0, 7);
      const rooms = s.rooms.filter((r) => props.some((p) => p.id === r.propertyId) && r.isActive);
      let bookedNights = 0;
      for (const room of rooms) {
        for (let i = 0; i < 30; i++) bookedNights += unitsBooked(s, room.id, addDays(today, i));
      }
      const capacity = rooms.reduce((sum, r) => sum + r.totalUnits * 30, 0);
      const monthEarnings = bookings
        .filter((b) => b.paymentStatus === 'captured' && ['confirmed', 'completed'].includes(b.status) && b.checkIn.slice(0, 7) === month)
        .reduce((sum, b) => sum + b.pricing.hostPayout, 0);
      const earningsTrend: EarningsMonth[] = monthsBetween(6).map((ym) => {
        const inMonth = bookings.filter((b) => b.paymentStatus === 'captured' && ['confirmed', 'completed'].includes(b.status) && b.checkIn.slice(0, 7) === ym);
        return {
          month: ym,
          label: ym,
          gross: inMonth.reduce((sum, b) => sum + b.pricing.roomSubtotal + b.pricing.cleaningFee, 0),
          commission: inMonth.reduce((sum, b) => sum + b.pricing.hostCommission, 0),
          net: inMonth.reduce((sum, b) => sum + b.pricing.hostPayout, 0),
          bookings: inMonth.length,
        };
      });
      const ratings = props.filter((p) => p.reviewCount > 0);
      return {
        propertiesCount: props.length,
        publishedCount: props.filter((p) => p.isPublished).length,
        pendingRequests: bookings.filter((b) => b.status === 'payment_verified').length,
        upcomingCheckIns: bookings.filter((b) => b.status === 'confirmed' && b.checkIn >= today && b.checkIn <= addDays(today, 7)).length,
        monthEarnings,
        occupancyRate: capacity ? Math.min(100, Math.round((bookedNights / capacity) * 100)) : 0,
        averageRating: ratings.length ? Number((ratings.reduce((sum, p) => sum + p.rating, 0) / ratings.length).toFixed(2)) : 0,
        kycStatus: user.hostProfile?.kycStatus ?? 'not_started',
        recentBookings: bookings
          .slice()
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 4)
          .map((b) => decorateBooking(s, b)),
        earningsTrend,
      } as HostDashboard;
    },

    async listHostProperties(token) {
      await wait(180);
      const s = await load();
      const user = userFromToken(s, token);
      return s.properties.filter((p) => p.hostId === user.id).map((p) => hydrateProperty(s, p, user));
    },

    async saveProperty(token, input: PropertyInput, id) {
      await wait(320);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        if (input.title.trim().length < 6) throw new ClientError('Give your property a longer title', 'VALIDATION');
        if (!input.city.trim()) throw new ClientError('City is required', 'VALIDATION');
        let property = id ? s.properties.find((p) => p.id === id) : undefined;
        if (property && property.hostId !== user.id) throw new ClientError('Not allowed', 'FORBIDDEN');
        if (property) {
          Object.assign(property, input);
        } else {
          property = {
            id: uid('p'),
            hostId: user.id,
            slug: input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            rating: 0,
            reviewCount: 0,
            isPublished: false,
            approvalStatus: 'approved',
            featured: false,
            createdAt: new Date().toISOString(),
            basePrice: 0,
            country: 'India',
            ...input,
          } as Property;
          s.properties.unshift(property);
        }
        persist();
        return hydrateProperty(s, property, user);
      });
    },

    async setPropertyPublished(token, id, published) {
      await wait(240);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const property = s.properties.find((p) => p.id === id);
        if (!property || property.hostId !== user.id) throw new ClientError('Not allowed', 'FORBIDDEN');
        if (published) {
          if (user.hostProfile?.kycStatus !== 'verified') {
            throw new ClientError('Verify your identity before publishing a listing.', 'KYC_REQUIRED');
          }
          const rooms = s.rooms.filter((r) => r.propertyId === id && r.isActive);
          if (!rooms.length) throw new ClientError('Add at least one room before publishing.', 'NO_ROOMS');
          if (!property.images.length) throw new ClientError('Add at least one photo.', 'NO_IMAGES');
        }
        property.isPublished = published;
        persist();
        return hydrateProperty(s, property, user);
      });
    },

    async deleteProperty(token, id) {
      await wait(240);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const property = s.properties.find((p) => p.id === id);
        if (!property || property.hostId !== user.id) throw new ClientError('Not allowed', 'FORBIDDEN');
        const hasLive = s.bookings.some((b) => b.propertyId === id && ['hold', 'payment_verified', 'confirmed'].includes(b.status));
        if (hasLive) throw new ClientError('This property has live bookings. Unpublish it instead.', 'HAS_BOOKINGS');
        s.properties = s.properties.filter((p) => p.id !== id);
        s.rooms = s.rooms.filter((r) => r.propertyId !== id);
        persist();
      });
    },

    async saveRoom(token, propertyId, input: RoomInput, roomId) {
      await wait(300);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const property = s.properties.find((p) => p.id === propertyId);
        if (!property || property.hostId !== user.id) throw new ClientError('Not allowed', 'FORBIDDEN');
        if (!input.name.trim()) throw new ClientError('Room name is required', 'VALIDATION');
        if (input.basePrice < 10000) throw new ClientError('Price must be at least ₹100 per night', 'VALIDATION');
        let room = roomId ? s.rooms.find((r) => r.id === roomId) : undefined;
        if (room) {
          Object.assign(room, input);
        } else {
          room = { id: uid('r'), propertyId, ...input };
          s.rooms.push(room);
        }
        persist();
        return room;
      });
    },

    async deleteRoom(token, roomId) {
      await wait(240);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const room = s.rooms.find((r) => r.id === roomId);
        if (!room) throw new ClientError('Room not found', 'NOT_FOUND');
        const property = s.properties.find((p) => p.id === room.propertyId);
        if (!property || property.hostId !== user.id) throw new ClientError('Not allowed', 'FORBIDDEN');
        const hasLive = s.bookings.some((b) => b.roomId === roomId && ['hold', 'payment_verified', 'confirmed'].includes(b.status));
        if (hasLive) throw new ClientError('This room has live bookings. Deactivate it instead.', 'HAS_BOOKINGS');
        s.rooms = s.rooms.filter((r) => r.id !== roomId);
        persist();
      });
    },

    async setRoomAvailability(token, roomId, dates, patch) {
      await wait(220);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const room = s.rooms.find((r) => r.id === roomId);
        if (!room) throw new ClientError('Room not found', 'NOT_FOUND');
        const property = s.properties.find((p) => p.id === room.propertyId);
        if (!property || property.hostId !== user.id) throw new ClientError('Not allowed', 'FORBIDDEN');
        const blocked = (s.blocked[roomId] ??= []);
        const prices = (s.prices[roomId] ??= {});
        for (const d of dates) {
          if (patch.blocked === true && !blocked.includes(d)) blocked.push(d);
          if (patch.blocked === false) {
            const idx = blocked.indexOf(d);
            if (idx >= 0) blocked.splice(idx, 1);
          }
          if (patch.price != null) prices[d] = patch.price;
        }
        persist();
        return dates.map((d) => dayInfo(s, room, d));
      });
    },

    async getEarnings(token) {
      await wait(220);
      const s = await load();
      const user = userFromToken(s, token);
      const bookings = s.bookings.filter((b) => b.hostId === user.id && b.paymentStatus === 'captured' && ['confirmed', 'completed'].includes(b.status));
      const months = monthsBetween(6).map((ym) => {
        const inMonth = bookings.filter((b) => b.checkIn.slice(0, 7) === ym);
        return {
          month: ym,
          label: ym,
          gross: inMonth.reduce((sum, b) => sum + b.pricing.roomSubtotal + b.pricing.cleaningFee, 0),
          commission: inMonth.reduce((sum, b) => sum + b.pricing.hostCommission, 0),
          net: inMonth.reduce((sum, b) => sum + b.pricing.hostPayout, 0),
          bookings: inMonth.length,
        };
      });
      const latestPayout = s.payouts.filter((p) => p.hostId === user.id).sort((a, b) => (a.periodTo < b.periodTo ? 1 : -1))[0];
      const pending = bookings
        .filter((b) => !latestPayout || b.checkOut > latestPayout.periodTo)
        .reduce((sum, b) => sum + b.pricing.hostPayout, 0);
      const props = s.properties.filter((p) => p.hostId === user.id && p.reviewCount > 0);
      return {
        months,
        grossTotal: months.reduce((sum, m) => sum + m.gross, 0),
        commissionTotal: months.reduce((sum, m) => sum + m.commission, 0),
        netTotal: months.reduce((sum, m) => sum + m.net, 0),
        pendingPayout: pending,
        nextPayoutDate: addDays(todayISO(), 7),
        completedBookings: bookings.filter((b) => b.status === 'completed').length,
        averageRating: props.length ? Number((props.reduce((sum, p) => sum + p.rating, 0) / props.length).toFixed(2)) : 0,
      } as EarningsSummary;
    },

    async listPayouts(token) {
      await wait(160);
      const s = await load();
      const user = userFromToken(s, token);
      return s.payouts.filter((p) => p.hostId === user.id).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    },

    async savePayoutMethod(token, method: PayoutMethod) {
      await wait(280);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        if (!user.hostProfile) throw new ClientError('Host profile not found', 'FORBIDDEN');
        user.hostProfile.payoutMethod = {
          ...method,
          accountLast4: method.type === 'bank' ? method.accountLast4 : undefined,
          verified: false,
        };
        user.hostProfile.payoutVerified = false;
        persist();
        return user;
      });
    },

    async getKyc(token) {
      await wait(140);
      const s = await load();
      const user = userFromToken(s, token);
      return s.kyc.find((k) => k.userId === user.id) ?? null;
    },

    async submitKyc(token, payload) {
      await wait(420);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        if (!user.hostProfile) throw new ClientError('Create a host profile first', 'FORBIDDEN');
        if (user.hostProfile.kycStatus === 'verified') throw new ClientError('Your identity is already verified', 'INVALID_STATE');
        const existing = s.kyc.find((k) => k.userId === user.id);
        const submission: KycSubmission = {
          id: existing?.id ?? uid('kyc'),
          userId: user.id,
          legalName: payload.legalName.trim(),
          documentType: payload.documentType,
          documentNumberMasked: maskDocument(payload.documentNumber),
          documentFrontUri: payload.documentFrontUri,
          documentBackUri: payload.documentBackUri,
          selfieUri: payload.selfieUri,
          status: 'pending',
          submittedAt: new Date().toISOString(),
          simulated: true,
        };
        if (existing) Object.assign(existing, submission);
        else s.kyc.unshift(submission);
        user.hostProfile.kycStatus = 'pending';
        user.hostProfile.kycSubmittedAt = submission.submittedAt;
        user.hostProfile.kycRejectionReason = undefined;
        notify(s, user.id, 'kyc', 'Identity verification submitted', 'Our team reviews KYC documents within 24 hours.');
        persist();
        return submission;
      });
    },

    /* -------------------------- sandbox helpers ------------------------- */
    async simulateEvent(token, bookingId, event) {
      await wait(300);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const b = s.bookings.find((x) => x.id === bookingId);
        if (!b) throw new ClientError('Booking not found', 'NOT_FOUND');
        if (b.customerId !== user.id && b.hostId !== user.id) throw new ClientError('Not allowed', 'FORBIDDEN');
        const now = new Date().toISOString();
        if (event === 'payment.captured') {
          if (b.paymentStatus === 'captured') throw new ClientError('Payment already captured', 'INVALID_STATE');
          b.paymentStatus = 'captured';
          b.razorpayPaymentId = b.razorpayPaymentId ?? `pay_sandbox_${b.id.slice(-8)}`;
          const property = s.properties.find((p) => p.id === b.propertyId);
          b.timeline.push({ at: now, label: 'Webhook payment.captured — verified (simulated)', actor: 'gateway' });
          if (b.status === 'hold') {
            if (property?.instantBook) {
              b.status = 'confirmed';
              b.checkInCode = `${Math.floor(1000 + Math.random() * 9000)}`;
              b.timeline.push({ at: now, label: 'Instant Book — booking confirmed', actor: 'system' });
            } else {
              b.status = 'payment_verified';
              b.timeline.push({ at: now, label: 'Awaiting host response', actor: 'system' });
            }
          }
        } else if (event === 'payment.failed') {
          if (b.status !== 'hold') throw new ClientError('No payment is pending for this booking', 'INVALID_STATE');
          b.paymentStatus = 'failed';
          b.status = 'expired';
          b.timeline.push({ at: now, label: 'Payment failed', actor: 'gateway', note: 'The hold was released.' });
        } else if (event === 'refund.processed') {
          if (!b.cancellation || b.cancellation.refundStatus !== 'pending') {
            throw new ClientError('No refund is pending for this booking', 'INVALID_STATE');
          }
          b.cancellation.refundStatus = 'processed';
          b.cancellation.refundId = `rfnd_sandbox_${b.id.slice(-6)}`;
          b.paymentStatus = b.cancellation.refundAmount >= b.pricing.total ? 'refunded' : 'partially_refunded';
          b.timeline.push({
            at: now,
            label: 'Webhook refund.processed (simulated)',
            actor: 'gateway',
            note: `₹${Math.round(b.cancellation.refundAmount / 100).toLocaleString('en-IN')} refunded to the original payment method.`,
          });
          notify(s, b.customerId, 'payment', 'Refund processed', `Your refund for ${b.property.title} has been processed.`, { bookingId: b.id });
        }
        persist();
        return decorateBooking(s, b);
      });
    },

    async simulateKycApproval(token) {
      await wait(300);
      return withLock(async () => {
        const s = await load();
        const user = userFromToken(s, token);
        const submission = s.kyc.find((k) => k.userId === user.id);
        if (!submission || submission.status !== 'pending') throw new ClientError('No pending KYC submission', 'INVALID_STATE');
        submission.status = 'verified';
        submission.reviewedAt = new Date().toISOString();
        if (user.hostProfile) {
          user.hostProfile.kycStatus = 'verified';
          user.hostProfile.kycReviewedAt = submission.reviewedAt;
        }
        notify(s, user.id, 'kyc', 'Identity verified (simulated)', 'Sandbox simulation of an admin KYC approval.');
        persist();
        return submission;
      });
    },

    async resetSandbox() {
      await withLock(async () => {
        state = freshState();
        await storage.set(STORE_KEY, state);
      });
    },
  };

  return client;
}

export { parseISODate };