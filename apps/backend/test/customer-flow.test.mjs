// One customer from browsing to cancelling, against the seeded store. Steps run in order.
import { beforeAll, describe, it, expect } from 'vitest';
import { call, ok, login, emailCode, PASSWORD } from './helpers/api.mjs';

describe('customer flow', () => {
  const email = 'e2e@example.test';
  let merchantId, t, order;

  it('lists, searches and opens stores', async () => {
    const list = ok(await call('GET', '/merchants'));
    ok(await call('GET', '/merchants?search=tasty'));
    merchantId = list.data.find((m) => m.name === 'Tasty Bites').id;
    ok(await call('GET', `/merchants/${merchantId}/products?limit=50`));
    ok(await call('GET', `/merchants/${merchantId}/products/prod-chicken-65`));
    ok(await call('GET', `/merchants/${merchantId}/categories`));
  });

  it('registers, and the cart is blocked until verified', async () => {
    t = ok(await call('POST', '/auth/register', null, { email, password: PASSWORD, firstName: 'E', lastName: 'T', phone: '9000000001' }), 201).accessToken;
    ok(await call('GET', '/cart', t), 403);
  });

  it('refuses a wrong code and accepts the right one', async () => {
    const code = await emailCode(email);
    ok(await call('POST', '/auth/verify-email', t, { token: code === '111111' ? '222222' : '111111' }), 400);
    ok(await call('POST', '/auth/verify-email', t, { token: code }));
  });

  it('adds to the cart and places a pickup order', async () => {
    ok(await call('POST', '/cart', t, { productId: 'prod-chicken-65', quantity: 3 }));
    ok(await call('GET', '/cart', t));
    order = ok(await call('POST', '/orders', t, { deliveryType: 'PICKUP', paymentMethod: 'CASH' }), 201);
  });

  it('shows the order, its tracking and stats', async () => {
    ok(await call('GET', '/orders', t));
    ok(await call('GET', `/orders/${order.id}`, t));
    ok(await call('GET', `/orders/${order.id}/track`, t));
    ok(await call('GET', '/orders/stats/overview', t));
  });

  it('lets the store see and confirm it, then the customer cancel', async () => {
    const mt = await login('merchant@quickcart.local', 'merchant123');
    ok(await call('GET', `/orders/${order.id}`, mt));
    ok(await call('PATCH', `/orders/${order.id}/status`, mt, { status: 'CONFIRMED' }));
    ok(await call('GET', '/merchant/me/products', mt));
    ok(await call('POST', `/orders/${order.id}/cancel`, t, { reason: 'test' }));
  });

  it('hides the order from another customer', async () => {
    ok(await call('GET', `/orders/${order.id}`, await login('customer@quickcart.local', 'customer123')), 403);
  });

  describe('input', () => {
    beforeAll(() => expect(t).toBeTruthy());

    it('refuses ADMIN sign-up, bad fields and a negative quantity', async () => {
      ok(await call('POST', '/auth/register', null, { email: 'x@example.test', password: PASSWORD, firstName: 'X', lastName: 'Y', role: 'ADMIN' }), 400);
      ok(await call('POST', '/auth/register', null, { email: 'bad', password: '1', firstName: 'X', lastName: 'Y' }), 400);
      ok(await call('POST', '/cart', t, { productId: 'prod-chicken-65', quantity: -5 }), 400);
      ok(await call('POST', '/cart', null, {}), 401);
    });
  });
});
