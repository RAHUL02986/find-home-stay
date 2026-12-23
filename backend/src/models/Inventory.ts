import { Schema, model } from 'mongoose';

/**
 * One document per (room, night). The unique index { roomId, date } plus the
 * conditional `$inc` used by the inventory service makes reservations atomic
 * without requiring multi-document transactions (works on Atlas M0/M2/M5).
 */
const inventoryDaySchema = new Schema(
  {
    roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD (check-in night, local)
    totalUnits: { type: Number, required: true, min: 1 },
    unitsBooked: { type: Number, default: 0, min: 0 },
    blocked: { type: Boolean, default: false },
    price: { type: Number, required: true },
    holdBookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
  },
  { timestamps: true },
);

inventoryDaySchema.index({ roomId: 1, date: 1 }, { unique: true });

export const InventoryDay = model('InventoryDay', inventoryDaySchema);

const bookingTimelineSchema = new Schema(
  { at: Date, label: String, actor: String, note: String },
  { _id: false },
);

const cancellationSchema = new Schema(
  {
    at: Date,
    by: { type: String, enum: ['customer', 'host', 'admin', 'system'] },
    reason: String,
    refundPercent: Number,
    refundAmount: Number,
    refundStatus: { type: String, enum: ['none', 'pending', 'processed', 'failed'], default: 'none' },
    refundId: String,
  },
  { _id: false },
);

const bookingSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    hostId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    checkIn: { type: String, required: true },
    checkOut: { type: String, required: true },
    nights: { type: Number, required: true, min: 1 },
    guests: { type: Number, required: true, min: 1 },
    units: { type: Number, required: true, min: 1 },
    nightlyRate: { type: Number, required: true },
    pricing: Schema.Types.Mixed,
    status: {
      type: String,
      enum: ['hold', 'payment_verified', 'confirmed', 'completed', 'cancelled', 'declined', 'expired'],
      default: 'hold',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'created', 'captured', 'failed', 'refund_pending', 'refunded', 'partially_refunded'],
      default: 'unpaid',
      index: true,
    },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: String,
    authorizeNetOrderId: { type: String, index: true },
    authorizeNetTransactionId: String,
    holdExpiresAt: Date,
    checkInCode: String,
    cancellation: cancellationSchema,
    timeline: [bookingTimelineSchema],
    couponCode: String,
  },
  { timestamps: true },
);

bookingSchema.index({ customerId: 1, createdAt: -1 });
bookingSchema.index({ hostId: 1, createdAt: -1 });
bookingSchema.index({ status: 1, checkOut: 1 });

export const Booking = model('Booking', bookingSchema);

const paymentSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    hostId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    provider: { type: String, enum: ['razorpay', 'authorize_net'], default: 'authorize_net' },
    orderId: { type: String, required: true, index: true },
    paymentId: { type: String, index: true },
    signature: String,
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    method: String,
    status: {
      type: String,
      enum: ['created', 'captured', 'failed', 'refunded', 'partially_refunded'],
      default: 'created',
      index: true,
    },
    commissionAmount: { type: Number, default: 0 },
    hostPayout: { type: Number, default: 0 },
    refunds: [
      {
        refundId: String,
        amount: Number,
        speed: String,
        status: String,
        createdAt: Date,
      },
    ],
    verifiedBy: { type: String, enum: ['webhook', 'signature', 'manual'], default: 'signature' },
  },
  { timestamps: true },
);

export const Payment = model('Payment', paymentSchema);

const webhookEventSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true },
    type: String,
    payload: Schema.Types.Mixed,
    handledAt: Date,
    result: String,
  },
  { timestamps: true },
);

export const WebhookEvent = model('WebhookEvent', webhookEventSchema);