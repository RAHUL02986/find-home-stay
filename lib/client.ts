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

/**
 * Every screen talks to this interface only. Two implementations exist:
 *  - liveClient    → Node/Express + MongoDB API (EXPO_PUBLIC_API_URL)
 *  - sandboxClient → local demo store, used when no API is configured.
 */
export interface DataClient {
  readonly mode: 'live' | 'sandbox';

  /* auth */
  login(email: string, password: string): Promise<AuthResult>;
  register(payload: RegisterPayload): Promise<AuthResult>;
  me(token: string | null): Promise<User>;
  updateProfile(token: string | null, patch: Partial<User>): Promise<User>;
  becomeHost(token: string | null, payload: { phone?: string; city?: string; bio?: string }): Promise<User>;
  registerPushToken(token: string | null, pushToken: string): Promise<void>;
  requestPasswordReset?(email: string): Promise<{ message: string }>;
  uploadImage(token: string | null, uri: string, kind: 'avatar' | 'property' | 'document'): Promise<string>;

  /* catalogue */
  searchProperties(token: string | null | null, params: SearchParams): Promise<SearchResult>;
  getProperty(token: string | null | null, id: string): Promise<Property>;
  getRoomAvailability(roomId: string, from: string, to: string): Promise<AvailabilityDay[]>;
  getReviews(propertyId: string): Promise<Review[]>;

  /* wishlist */
  getWishlist(token: string | null): Promise<WishlistCollection[]>;
  toggleWishlist(token: string | null, propertyId: string, collectionId?: string): Promise<WishlistCollection[]>;
  createCollection(token: string | null, name: string): Promise<WishlistCollection[]>;
  deleteCollection(token: string | null, collectionId: string): Promise<WishlistCollection[]>;

  /* booking */
  getQuote(
    token: string | null,
    payload: { propertyId: string; roomId: string; checkIn: string; checkOut: string; units: number; guests: number; couponCode?: string },
  ): Promise<Quote>;
  createBooking(
    token: string | null,
    payload: { propertyId: string; roomId: string; checkIn: string; checkOut: string; units: number; guests: number; couponCode?: string },
  ): Promise<Booking>;
  listBookings(token: string | null): Promise<Booking[]>;
  listHostBookings(token: string | null): Promise<Booking[]>;
  getBooking(token: string | null, id: string): Promise<Booking>;
  cancelBooking(token: string | null, id: string, reason: string): Promise<Booking>;
  respondToBooking(token: string | null, id: string, action: 'accept' | 'decline', message?: string): Promise<Booking>;
  createPaymentOrder(token: string | null, bookingId: string): Promise<PaymentOrder>;
  syncPaymentStatus(token: string | null, bookingId: string): Promise<Booking>;
  verifyPayment(
    token: string | null,
    bookingId: string,
    payload: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string } | { simulate: true },
  ): Promise<Booking>;

  /* reviews */
  createReview(token: string | null, bookingId: string, rating: number, comment: string): Promise<Review>;
  replyToReview(token: string | null, reviewId: string, text: string): Promise<Review>;

  /* coupons */
  listCoupons(token: string | null | null): Promise<Coupon[]>;
  listHostCoupons(token: string | null): Promise<Coupon[]>;
  createHostCoupon(token: string | null, input: CouponInput): Promise<Coupon>;
  setHostCouponActive(token: string | null, id: string, active: boolean): Promise<Coupon>;

  /* admin */
  listAdminProperties(token: string | null): Promise<AdminProperty[]>;
  setAdminPropertyPublished(token: string | null, id: string, published: boolean): Promise<{ id: string; isPublished: boolean; approvalStatus: string }>;
  listPendingKyc(token: string | null): Promise<AdminKycSubmission[]>;
  decideKyc(token: string | null, id: string, approve: boolean): Promise<{ id: string; status: string }>;

  /* messages */
  listThreads(token: string | null): Promise<Thread[]>;
  listMessages(token: string | null, threadId: string): Promise<Message[]>;
  sendMessage(token: string | null, threadId: string, text: string): Promise<Message>;
  startThread(token: string | null, payload: { propertyId: string; hostId: string; text: string }): Promise<Thread>;

  /* notifications */
  listNotifications(token: string | null): Promise<AppNotification[]>;
  markNotificationRead(token: string | null, id: string): Promise<void>;
  markAllNotificationsRead(token: string | null): Promise<void>;

  /* support */
  listFaqs(): Promise<Faq[]>;
  listTickets(token: string | null): Promise<SupportTicket[]>;
  getTicket(token: string | null, id: string): Promise<SupportTicket>;
  createTicket(
    token: string | null,
    payload: { subject: string; category: SupportTicket['category']; bookingId?: string; message: string },
  ): Promise<SupportTicket>;
  replyTicket(token: string | null, id: string, text: string): Promise<SupportTicket>;

  /* host */
  getHostDashboard(token: string | null): Promise<HostDashboard>;
  listHostProperties(token: string | null): Promise<Property[]>;
  saveProperty(token: string | null, input: PropertyInput, id?: string): Promise<Property>;
  setPropertyPublished(token: string | null, id: string, published: boolean): Promise<Property>;
  deleteProperty(token: string | null, id: string): Promise<void>;
  saveRoom(token: string | null, propertyId: string, input: RoomInput, roomId?: string): Promise<Room>;
  deleteRoom(token: string | null, roomId: string): Promise<void>;
  setRoomAvailability(
    token: string | null,
    roomId: string,
    dates: string[],
    patch: { blocked?: boolean; price?: number },
  ): Promise<AvailabilityDay[]>;
  getEarnings(token: string | null): Promise<EarningsSummary>;
  listPayouts(token: string | null): Promise<Payout[]>;
  savePayoutMethod(token: string | null, method: PayoutMethod): Promise<User>;
  getKyc(token: string | null): Promise<KycSubmission | null>;
  submitKyc(
    token: string | null,
    payload: {
      legalName: string;
      documentType: KycSubmission['documentType'];
      documentNumber: string;
      documentFrontUri: string;
      documentBackUri?: string;
      selfieUri?: string;
    },
  ): Promise<KycSubmission>;

  /* sandbox-only helpers (absent in live mode) */
  simulateEvent?(
    token: string | null,
    bookingId: string,
    event: 'payment.captured' | 'payment.failed' | 'refund.processed',
  ): Promise<Booking>;
  simulateKycApproval?(token: string | null): Promise<KycSubmission>;
  resetSandbox?(): Promise<void>;
}

export class ClientError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'ClientError';
    this.code = code;
  }
}