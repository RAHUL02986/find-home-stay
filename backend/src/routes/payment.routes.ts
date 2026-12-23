import { Router } from 'express';
import crypto from 'crypto';
import { asyncHandler, ok } from '../middleware/error';
import { env, authorizeNetConfigured } from '../config/env';
import { Booking, Payment } from '../models/Inventory';
import { Property } from '../models/Property';
import {
  checkoutHtml,
  getBookingByOrder,
  processAuthorizeNetWebhook,
  processWebhook,
  syncAuthorizeNetPayment,
  verifyCheckout,
} from '../services/payment.service';
import { getHostedPaymentPage } from '../lib/authorizenet';

const router = Router();
const PAYMENT_VERIFY_ATTEMPTS = 12;
const PAYMENT_VERIFY_DELAY_MS = 3000;

async function syncAuthorizeNetPaymentWithRetry(orderId: string) {
  let booking = null;
  for (let attempt = 0; attempt < PAYMENT_VERIFY_ATTEMPTS; attempt += 1) {
    booking = await syncAuthorizeNetPayment(orderId);
    if (booking?.paymentStatus === 'captured') return booking;
    if (attempt < PAYMENT_VERIFY_ATTEMPTS - 1) {
      await new Promise((resolve) => setTimeout(resolve, PAYMENT_VERIFY_DELAY_MS));
    }
  }
  return booking;
}

/**
 * Authorize.Net webhook. Register:
 *   POST https://<host>/api/payments/webhook
 * with net.authorize.payment.authcapture.created.
 * The raw body is required for HMAC verification, so this router must be
 * mounted with express.raw() before the JSON parser (see app.ts).
 */
router.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    const signature = req.headers['x-anet-signature'] as string | undefined;
    const result = await processAuthorizeNetWebhook(req.body, signature);
    if (result.status === 'invalid_signature') {
      // Log and reject — never trust an unverified delivery.
      // eslint-disable-next-line no-console
      console.warn('[payments] webhook signature verification failed');
      return res.status(400).json({ error: { code: 'SIGNATURE_INVALID', message: 'Webhook signature verification failed' } });
    }
    return ok(res, result);
  }),
);

/** Hosted-checkout handshake verification (called by the checkout page). */
router.post(
  '/verify',
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const updated = await verifyCheckout({
      razorpay_order_id: String(body.razorpay_order_id ?? ''),
      razorpay_payment_id: String(body.razorpay_payment_id ?? ''),
      razorpay_signature: String(body.razorpay_signature ?? ''),
    });
    return ok(res, {
      bookingId: String(updated._id),
      code: updated.code,
      status: updated.status,
      paymentStatus: updated.paymentStatus,
    });
  }),
);

/** Server-rendered checkout page used when the native SDK is unavailable. */
router.get(
  '/checkout/:orderId',
  asyncHandler(async (req, res) => {
    if (!authorizeNetConfigured) {
      return res
        .status(503)
        .send('<h2 style="font-family:sans-serif">Payments are not configured on this server.</h2>');
    }
    const { booking } = await getBookingByOrder(req.params.orderId);
    const property = await Property.findById(booking.propertyId).lean();
    const hostedPayment = await getHostedPaymentPage({
      orderId: req.params.orderId,
      amount: booking.pricing.total,
      bookingCode: booking.code,
      propertyTitle: property?.title ?? 'Your stay',
      returnUrl: `${env.PUBLIC_BASE_URL}/api/payments/return?orderId=${encodeURIComponent(req.params.orderId)}`,
      cancelUrl: `${env.PUBLIC_BASE_URL}/api/payments/cancel?orderId=${encodeURIComponent(req.params.orderId)}`,
    });
    const nonce = crypto.randomBytes(16).toString('base64url');
    const formOrigin =
      env.AUTHORIZENET_ENV === 'sandbox'
        ? 'https://test.authorize.net'
        : 'https://accept.authorize.net';
    res.setHeader(
      'Content-Security-Policy',
      `default-src 'self'; script-src 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; form-action 'self' ${formOrigin}; img-src 'self' data:; base-uri 'self'; object-src 'none'; frame-ancestors 'none'`,
    );
    const html = checkoutHtml(hostedPayment, booking, property?.title ?? 'Your stay', booking.code, nonce);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(html);
  }),
);

router.get(
  '/return',
  asyncHandler(async (req, res) => {
    const orderId = String(req.query.orderId ?? '');
    let status = 'pending';
    if (orderId) {
      const booking = await syncAuthorizeNetPaymentWithRetry(orderId);
      if (booking?.paymentStatus === 'captured') status = 'confirmed';
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(
      status === 'confirmed'
        ? '<!doctype html><html><body style="font-family:sans-serif;padding:32px"><h2>Payment confirmed</h2><p>Your payment was verified. You can close this page and return to StayFinder.</p></body></html>'
        : '<!doctype html><html><body style="font-family:sans-serif;padding:32px"><h2>Payment verification pending</h2><p>Authorize.Net is still processing this transaction. Your booking is not confirmed yet. Return to StayFinder and check the payment status before trying again.</p></body></html>',
    );
  }),
);

router.get(
  '/cancel',
  asyncHandler(async (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(
      '<!doctype html><html><body style="font-family:sans-serif;padding:32px"><h2>Payment canceled</h2><p>You can close this page and return to StayFinder.</p></body></html>',
    );
  }),
);

/** Status probe used by clients to poll (never confirms anything by itself). */
router.get(
  '/orders/:orderId',
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({
      $or: [{ authorizeNetOrderId: req.params.orderId }, { razorpayOrderId: req.params.orderId }],
    })
      .select('status paymentStatus code')
      .lean();
    if (!booking) return ok(res, { error: { code: 'NOT_FOUND', message: 'Unknown order' } }, 404);
    return ok(res, { bookingId: String(booking._id), code: booking.code, status: booking.status, paymentStatus: booking.paymentStatus });
  }),
);

export default router;