// What one user can see or change of another's. "BUG" tests describe required behaviour
// that the code does not have yet; the number points into docs/SECURITY_REVIEW.md.
import { beforeAll, describe, it, expect } from 'vitest';
import { call, ok, adminToken, customer, partner, product, rider, order, advance, ready, AT, PASSWORD } from './helpers/api.mjs';

describe('authorisation between users', () => {
  let admin, alice, bob, shop, other, mine, anyRider, item, placed;

  beforeAll(async () => {
    admin = await adminToken();
    [alice, bob, shop, other] = [await customer(admin), await customer(admin), await partner(admin), await partner(admin)];
    [mine, anyRider] = [await rider(admin), await rider(admin)];
    item = await product(shop, 50);
    placed = await order(alice, item);
  });

  it('refuses anonymous and forged tokens', async () => {
    for (const path of ['/orders', '/cart', '/addresses', '/rider/jobs', '/admin/users', '/merchant/me']) {
      ok(await call('GET', path), 401);
    }
    const [head, body] = alice.token.split('.');
    ok(await call('GET', '/orders', `${head}.${body}.forged`), 401);
  });

  it('keeps each role out of the others’ routes', async () => {
    for (const path of ['/admin/users', '/admin/overview', '/admin/merchants']) {
      for (const who of [alice, shop, mine]) ok(await call('GET', path, who.token), 403);
    }
    ok(await call('GET', '/rider/jobs', alice.token), 403);
    ok(await call('GET', '/merchant/me', alice.token), 403);
    ok(await call('GET', '/cart', shop.token), 403);
  });

  it('keeps an order private to its customer, store and rider', async () => {
    for (const who of [bob, other, mine]) {
      ok(await call('GET', `/orders/${placed.id}`, who.token), 403);
      ok(await call('GET', `/orders/${placed.id}/track`, who.token), 403);
      ok(await call('PATCH', `/orders/${placed.id}/status`, who.token, { status: 'CANCELLED' }), 403);
      ok(await call('POST', `/orders/${placed.id}/cancel`, who.token, { reason: 'x' }), 403);
      expect(ok(await call('GET', '/orders', who.token)).data.map((o) => o.id)).not.toContain(placed.id);
    }
  });

  it('keeps one customer’s cart and address away from another', async () => {
    const cart = ok(await call('POST', '/cart', alice.token, { productId: item.id, quantity: 1 }));
    const line = cart.items[0].id;
    ok(await call('PATCH', `/cart/${line}`, bob.token, { quantity: 9 }), 404);
    ok(await call('DELETE', `/cart/${line}`, bob.token), 404);
    ok(await call('POST', '/cart', bob.token, { productId: item.id, quantity: 1 }));
    ok(await call('POST', '/orders', bob.token, { deliveryType: 'DELIVERY', deliveryAddressId: alice.address.id }), 404);
    ok(await call('DELETE', '/cart', bob.token));
    ok(await call('DELETE', '/cart', alice.token));
  });

  it('BUG SEC-H1: a collection order cannot carry another customer’s address', async () => {
    ok(await call('POST', '/cart', bob.token, { productId: item.id, quantity: 1 }));
    const res = await call('POST', '/orders', bob.token, { deliveryType: 'PICKUP', deliveryAddressId: alice.address.id, paymentMethod: 'CASH' });
    ok(await call('DELETE', '/cart', bob.token));
    if (res.s !== 201) return;
    expect(ok(await call('GET', `/orders/${res.b.id}`, bob.token)).deliveryAddress).toBeNull();
  });

  it('keeps one store’s catalogue away from another', async () => {
    const category = ok(await call('POST', '/merchant/me/categories', shop.token, { name: 'Staples' }));
    ok(await call('PATCH', `/merchant/me/products/${item.id}`, other.token, { price: 1 }), 404);
    ok(await call('DELETE', `/merchant/me/products/${item.id}`, other.token), 404);
    ok(await call('PATCH', `/merchant/me/categories/${category.id}`, other.token, { name: 'x' }), 404);
    ok(await call('POST', '/merchant/me/products', other.token, { name: 'x', price: 1, categoryId: category.id }), 404);
  });

  it('BUG SEC-L1: a store cannot move its item into another store’s category', async () => {
    const category = ok(await call('POST', '/merchant/me/categories', shop.token, { name: 'Private' }));
    const theirs = await product(other, 1);
    ok(await call('PATCH', `/merchant/me/products/${theirs.id}`, other.token, { categoryId: category.id }), 404);
  });

  it('ignores fields a partner or customer may not set', async () => {
    const store = ok(await call('PATCH', '/merchant/me', shop.token, { name: 'Renamed', isActive: false, commissionRate: 0, userId: bob.id }));
    expect(store).toMatchObject({ isActive: true, commissionRate: 0.15, userId: shop.id });
    const me = ok(await call('PATCH', '/auth/me', alice.token, { firstName: 'A', role: 'ADMIN', status: 'ACTIVE' }));
    expect(me.role).toBe('CUSTOMER');
    const address = ok(await call('POST', '/addresses', bob.token, { street: '2 Test St', city: 'Bapatla', state: 'AP', postalCode: '522101', ...AT, userId: alice.id }), 201);
    expect(address.userId).toBe(bob.id);
  });

  it('never returns a password hash', async () => {
    const bodies = [
      await call('POST', '/auth/login', null, { email: alice.email, password: PASSWORD }),
      await call('GET', '/auth/me', alice.token),
      await call('GET', '/admin/users', admin),
      await call('GET', `/orders/${placed.id}`, shop.token),
      await call('GET', '/merchants'),
    ];
    for (const r of bodies) expect(JSON.stringify(r.b)).not.toMatch(/passwordHash|\$2[aby]\$/);
  });

  it('BUG SEC-M1: public store pages do not expose owner ids, emails or commission', async () => {
    const listed = ok(await call('GET', '/merchants?limit=50')).data.find((m) => m.id === shop.store.id);
    const one = ok(await call('GET', `/merchants/${shop.store.id}`));
    for (const m of [listed, one]) {
      expect(Object.keys(m)).not.toEqual(expect.arrayContaining(['userId']));
      expect(Object.keys(m)).not.toEqual(expect.arrayContaining(['commissionRate']));
      expect(Object.keys(m)).not.toEqual(expect.arrayContaining(['email']));
    }
  });

  it('BUG SEC-M1: an unapproved store is not publicly readable', async () => {
    ok(await call('PATCH', `/admin/merchants/${other.store.id}`, admin, { isActive: false }));
    const res = await call('GET', `/merchants/${other.store.id}`);
    ok(await call('PATCH', `/admin/merchants/${other.store.id}`, admin, { isActive: true }));
    ok(res, 404);
  });

  it('gives open jobs the drop area only', async () => {
    const job = await order(alice, item, 1, 'DELIVERY', { notes: 'flat 4, call 9000000000' });
    await ready(shop, job.id);
    const seen = ok(await call('GET', '/rider/jobs', anyRider.token)).find((j) => j.id === job.id);
    expect(Object.keys(seen.deliveryAddress).sort()).toEqual(['city', 'postalCode']);
    expect(seen.customer).toBeUndefined();
    ok(await call('POST', `/orders/${job.id}/cancel`, shop.token, { reason: 'cleanup' }));
  });

  it('BUG SEC-M5: open jobs do not include the customer’s notes or id', async () => {
    const job = await order(alice, item, 1, 'DELIVERY', { notes: 'flat 4, call 9000000000' });
    await ready(shop, job.id);
    const seen = ok(await call('GET', '/rider/jobs', anyRider.token)).find((j) => j.id === job.id);
    ok(await call('POST', `/orders/${job.id}/cancel`, shop.token, { reason: 'cleanup' }));
    expect(seen.notes ?? null).toBeNull();
    expect(seen.customerId).toBeUndefined();
  });

  it('logs a suspended user out, including their refresh token', async () => {
    const gone = await customer(admin);
    ok(await call('PATCH', `/admin/users/${gone.id}/status`, admin, { status: 'SUSPENDED' }));
    ok(await call('GET', '/cart', gone.token), 403);
    ok(await call('POST', '/auth/refresh', null, { refreshToken: gone.refreshToken }), 401);
    ok(await call('POST', '/auth/login', null, { email: gone.email, password: PASSWORD }), 403);
  });

  it('BUG SEC-M2: a suspended partner’s store stops taking orders', async () => {
    const closed = await partner(admin);
    const goods = await product(closed, 5);
    ok(await call('PATCH', `/admin/users/${closed.id}/status`, admin, { status: 'SUSPENDED' }));
    ok(await call('POST', '/cart', bob.token, { productId: goods.id, quantity: 1 }), 400);
  });

  it('uses each refresh token once', async () => {
    const next = ok(await call('POST', '/auth/refresh', null, { refreshToken: bob.refreshToken }));
    ok(await call('POST', '/auth/refresh', null, { refreshToken: bob.refreshToken }), 401);
    ok(await call('POST', '/auth/logout', next.accessToken, { refreshToken: next.refreshToken }));
    ok(await call('POST', '/auth/refresh', null, { refreshToken: next.refreshToken }), 401);
  });

  it('BUG SEC-M6: one refresh token used twice at once yields one new session', async () => {
    const c = await customer(admin);
    const results = await Promise.all(Array.from({ length: 4 }, () => call('POST', '/auth/refresh', null, { refreshToken: c.refreshToken })));
    expect(results.filter((r) => r.s === 200)).toHaveLength(1);
  });

  it('limits password guessing from one address', async () => {
    const from = { 'X-Forwarded-For': '192.0.2.10' };
    const statuses = [];
    for (let i = 0; i < 12; i++) {
      statuses.push((await call('POST', '/auth/login', null, { email: alice.email, password: 'wrong-password' }, from)).s);
    }
    expect(statuses.filter((s) => s === 401)).toHaveLength(10);
    expect(statuses.filter((s) => s === 429)).toHaveLength(2);
  });

  it('lets only the admin change the branding', async () => {
    const current = ok(await call('GET', '/config'));
    for (const who of [alice, shop, mine]) ok(await call('PUT', '/admin/config', who.token, current), 403);
    ok(await call('PUT', '/admin/config', null, current), 401);
    ok(await call('PUT', '/admin/config', admin, { ...current, logoDataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }), 400);
  });
});
