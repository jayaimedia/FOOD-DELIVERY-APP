import { describe, expect, it } from 'vitest';
import { adminToken, account, partner, customer, product, order, advance, call, ok } from './helpers/api.mjs';

const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };
// Notices are written just after the request is answered.
const soon = () => new Promise(r => setTimeout(r, 400));

describe('order notifications', () => {
  it('signs up only real push services, for signed-in users', async () => {
    const admin = await adminToken();
    const c = await account(admin, 'CUSTOMER');
    expect((await call('GET', '/push/key', null)).s).toBe(401);
    expect(ok(await call('GET', '/push/key', c.token)).key.length).toBeGreaterThan(60);
    for (const endpoint of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://evil.example/fcm.googleapis.com', 'https://fcm.googleapis.com:8443/x']) {
      expect((await call('POST', '/push/subscribe', c.token, { endpoint, keys })).s, endpoint).toBe(400);
    }
    ok(await call('POST', '/push/subscribe', c.token, { endpoint: 'https://fcm.googleapis.com/fcm/send/test', keys }), 201);
  });

  it('lists a new order for the store and progress for the customer', async () => {
    const admin = await adminToken();
    const [p, c] = [await partner(admin), await customer(admin)];
    const placed = await order(c, await product(p, undefined, 100), 1);
    await soon();
    expect(ok(await call('GET', '/notices', p.token))[0]).toMatchObject({ title: 'New order', read: false });
    expect(ok(await call('GET', '/notices', c.token))[0].title).toBe('Order placed');
    expect(ok(await call('GET', '/notices', admin))[0].title).toBe('New order');
    await advance(p.token, placed.id, 'CONFIRMED');
    await soon();
    expect(ok(await call('GET', '/notices', c.token))[0].title).toBe('The store accepted your order');
    ok(await call('POST', '/notices/read', c.token));
    expect(ok(await call('GET', '/notices', c.token))[0].read).toBe(true);
    expect((await call('GET', '/notices', null)).s).toBe(401);
  });
});
