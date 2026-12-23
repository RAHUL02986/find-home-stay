/** Domain types shared by the sandbox store and the live API client. */

export type Role = 'customer' | 'host' | 'admin';

export type PropertyType =
  | 'villa'
  | 'homestay'
  | 'cottage'
  | 'apartment'
  | 'houseboat'
  | 'treehouse'
  | 'farmhouse'
  | 'heritage'
  | 'camp'
  | 'chalet';

export type CancellationPolicy = 'flexible' | 'moderate' | 'strict';

export type KycStatus = 'not_started' | 'pending' | 'verified' | 'rejected';

export interface PayoutMethod {
  type: 'bank' | 'upi';
  accountHolder?: string;
  accountLast4?: string;
  ifsc?: string;
  upiId?: string;
  verified: boolean;
}

export interface HostProfile {
  kycStatus: KycStatus;
  kycSubmittedAt?: string;
  kycReviewedAt?: string;
  kycRejectionReason?: string;
  superhost: boolean;
  responseRate: number;
  responseTime: string;
  joinedAt: string;
  payoutMethod?: PayoutMethod;
  payoutVerified: boolean;
}

export interface NotificationPrefs {
  bookingUpdates: boolean;
  messages: boolean;
  offers: boolean;
  push: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  role: Role;
  bio?: string;
  city?: string;
  languages?: string[];
  verified: boolean;
  createdAt: string;
  hostProfile?: HostProfile;
  notificationPrefs: NotificationPrefs;
}

export interface UserSummary {
  id: string;
  name: string;
  avatar?: string;
  city?: string;
  verified: boolean;
  superhost?: boolean;
}

export type BedType = 'king' | 'queen' | 'double' | 'twin' | 'single' | 'bunk' | 'sofa';

export interface Room {
  id: string;
  propertyId: string;
  name: string;
  description: string;
  bedType: BedType;
  bedCount: number;
  maxGuests: number;
  sizeSqFt: number;
  images: string[];
  amenities: string[];
  basePrice: number; // paise per night
  cleaningFee: number; // paise per stay
  totalUnits: number;
  minNights: number;
  isActive: boolean;
}

export interface Property {
  id: string;
  hostId: string;
  title: string;
  slug: string;
  type: PropertyType;
  description: string;
  city: string;
  state: string;
  country: string;
  address: string;
  location: { lat: number; lng: number };
  images: string[];
  amenities: string[];
  rating: number;
  reviewCount: number;
  cancellationPolicy: CancellationPolicy;
  houseRules: string[];
  checkInTime: string;
  checkOutTime: string;
  minNights: number;
  maxNights: number;
  instantBook: boolean;
  featured: boolean;
  isPublished: boolean;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  host?: UserSummary;
  rooms?: Room[];
  basePrice: number; // lowest active room price, paise
  wishlisted?: boolean;
}

export type BookingStatus =
  | 'hold'
  | 'payment_verified'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'declined'
  | 'expired';

export type PaymentStatus =
  | 'unpaid'
  | 'created'
  | 'captured'
  | 'failed'
  | 'refund_pending'
  | 'refunded'
  | 'partially_refunded';

export interface PriceBreakdown {
  nights: number;
  nightlyRate: number;
  units: number;
  roomSubtotal: number;
  cleaningFee: number;
  serviceFee: number;
  taxes: number;
  discount: number;
  couponCode?: string;
  total: number;
  hostCommission: number;
  hostPayout: number;
}

export interface BookingEvent {
  at: string;
  label: string;
  actor: 'customer' | 'host' | 'system' | 'admin' | 'gateway';
  note?: string;
}

export interface CancellationInfo {
  at: string;
  by: 'customer' | 'host' | 'admin' | 'system';
  reason?: string;
  refundPercent: number;
  refundAmount: number;
  refundStatus: 'none' | 'pending' | 'processed' | 'failed';
  refundId?: string;
}

export interface Booking {
  id: string;
  code: string;
  propertyId: string;
  property: Pick<Property, 'id' | 'title' | 'city' | 'state' | 'images' | 'type' | 'cancellationPolicy' | 'checkInTime' | 'checkOutTime' | 'location'>;
  roomId: string;
  room: Pick<Room, 'id' | 'name' | 'bedType' | 'bedCount' | 'maxGuests' | 'images'>;
  customerId: string;
  customer: UserSummary;
  hostId: string;
  host: UserSummary;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  units: number;
  pricing: PriceBreakdown;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  authorizeNetOrderId?: string;
  authorizeNetTransactionId?: string;
  holdExpiresAt?: string;
  checkInCode?: string;
  cancellation?: CancellationInfo;
  timeline: BookingEvent[];
  createdAt: string;
  /** True when the record was produced by the offline sandbox (no real money, no real inventory). */
  isSimulated: boolean;
  reviewed?: boolean;
}

export interface AvailabilityDay {
  date: string;
  available: boolean;
  unitsAvailable: number;
  totalUnits: number;
  price: number;
  blocked: boolean;
}

export interface Quote extends PriceBreakdown {
  available: boolean;
  unitsAvailable: number;
  reason?: string;
  roomId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
}

export interface PaymentOrder {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  bookingId: string;
  checkoutUrl?: string;
  isSimulated: boolean;
}

