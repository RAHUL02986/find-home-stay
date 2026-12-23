import { Schema, model } from 'mongoose';

const couponSchema = new Schema(
  {
    hostId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    type: { type: String, enum: ['percent', 'flat'], required: true },
    value: { type: Number, required: true },
    maxDiscount: Number,
    minOrder: Number,
    minNights: Number,
    firstBookingOnly: { type: Boolean, default: false },
    expiresAt: { type: Date, required: true },
    applicableCities: { type: [String], default: [] },
    active: { type: Boolean, default: true },
    usedCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Coupon = model('Coupon', couponSchema);

const couponRedemptionSchema = new Schema(
  {
    code: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    discount: Number,
  },
  { timestamps: true },
);

couponRedemptionSchema.index({ code: 1, userId: 1 });

export const CouponRedemption = model('CouponRedemption', couponRedemptionSchema);

const reviewSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    roomId: Schema.Types.ObjectId,
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '' },
    hostReply: { text: String, at: Date },
  },
  { timestamps: true },
);

export const Review = model('Review', reviewSchema);

const notificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, default: '' },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking' },
    threadId: { type: Schema.Types.ObjectId, ref: 'Thread' },
    ticketId: { type: Schema.Types.ObjectId, ref: 'SupportTicket' },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

export const Notification = model('Notification', notificationSchema);

const threadSchema = new Schema(
  {
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', index: true },
    participantIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    lastMessageAt: Date,
  },
  { timestamps: true },
);

threadSchema.index({ participantIds: 1 });

export const Thread = model('Thread', threadSchema);

const messageSchema = new Schema(
  {
    threadId: { type: Schema.Types.ObjectId, ref: 'Thread', required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const Message = model('Message', messageSchema);

const ticketSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subject: { type: String, required: true },
    category: { type: String, default: 'other' },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking' },
    status: { type: String, enum: ['open', 'in_progress', 'resolved'], default: 'open', index: true },
    messages: [
      {
        sender: { type: String, enum: ['user', 'support'] },
        text: String,
        at: Date,
      },
    ],
  },
  { timestamps: true },
);

export const SupportTicket = model('SupportTicket', ticketSchema);

const kycSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    legalName: { type: String, required: true },
    documentType: { type: String, enum: ['aadhaar', 'passport', 'pan', 'driving_license'], required: true },
    documentNumberMasked: String,
    documentNumberHash: String,
    documentFront: String,
    documentBack: String,
    selfie: String,
    status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
    submittedAt: { type: Date, default: Date.now },
    reviewedAt: Date,
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    rejectionReason: String,
  },
  { timestamps: true },
);

export const KycSubmission = model('KycSubmission', kycSchema);

const payoutSchema = new Schema(
  {
    hostId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true },
    status: { type: String, enum: ['scheduled', 'processing', 'paid', 'failed'], default: 'processing' },
    periodFrom: Date,
    periodTo: Date,
    bookingIds: [{ type: Schema.Types.ObjectId, ref: 'Booking' }],
    reference: String,
    paidAt: Date,
  },
  { timestamps: true },
);

export const Payout = model('Payout', payoutSchema);

const wishlistSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, default: 'Saved' },
    propertyIds: [{ type: Schema.Types.ObjectId, ref: 'Property' }],
  },
  { timestamps: true },
);

wishlistSchema.index({ userId: 1, name: 1 });

export const WishlistCollection = model('WishlistCollection', wishlistSchema);