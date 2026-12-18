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

  it('books an order for later, and refuses times that are too soon or too far', async () => {
    const dayAfter = (n) => new Date(Date.now() + n * 86400000 + 5.5 * 3600000).toISOString().slice(0, 10);
    const noon = (n) => new Date(`${dayAfter(n)}T12:00:00+05:30`).toISOString();
    ok(await call('POST', '/cart', t, { productId: 'prod-chicken-65', quantity: 2 }));
    const soon = new Date(Math.ceil((Date.now() + 10 * 60000) / 1800000) * 1800000).toISOString();
    ok(await call('POST', '/orders', t, { deliveryType: 'PICKUP', paymentMethod: 'CASH', scheduledFor: soon }), 400);
    ok(await call('POST', '/orders', t, { deliveryType: 'PICKUP', paymentMethod: 'CASH', scheduledFor: noon(4) }), 400);
    const booked = ok(await call('POST', '/orders', t, { deliveryType: 'PICKUP', paymentMethod: 'CASH', scheduledFor: noon(1) }), 201);
    expect(new Date(booked.scheduledFor).toISOString()).toBe(noon(1));
    expect(ok(await call('GET', `/orders/${booked.id}`, t)).scheduledFor).toBeTruthy();
    ok(await call('POST', `/orders/${booked.id}/cancel`, t, { reason: 'test' }));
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

describe('search suggestions', () => {
  it('suggests stores, dishes and cuisines, and refuses empty or long input', async () => {
    const found = ok(await call('GET', '/search/suggest?q=chicken'));
    expect(Array.isArray(found.stores) && Array.isArray(found.dishes) && Array.isArray(found.cuisines)).toBe(true);
    expect(found.dishes.some((d) => /chicken/i.test(d.name) && d.store?.id)).toBe(true);
    const tasty = ok(await call('GET', '/search/suggest?q=tasty'));
    expect(tasty.stores.map((s) => s.name)).toContain('Tasty Bites');
    ok(await call('GET', '/search/suggest?q='), 400);
    ok(await call('GET', `/search/suggest?q=${'x'.repeat(41)}`), 400);
  });
});
