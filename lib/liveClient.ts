import { apiRequest, routes } from './api';
import { DataClient } from './client';
import { Platform } from 'react-native';
import {
  AppNotification,
  AuthResult,
  AvailabilityDay,
  Booking,
  Coupon,
  CouponInput,
  AdminProperty,
  AdminKycSubmission,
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
} from '../types';

function qs(params: Record<string, string | number | boolean | undefined | null | string[]>): string {
  const parts: string[] = [];
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    if (Array.isArray(v)) {
      if (v.length) parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v.join(','))}`);
    } else {
      parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    }
  });
  return parts.length ? `?${parts.join('&')}` : '';
}

/** Talks to the Node/Express API. Every method maps 1:1 to a documented route. */
export function createLiveClient(): DataClient {
  return {
    mode: 'live',

    login: (email, password) => apiRequest<AuthResult>(routes.auth.login, { method: 'POST', body: { email, password } }),
    register: (payload: RegisterPayload) => apiRequest<AuthResult>(routes.auth.register, { method: 'POST', body: payload }),
    me: (token) => apiRequest<User>(routes.auth.me, { token }),
    updateProfile: (token, patch) => apiRequest<User>(routes.auth.profile, { method: 'PATCH', token, body: patch }),
    becomeHost: (token, payload) => apiRequest<User>(routes.auth.becomeHost, { method: 'POST', token, body: payload }),
    registerPushToken: (token, pushToken) =>
      apiRequest<void>(routes.auth.pushToken, { method: 'POST', token, body: { token: pushToken } }),
    requestPasswordReset: (email) =>
      apiRequest<{ message: string }>(routes.auth.forgotPassword, { method: 'POST', body: { email } }),
    uploadImage: async (token, uri, kind) => {
      const name = uri.split('/').pop() ?? 'upload.jpg';
      const ext = name.split('.').pop()?.toLowerCase();
      const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      const form = new FormData();
      if (Platform.OS === 'web') {
        const response = await fetch(uri);
        if (!response.ok) throw new Error('Could not read the selected image');
        const blob = await response.blob();
        form.append('file', blob, name);
      } else {
        form.append('file', { uri, name, type } as any);
      }
      form.append('kind', kind);
      const res = await apiRequest<{ url: string }>(routes.uploads, { method: 'POST', token, formData: form });
      return res.url;
    },

    searchProperties: (token, params: SearchParams) =>
      apiRequest<SearchResult>(
        `${routes.properties.search}${qs({
          query: params.query,
          city: params.city,
          checkIn: params.checkIn,
          checkOut: params.checkOut,
          guests: params.guests,
          minPrice: params.minPrice,
          maxPrice: params.maxPrice,
          types: params.types,
          amenities: params.amenities,
          minRating: params.minRating,
          instantBook: params.instantBook,
          freeCancellation: params.freeCancellation,
          sort: params.sort,
          north: params.bounds?.north,
          south: params.bounds?.south,
          east: params.bounds?.east,
          west: params.bounds?.west,
        })}`,
        { token },
      ),
    getProperty: (token, id) => apiRequest<Property>(routes.properties.detail(id), { token }),
    getRoomAvailability: (roomId, from, to) =>
      apiRequest<AvailabilityDay[]>(`${routes.properties.availability(roomId)}${qs({ from, to })}`),
    getReviews: (propertyId) => apiRequest<Review[]>(`${routes.properties.detail(propertyId)}/reviews`),

    getWishlist: (token) => apiRequest<WishlistCollection[]>(routes.wishlist.list, { token }),
    toggleWishlist: (token, propertyId, collectionId) =>
      apiRequest<WishlistCollection[]>(routes.wishlist.toggle(propertyId), { method: 'POST', token, body: { collectionId } }),
    createCollection: (token, name) => apiRequest<WishlistCollection[]>(routes.wishlist.collections, { method: 'POST', token, body: { name } }),
    deleteCollection: (token, collectionId) =>
      apiRequest<WishlistCollection[]>(`${routes.wishlist.collections}/${collectionId}`, { method: 'DELETE', token }),

    getQuote: (token, payload) => apiRequest<Quote>(routes.bookings.quote, { method: 'POST', token, body: payload }),
    createBooking: (token, payload) => apiRequest<Booking>(routes.bookings.create, { method: 'POST', token, body: payload }),
    listBookings: (token) => apiRequest<Booking[]>(routes.bookings.list, { token }),
    listHostBookings: (token) => apiRequest<Booking[]>(routes.host.bookings, { token }),
    getBooking: (token, id) => apiRequest<Booking>(routes.bookings.detail(id), { token }),
    cancelBooking: (token, id, reason) => apiRequest<Booking>(routes.bookings.cancel(id), { method: 'POST', token, body: { reason } }),
    respondToBooking: (token, id, action, message) =>
      apiRequest<Booking>(routes.bookings.respond(id), { method: 'POST', token, body: { action, message } }),
    createPaymentOrder: (token, bookingId) => apiRequest<PaymentOrder>(routes.bookings.paymentOrder(bookingId), { method: 'POST', token }),
    syncPaymentStatus: (token, bookingId) => apiRequest<Booking>(routes.bookings.paymentStatus(bookingId), { token }),
    verifyPayment: (token, bookingId, payload) =>
      apiRequest<Booking>(routes.bookings.verify(bookingId), { method: 'POST', token, body: payload }),

    createReview: (token, bookingId, rating, comment) =>
      apiRequest<Review>(routes.reviews.create(bookingId), { method: 'POST', token, body: { rating, comment } }),
    replyToReview: (token, reviewId, text) => apiRequest<Review>(routes.reviews.reply(reviewId), { method: 'POST', token, body: { text } }),

    listCoupons: (token) => apiRequest<Coupon[]>(routes.coupons.list, { token }),
    listHostCoupons: (token) => apiRequest<Coupon[]>(routes.host.coupons, { token }),
    createHostCoupon: (token, input) =>
      apiRequest<Coupon>(routes.host.coupons, { method: 'POST', token, body: input }),
    setHostCouponActive: (token, id, active) =>
      apiRequest<Coupon>(routes.host.coupon(id), { method: 'PATCH', token, body: { active } }),

    listAdminProperties: (token) => apiRequest<AdminProperty[]>(routes.admin.properties, { token }),
    setAdminPropertyPublished: (token, id, published) =>
      apiRequest<{ id: string; isPublished: boolean; approvalStatus: string }>(routes.admin.property(id), { method: 'PATCH', token, body: { published } }),
    listPendingKyc: (token) => apiRequest<AdminKycSubmission[]>(routes.admin.kyc, { token }),
    decideKyc: (token, id, approve) =>
      apiRequest<{ id: string; status: string }>(routes.admin.kycDecision(id), { method: 'POST', token, body: { approve } }),

    listThreads: (token) => apiRequest<Thread[]>(routes.messages.threads, { token }),
    listMessages: (token, threadId) => apiRequest<Message[]>(routes.messages.messages(threadId), { token }),
    sendMessage: (token, threadId, text) => apiRequest<Message>(routes.messages.send(threadId), { method: 'POST', token, body: { text } }),
    startThread: (token, payload) => apiRequest<Thread>(routes.messages.start, { method: 'POST', token, body: payload }),

    listNotifications: (token) => apiRequest<AppNotification[]>(routes.notifications.list, { token }),
    markNotificationRead: (token, id) => apiRequest<void>(routes.notifications.read(id), { method: 'POST', token }),
    markAllNotificationsRead: (token) => apiRequest<void>(routes.notifications.readAll, { method: 'POST', token }),

    listFaqs: () => apiRequest<Faq[]>(routes.support.faqs),
    listTickets: (token) => apiRequest<SupportTicket[]>(routes.support.tickets, { token }),
    getTicket: (token, id) => apiRequest<SupportTicket>(routes.support.ticket(id), { token }),
    createTicket: (token, payload) => apiRequest<SupportTicket>(routes.support.tickets, { method: 'POST', token, body: payload }),
    replyTicket: (token, id, text) => apiRequest<SupportTicket>(routes.support.reply(id), { method: 'POST', token, body: { text } }),

    getHostDashboard: (token) => apiRequest<HostDashboard>(routes.host.dashboard, { token }),
    listHostProperties: (token) => apiRequest<Property[]>(routes.host.properties, { token }),
    saveProperty: (token, input: PropertyInput, id) =>
      id
        ? apiRequest<Property>(routes.host.property(id), { method: 'PATCH', token, body: input })
        : apiRequest<Property>(routes.host.properties, { method: 'POST', token, body: input }),
    setPropertyPublished: (token, id, published) =>
      apiRequest<Property>(routes.host.publish(id), { method: 'POST', token, body: { published } }),
    deleteProperty: (token, id) => apiRequest<void>(routes.host.property(id), { method: 'DELETE', token }),
    saveRoom: (token, propertyId, input: RoomInput, roomId) =>
      roomId
        ? apiRequest<Room>(routes.host.room(roomId), { method: 'PATCH', token, body: input })
        : apiRequest<Room>(routes.host.rooms(propertyId), { method: 'POST', token, body: input }),
    deleteRoom: (token, roomId) => apiRequest<void>(routes.host.room(roomId), { method: 'DELETE', token }),
    setRoomAvailability: (token, roomId, dates, patch) =>
      apiRequest<AvailabilityDay[]>(routes.host.availability(roomId), { method: 'POST', token, body: { dates, ...patch } }),
    getEarnings: (token) => apiRequest<EarningsSummary>(routes.host.earnings, { token }),
    listPayouts: (token) => apiRequest<Payout[]>(routes.host.payouts, { token }),
    savePayoutMethod: (token, method: PayoutMethod) => apiRequest<User>(routes.host.payoutMethod, { method: 'PUT', token, body: method }),
    getKyc: (token) => apiRequest<KycSubmission | null>(routes.host.kyc, { token }),
    submitKyc: (token, payload) => apiRequest<KycSubmission>(routes.host.kyc, { method: 'POST', token, body: payload }),
  };
}