export interface Review {
  id: string;
  bookingId: string;
  propertyId: string;
  author: UserSummary;
  rating: number;
  comment: string;
  createdAt: string;
  stayMonth: string;
  hostReply?: { text: string; at: string };
}

export interface Coupon {
  id?: string;
  hostId?: string;
  code: string;
  title: string;
  description: string;
  type: 'percent' | 'flat';
  value: number; // percent (0-100) or paise for flat
  maxDiscount?: number;
  minOrder?: number;
  minNights?: number;
  firstBookingOnly?: boolean;
  expiresAt: string;
  applicableCities?: string[];
  active: boolean;
  usedCount?: number;
}

export interface CouponInput {
  code: string;
  title: string;
  description: string;
  type: 'percent' | 'flat';
  value: number;
  maxDiscount?: number;
  minOrder?: number;
  minNights?: number;
  firstBookingOnly?: boolean;
  expiresAt: string;
  applicableCities?: string[];
}

export interface Message {
  id: string;
  threadId: string;
  senderId: string;
  text: string;
  createdAt: string;
  read: boolean;
}

export interface Thread {
  id: string;
  propertyId?: string;
  propertyTitle?: string;
  propertyImage?: string;
  participants: UserSummary[];
  lastMessage?: Message;
  unreadCount: number;
  updatedAt: string;
}

export type NotificationType =
  | 'booking'
  | 'payment'
  | 'message'
  | 'review'
  | 'payout'
  | 'kyc'
  | 'offer'
  | 'support'
  | 'system';

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  bookingId?: string;
  threadId?: string;
  ticketId?: string;
  read: boolean;
  createdAt: string;
}

export interface TicketMessage {
  id: string;
  sender: 'user' | 'support';
  text: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  subject: string;
  category: 'booking' | 'payment' | 'refund' | 'account' | 'listing' | 'other';
  bookingId?: string;
  status: 'open' | 'in_progress' | 'resolved';
  messages: TicketMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface Faq {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export interface KycSubmission {
  id: string;
  userId: string;
  legalName: string;
  documentType: 'aadhaar' | 'passport' | 'pan' | 'driving_license';
  documentNumberMasked: string;
  documentFrontUri: string;
  documentBackUri?: string;
  selfieUri?: string;
  status: KycStatus;
  submittedAt: string;
  reviewedAt?: string;
  rejectionReason?: string;
  simulated?: boolean;
}

export interface AdminProperty {
  id: string;
  title: string;
  city: string;
  state: string;
  images: string[];
  isPublished: boolean;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  roomCount: number;
  host: { id: string; name: string; email: string; kycStatus: KycStatus };
  createdAt: string;
}

export interface AdminKycSubmission {
  id: string;
  userId: string;
  legalName: string;
  documentType: KycSubmission['documentType'];
  documentNumberMasked: string;
  documentFront: string;
  documentBack?: string;
  selfie?: string;
  status: KycStatus;
  submittedAt: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export interface Payout {
  id: string;
  hostId: string;
  amount: number;
  status: 'scheduled' | 'processing' | 'paid' | 'failed';
  periodFrom: string;
  periodTo: string;
  bookingCount: number;
  createdAt: string;
  paidAt?: string;
  reference?: string;
}

export interface EarningsMonth {
  month: string; // YYYY-MM
  label: string;
  gross: number;
  commission: number;
  net: number;
  bookings: number;
}

export interface EarningsSummary {
  months: EarningsMonth[];
  grossTotal: number;
  commissionTotal: number;
  netTotal: number;
  pendingPayout: number;
  nextPayoutDate: string;
  completedBookings: number;
  averageRating: number;
}

export interface HostDashboard {
  propertiesCount: number;
  publishedCount: number;
  pendingRequests: number;
  upcomingCheckIns: number;
  monthEarnings: number;
  occupancyRate: number;
  averageRating: number;
  kycStatus: KycStatus;
  recentBookings: Booking[];
  earningsTrend: EarningsMonth[];
}

export interface SearchParams {
  query?: string;
  city?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  minPrice?: number;
  maxPrice?: number;
  types?: PropertyType[];
  amenities?: string[];
  minRating?: number;
  instantBook?: boolean;
  freeCancellation?: boolean;
  sort?: 'recommended' | 'price_asc' | 'price_desc' | 'rating' | 'newest';
  bounds?: { north: number; south: number; east: number; west: number };
}

export interface WishlistCollection {
  id: string;
  name: string;
  propertyIds: string[];
  createdAt: string;
}

export interface SearchResult {
  properties: Property[];
  total: number;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role: 'customer' | 'host';
}

export interface PropertyInput {
  title: string;
  type: PropertyType;
  description: string;
  city: string;
  state: string;
  address: string;
  location: { lat: number; lng: number };
  images: string[];
  amenities: string[];
  cancellationPolicy: CancellationPolicy;
  houseRules: string[];
  checkInTime: string;
  checkOutTime: string;
  minNights: number;
  maxNights: number;
  instantBook: boolean;
}

export type RoomInput = Omit<Room, 'id' | 'propertyId'>;

export interface AuthResult {
  token: string;
  user: User;
}