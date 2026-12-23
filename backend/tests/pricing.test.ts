import test from 'node:test';
import assert from 'node:assert/strict';
import { computeQuote, estimateRefund, validateCoupon } from '../src/lib/pricing';

test('computeQuote applies commission, service fee and GST', () => {
  const q = computeQuote({ nightlyRate: 500000, nights: 3, units: 1, cleaningFee: 30000 });
  assert.equal(q.roomSubtotal, 1500000);
  assert.equal(q.cleaningFee, 30000);
  assert.equal(q.serviceFee, Math.round(1500000 * 0.05));
  assert.equal(q.taxes, Math.round((1500000 + 30000) * 0.12));
  assert.equal(q.hostCommission, Math.round(1530000 * 0.15));
  assert.equal(q.hostPayout + q.hostCommission, 1530000);
  assert.equal(q.total, 1500000 + 30000 + q.serviceFee + q.taxes);
});

test('computeQuote subtracts the coupon discount before fees', () => {
  const full = computeQuote({ nightlyRate: 400000, nights: 2, units: 1, cleaningFee: 0 });
  const withCoupon = computeQuote({ nightlyRate: 400000, nights: 2, units: 1, cleaningFee: 0, discount: 50000, couponCode: 'STAY500' });
  assert.equal(withCoupon.discount, 50000);
  assert.equal(withCoupon.roomSubtotal, full.roomSubtotal);
  assert.ok(withCoupon.total < full.total);
  assert.ok(withCoupon.serviceFee < full.serviceFee);
  assert.ok(withCoupon.hostPayout < full.hostPayout);
});

test('flexible policy refunds in full a day before check-in', () => {
  const est = estimateRefund('flexible', 100000, '2099-01-10', '2099-01-01');
  assert.equal(est.refundPercent, 100);
  assert.equal(est.refundAmount, 100000);
});

test('strict policy refunds 50% seven days out and nothing on the day', () => {
  assert.equal(estimateRefund('strict', 100000, '2099-01-10', '2099-01-03').refundPercent, 50);
  assert.equal(estimateRefund('strict', 100000, '2099-01-10', '2099-01-10').refundPercent, 0);
});

test('coupon validation honours minimum order value', () => {
  const coupon = { code: 'STAY500', active: true, type: 'flat', value: 50000, minOrder: 400000, expiresAt: new Date(Date.now() + 86400000) };
  assert.equal(validateCoupon(coupon, { roomSubtotal: 300000, nights: 2, city: 'Goa', firstBooking: true }).ok, false);
  const ok = validateCoupon(coupon, { roomSubtotal: 500000, nights: 2, city: 'Goa', firstBooking: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.discount, 50000);
});

test('coupon validation respects expiry and city restrictions', () => {
  const expired = { code: 'X', active: true, type: 'percent', value: 10, expiresAt: new Date(Date.now() - 1000) };
  assert.equal(validateCoupon(expired, { roomSubtotal: 500000, nights: 2, city: 'Goa', firstBooking: true }).ok, false);
  const limited = { code: 'Y', active: true, type: 'percent', value: 10, expiresAt: new Date(Date.now() + 86400000), applicableCities: ['Manali'] };
  assert.equal(validateCoupon(limited, { roomSubtotal: 500000, nights: 2, city: 'Goa', firstBooking: true }).ok, false);
});
