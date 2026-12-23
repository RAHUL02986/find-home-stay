import { ApiError } from '../middleware/error';
import { Booking, Payment, WebhookEvent } from '../models/Inventory';
import { Property } from '../models/Property';
import { Room } from '../models/Property';
import { env, authorizeNetConfigured, razorpayConfigured } from '../config/env';
import { razorpay, verifyCheckoutSignature, verifyWebhookSignature } from '../lib/razorpay';
import {
  getHostedPaymentPage,
  getSettledTransactions,
  getTransactionDetails,
  getUnsettledTransactions,
  refundTransaction,
  verifyWebhookSignature as verifyAuthorizeNetWebhookSignature,
} from '../lib/authorizenet';
import { notify } from './notification.service';
import { release } from './inventory';
import { eachNight } from '../lib/dates';

export interface PaymentOrderResult {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  bookingId: string;
  checkoutUrl?: string;
  isSimulated: boolean;
}

export async function createOrder(user: any, bookingId: string): Promise<PaymentOrderResult> {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
  if (String(booking.customerId) !== String(user._id)) throw new ApiError(403, 'FORBIDDEN', 'Not allowed');
  if (booking.status !== 'hold') throw new ApiError(409, 'INVALID_STATE', 'This booking is not awaiting payment');
  if (!authorizeNetConfigured) {
    throw new ApiError(503, 'PAYMENTS_NOT_CONFIGURED', 'Authorize.Net credentials are not configured.');
  }

  const orderId = String(booking._id).slice(-20);
  booking.authorizeNetOrderId = orderId;
  booking.paymentStatus = 'created';
  booking.holdExpiresAt = new Date(Date.now() + (Number(process.env.HOLD_MINUTES || 15) * 60_000));
  booking.timeline.push({ at: new Date(), label: 'Authorize.Net checkout created', actor: 'gateway', note: `Order ${orderId}` });
  await booking.save();

  await Payment.findOneAndUpdate(
    { bookingId: booking._id, status: { $in: ['created', 'failed'] } },
    {
      bookingId: booking._id,
      customerId: booking.customerId,
      hostId: booking.hostId,
      provider: 'authorize_net',
      orderId,
      amount: booking.pricing.total,
      currency: 'INR',
      status: 'created',
      commissionAmount: booking.pricing.hostCommission,
      hostPayout: booking.pricing.hostPayout,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  return {
    orderId,
    amount: booking.pricing.total,
    currency: 'INR',
    keyId: env.AUTHORIZENET_API_LOGIN_ID,
    bookingId: String(booking._id),
    checkoutUrl: `${env.PUBLIC_BASE_URL}/api/payments/checkout/${orderId}`,
    isSimulated: false,
  };
}

/**
 * Marks a payment as captured and advances the booking state machine.
 * Only ever called after the gateway result has been verified (webhook HMAC or
 * the checkout handshake signature) — never on the strength of a client claim.
 */
export async function markCaptured(
  bookingId: string,
  input: { paymentId: string; orderId: string; method?: string; verifiedBy: 'webhook' | 'signature' | 'manual' },
) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
  if (booking.paymentStatus === 'captured') return booking.toObject();

  booking.authorizeNetTransactionId = input.paymentId;
  booking.authorizeNetOrderId = booking.authorizeNetOrderId ?? input.orderId;
  booking.paymentStatus = 'captured';
  const property = await Property.findById(booking.propertyId).lean();
  booking.timeline.push({
    at: new Date(),
    label: 'Payment captured — verified',
    actor: 'gateway',
    note: `Payment ${input.paymentId} verified via ${input.verifiedBy}.`,
  });
  if (booking.status === 'hold') {
    if (property?.instantBook) {
      booking.status = 'confirmed';
      booking.checkInCode = String(Math.floor(1000 + Math.random() * 9000));
      booking.timeline.push({ at: new Date(), label: 'Instant Book — booking confirmed', actor: 'system' });
    } else {
      booking.status = 'payment_verified';
      booking.timeline.push({ at: new Date(), label: 'Awaiting host response', actor: 'system' });
    }
  }
  await booking.save();

  await Payment.findOneAndUpdate(
    { orderId: input.orderId },
    {
      $set: {
        paymentId: input.paymentId,
        status: 'captured',
        method: input.method,
        verifiedBy: input.verifiedBy,
        commissionAmount: booking.pricing.hostCommission,
        hostPayout: booking.pricing.hostPayout,
      },
    },
  );

  await notify(String(booking.customerId), 'payment', 'Payment verified',
    property?.instantBook
      ? `${property.title} is confirmed. Check-in code ${booking.checkInCode}.`
      : `Your payment for ${property?.title ?? 'your stay'} is verified. Waiting for the host to accept.`,
    { bookingId: String(booking._id) });
  await notify(String(booking.hostId), 'payment', 'Payment verified for a booking', `${property?.title ?? 'A listing'} · ${booking.code}`, {
    bookingId: String(booking._id),
  });
  return booking.toObject();
}

/** Server-side verification of the hosted-checkout handshake. */
export async function verifyCheckout(input: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
  const booking = await Booking.findOne({ razorpayOrderId: input.razorpay_order_id });
  if (!booking) throw new ApiError(404, 'NOT_FOUND', 'Unknown order');
  if (booking.paymentStatus === 'captured') return booking.toObject();
  const okSig = verifyCheckoutSignature(input.razorpay_order_id, input.razorpay_payment_id, input.razorpay_signature);
  if (!okSig) {
    booking.timeline.push({ at: new Date(), label: 'Payment signature verification failed', actor: 'gateway' });
    await booking.save();
    throw new ApiError(400, 'SIGNATURE_INVALID', 'Payment signature could not be verified');
  }
  return markCaptured(String(booking._id), {
    paymentId: input.razorpay_payment_id,
    orderId: input.razorpay_order_id,
    verifiedBy: 'signature',
  });
}

export interface WebhookResult {
  status: 'processed' | 'duplicate' | 'ignored' | 'invalid_signature';
  event?: string;
}

/**
 * Handles Razorpay webhook deliveries. The raw body is verified with the
 * webhook secret before anything is parsed, and each delivery is stored by id
 * so retries are idempotent.
 */
export async function processWebhook(rawBody: string | Buffer, signature: string | undefined): Promise<WebhookResult> {
  if (!signature || !verifyWebhookSignature(rawBody, signature)) {
    return { status: 'invalid_signature' };
  }
  const payload = JSON.parse(Buffer.from(rawBody).toString('utf8'));
  const event: string = payload.event ?? 'unknown';
  const payment = payload.payload?.payment?.entity ?? {};
  const order = payload.payload?.order?.entity ?? {};
  const refund = payload.payload?.refund?.entity ?? {};
  const eventId: string = payload.id ?? `${event}:${payment.id ?? order.id ?? refund.id ?? Date.now()}`;

  try {
    await WebhookEvent.create({ eventId, type: event, payload });
  } catch {
    return { status: 'duplicate', event };
  }

  if (event === 'payment.captured' || event === 'order.paid') {
    const booking = await Booking.findOne({ razorpayOrderId: payment.order_id ?? order.id });
    if (booking) {
      await markCaptured(String(booking._id), {
        paymentId: payment.id,
        orderId: payment.order_id ?? order.id,
        method: payment.method,
        verifiedBy: 'webhook',
      });
      await WebhookEvent.updateOne({ eventId }, { $set: { handledAt: new Date(), result: 'captured' } });
      return { status: 'processed', event };
    }
    await WebhookEvent.updateOne({ eventId }, { $set: { handledAt: new Date(), result: 'no booking' } });
    return { status: 'ignored', event };
  }

  if (event === 'payment.failed') {
    const booking = await Booking.findOne({ razorpayOrderId: payment.order_id });
    if (booking && booking.status === 'hold') {
      booking.paymentStatus = 'failed';
      booking.status = 'expired';
      booking.timeline.push({ at: new Date(), label: 'Payment failed', actor: 'gateway', note: 'The hold was released.' });
      await booking.save();
      await release(booking.roomId, eachNight(booking.checkIn, booking.checkOut), booking.units);
      await notify(String(booking.customerId), 'payment', 'Payment failed', 'Your booking hold was released.', { bookingId: String(booking._id) });
    }
    await WebhookEvent.updateOne({ eventId }, { $set: { handledAt: new Date(), result: 'failed' } });
    return { status: 'processed', event };
  }

  if (event === 'refund.processed') {
    const paymentDoc = await Payment.findOne({ paymentId: payment.id });
    if (paymentDoc) {
      const booking = await Booking.findById(paymentDoc.bookingId);
      const refundedTotal = (paymentDoc.refunds ?? []).reduce((s: number, r: any) => s + (r.amount || 0), 0) + (refund.amount ?? 0);
      paymentDoc.refunds.push({ refundId: refund.id, amount: refund.amount, speed: refund.speed, status: 'processed', createdAt: new Date() });
      paymentDoc.status = refundedTotal >= paymentDoc.amount ? 'refunded' : 'partially_refunded';
      await paymentDoc.save();
      if (booking) {
        booking.paymentStatus = paymentDoc.status;
        if (booking.cancellation) {
          booking.cancellation.refundStatus = 'processed';
          booking.cancellation.refundId = refund.transactionId;
        }
        booking.timeline.push({
          at: new Date(),
          label: 'Webhook refund.processed',
          actor: 'gateway',
          note: `₹${Math.round((refund.amount ?? 0) / 100).toLocaleString('en-IN')} refunded to the original payment method.`,
        });
        await booking.save();
        await notify(String(booking.customerId), 'payment', 'Refund processed', 'Your refund has been processed.', { bookingId: String(booking._id) });
      }
    }
    await WebhookEvent.updateOne({ eventId }, { $set: { handledAt: new Date(), result: 'refund' } });
    return { status: 'processed', event };
  }

  await WebhookEvent.updateOne({ eventId }, { $set: { handledAt: new Date(), result: 'unhandled' } });
  return { status: 'ignored', event };
}

export async function processAuthorizeNetWebhook(rawBody: string | Buffer, signature: string | undefined): Promise<WebhookResult> {
  if (!verifyAuthorizeNetWebhookSignature(rawBody, signature)) {
    return { status: 'invalid_signature' };
  }
  const payload = JSON.parse(Buffer.from(rawBody).toString('utf8'));
  const event = String(payload.eventType ?? 'unknown');
  const transactionId = String(payload.entityId ?? payload.payload?.entityId ?? '');
  const orderId = String(payload.merchantReferenceId ?? '');
  const eventId = String(payload.notificationId ?? payload.id ?? `${event}:${transactionId}:${orderId}`);

  try {
    await WebhookEvent.create({ eventId, type: event, payload });
  } catch {
    return { status: 'duplicate', event };
  }

  if (event === 'net.authorize.payment.authcapture.created' && transactionId && orderId) {
    const booking = await Booking.findOne({ authorizeNetOrderId: orderId });
    if (booking) {
      const transaction = await getTransactionDetails(transactionId);
      const amount = Number(transaction?.authAmount ?? transaction?.settleAmount ?? 0);
      if (
        transaction?.responseCode === '1' &&
        ['capturedPendingSettlement', 'settledSuccessfully'].includes(transaction?.transactionStatus) &&
        transaction?.order?.invoiceNumber === booking.code &&
        Math.round(amount * 100) === booking.pricing.total
      ) {
        await markCaptured(String(booking._id), {
          paymentId: transactionId,
          orderId,
          verifiedBy: 'webhook',
        });
        await WebhookEvent.updateOne({ eventId }, { $set: { handledAt: new Date(), result: 'captured' } });
        return { status: 'processed', event };
      }
    }
  }

  await WebhookEvent.updateOne({ eventId }, { $set: { handledAt: new Date(), result: 'ignored' } });
  return { status: 'ignored', event };
}

export async function syncAuthorizeNetPayment(orderId: string): Promise<any | null> {
  const booking = await Booking.findOne({ authorizeNetOrderId: orderId });
  if (!booking || booking.paymentStatus === 'captured') return booking;
  const now = new Date();
  const from = new Date(now.getTime() - 7 * 86400000);
  const transactions = [
    ...(await getUnsettledTransactions()),
    ...(await getSettledTransactions(from, now)),
  ];
  for (const item of transactions) {
    const transactionId = String(item?.transId ?? item?.transactionId ?? '');
    if (!transactionId) continue;
    const transaction = await getTransactionDetails(transactionId);
    const amount = Number(transaction?.authAmount ?? transaction?.settleAmount ?? 0);
    if (
      transaction?.responseCode === '1' &&
      ['capturedPendingSettlement', 'settledSuccessfully'].includes(transaction?.transactionStatus) &&
      transaction?.order?.invoiceNumber === booking.code &&
      Math.round(amount * 100) === booking.pricing.total
    ) {
      await markCaptured(String(booking._id), {
        paymentId: transactionId,
        orderId,
        verifiedBy: 'manual',
      });
      return await Booking.findById(booking._id);
    }
  }
  return booking;
}

/** Issue a refund through Authorize.Net (full refund when `amount` is omitted). */
export async function refundPayment(booking: any, amount: number | undefined, reason: string) {
  const paymentDoc = await Payment.findOne({ bookingId: booking._id, status: { $in: ['captured', 'partially_refunded'] } });
  if (!paymentDoc?.paymentId) {
    throw new ApiError(409, 'NO_PAYMENT', 'There is no captured payment to refund');
  }
  if (!authorizeNetConfigured) {
    throw new ApiError(503, 'PAYMENTS_NOT_CONFIGURED', 'Refunds require Authorize.Net credentials on the server');
  }
  const transaction = await getTransactionDetails(paymentDoc.paymentId);
  const cardNumber = String(transaction?.accountNumber ?? '').replace(/\D/g, '').slice(-4);
  if (!cardNumber) throw new ApiError(502, 'PAYMENT_GATEWAY_ERROR', 'Authorize.Net did not return the original card details');
  const refundAmount = amount ?? paymentDoc.amount;
  const refund = await refundTransaction({
    transactionId: paymentDoc.paymentId,
    amount: refundAmount,
    cardNumberLast4: cardNumber,
  });
  paymentDoc.refunds.push({
    refundId: refund.transactionId,
    amount: refundAmount,
    speed: 'normal',
    status: 'processed',
    createdAt: new Date(),
  });
  const refundedTotal = paymentDoc.refunds.reduce((s: number, r: any) => s + (r.amount || 0), 0);
  paymentDoc.status = refundedTotal >= paymentDoc.amount ? 'refunded' : 'partially_refunded';
  await paymentDoc.save();

  booking.paymentStatus = paymentDoc.status;
  if (booking.cancellation) {
    booking.cancellation.refundStatus = 'processed';
    booking.cancellation.refundId = refund.transactionId;
  }
  booking.timeline.push({
    at: new Date(),
    label: 'Refund processed',
    actor: 'gateway',
    note: `₹${Math.round(refundAmount / 100).toLocaleString('en-IN')} refunded. Reference ${refund.transactionId}.`,
  });
  await booking.save();
  await notify(String(booking.customerId), 'payment', 'Refund processed', `Your refund for ${booking.code} has been processed.`, {
    bookingId: String(booking._id),
  });
  return { id: refund.transactionId, amount: refundAmount };
}

/** Server-rendered Authorize.Net hosted checkout form. */
export function checkoutHtml(
  hostedPayment: { token: string; formUrl: string },
  booking: any,
  propertyTitle: string,
  bookingRef: string,
  nonce: string,
): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>StayFinder secure checkout</title>
<style>
  :root { color-scheme: light; }
  body { margin:0; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background:#F7F7F7; color:#263238; }
  .wrap { max-width: 430px; margin: 0 auto; padding: 28px 20px 48px; }
  .card { background:#fff; border:1px solid #E4E8EA; border-radius:18px; padding:22px; }
  .brand { display:flex; align-items:center; gap:10px; font-weight:800; font-size:19px; margin-bottom:18px; }
  .mark { width:34px;height:34px;border-radius:10px;background:#E85D4A;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800; }
  .row { display:flex; justify-content:space-between; padding:8px 0; font-size:15px; }
  .row span:last-child { font-weight:600; }
  .total { border-top:1px solid #EDF0F1; margin-top:10px; padding-top:14px; font-size:18px; font-weight:800; display:flex; justify-content:space-between; }
  button { width:100%; margin-top:20px; height:52px; border:0; border-radius:12px; background:#E85D4A; color:#fff; font-size:16px; font-weight:700; }
  .note { font-size:12px; color:#546E7A; margin-top:14px; line-height:1.5; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <div class="brand"><span class="mark">SF</span> StayFinder</div>
    <div class="row"><span>Property</span><span>${escapeHtml(propertyTitle)}</span></div>
    <div class="row"><span>Booking</span><span>${escapeHtml(bookingRef)}</span></div>
    <div class="row"><span>Stay</span><span>${escapeHtml(booking.checkIn)} → ${escapeHtml(booking.checkOut)}</span></div>
    <div class="total"><span>Total payable</span><span>₹${(booking.pricing.total / 100).toLocaleString('en-IN')}</span></div>
    <p class="note">Redirecting to Authorize.Net secure checkout…</p>
  </div>
</div>
<form id="authorizeNetForm" method="POST" action="${escapeHtml(hostedPayment.formUrl)}">
  <input type="hidden" name="token" value="${escapeHtml(hostedPayment.token)}" />
</form>
<script nonce="${escapeHtml(nonce)}">
  document.getElementById('authorizeNetForm').submit();
</script>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

export async function getBookingByOrder(orderId: string) {
  const booking = await Booking.findOne({
    $or: [{ authorizeNetOrderId: orderId }, { razorpayOrderId: orderId }],
  }).lean();
  if (!booking) throw new ApiError(404, 'NOT_FOUND', 'Unknown order');
  const room = await Room.findById(booking.roomId).lean();
  return { booking, room };
}