import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { hmacSha256, safeEqual, verifyCheckoutSignature, verifyWebhookSignature } from '../src/lib/razorpay';
import { verifyWebhookSignature as verifyAuthorizeNetWebhookSignature } from '../src/lib/authorizenet';
import { env } from '../src/config/env';

// The config module snapshots process.env at import time — mutate it for the test.
env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test';
env.RAZORPAY_KEY_ID = 'key_test';
env.RAZORPAY_KEY_SECRET = 'keysec_test';
env.AUTHORIZENET_SIGNATURE_KEY = 'anet_sig_test';

test('hmac + constant time compare', () => {
  const digest = hmacSha256('secret', 'payload');
  assert.equal(digest, crypto.createHmac('sha256', 'secret').update('payload').digest('hex'));
  assert.ok(safeEqual(digest, digest));
  assert.ok(!safeEqual(digest, 'nope'));
});

test('webhook signature verification over the raw body', () => {
  const raw = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1' } } } });
  const signature = hmacSha256('whsec_test', raw);
  assert.equal(verifyWebhookSignature(raw, signature), true);
  assert.equal(verifyWebhookSignature(raw + ' ', signature), false);
  assert.equal(verifyWebhookSignature(raw, ''), false);
});

test('checkout handshake signature is order|payment signed with the key secret', () => {
  const sig = hmacSha256('keysec_test', 'order_1|pay_1');
  assert.equal(verifyCheckoutSignature('order_1', 'pay_1', sig), true);
  assert.equal(verifyCheckoutSignature('order_2', 'pay_1', sig), false);
});

test('Authorize.Net webhook signature uses HMAC-SHA512', () => {
  const raw = JSON.stringify({ eventType: 'net.authorize.payment.authcapture.created', entityId: '1234' });
  const digest = crypto.createHmac('sha512', 'anet_sig_test').update(raw).digest('hex');
  assert.equal(verifyAuthorizeNetWebhookSignature(raw, `sha512=${digest}`), true);
  assert.equal(verifyAuthorizeNetWebhookSignature(raw + ' ', `sha512=${digest}`), false);
  assert.equal(verifyAuthorizeNetWebhookSignature(raw, ''), false);
});
