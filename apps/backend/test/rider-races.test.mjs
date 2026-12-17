// Several actions on the same job at the same moment. "BUG" numbers point into docs/SECURITY_REVIEW.md.
import { beforeAll, describe, it, expect } from 'vitest';
import { call, ok, adminToken, customer, partner, product, rider, order, ready, advance, stockOf } from './helpers/api.mjs';

describe('rider job races', () => {
  let admin, cust, shop, item;
  const job = async (type = 'DELIVERY') => {
    const o = await order(cust, item, 1, type);
    await ready(shop, o.id);
    return o;
  };
  const accept = (r, o) => call('POST', `/rider/jobs/${o.id}/accept`, r.token);
  const active = async (r) => ok(await call('GET', '/rider/orders', r.token));

  beforeAll(async () => {
    admin = await adminToken();
    [cust, shop] = [await customer(admin), await partner(admin)];
    item = await product(shop);
  });

  it('gives one job to exactly one of several riders', async () => {
    for (let round = 0; round < 3; round++) {
      const riders = [await rider(admin), await rider(admin), await rider(admin), await rider(admin)];
      const o = await job();
      const results = await Promise.all(riders.map((r) => accept(r, o)));
      expect(results.filter((r) => r.s === 200)).toHaveLength(1);
      expect(results.filter((r) => r.s === 409)).toHaveLength(3);
      const holders = await Promise.all(riders.map(active));
      expect(holders.flat()).toHaveLength(1);
      expect(ok(await call('GET', `/orders/${o.id}`, admin)).statusHistory.filter((h) => h.status === 'DRIVER_ASSIGNED')).toHaveLength(1);
    }
  });

  it('refuses a second job while one is active', async () => {
    const r = await rider(admin);
    const [a, b] = [await job(), await job()];
    ok(await accept(r, a));
    ok(await accept(r, b), 409);
  });

  it('BUG SEC-M3: one rider accepting two jobs at once gets only one', async () => {
    for (let round = 0; round < 3; round++) {
      const r = await rider(admin);
      const jobs = [await job(), await job(), await job()];
      await Promise.all(jobs.map((o) => accept(r, o)));
      expect(await active(r)).toHaveLength(1);
    }
  });

  it('BUG SEC-M4: a store cannot assign a rider to a collection order', async () => {
    const r = await rider(admin);
    const o = await job('PICKUP');
    ok(await call('POST', `/orders/${o.id}/assign-driver`, shop.token, { driverId: r.id }), 400);
  });

  it('BUG SEC-M4: a store cannot give a busy rider a second job', async () => {
    const r = await rider(admin);
    const [a, b] = [await job(), await job()];
    ok(await accept(r, a));
    ok(await call('POST', `/orders/${b.id}/assign-driver`, shop.token, { driverId: r.id }), 400);
  });

  it('lets only the assigned rider move the delivery', async () => {
    const [winner, stranger] = [await rider(admin), await rider(admin)];
    const o = await job();
    ok(await accept(winner, o));
    ok(await call('PATCH', `/orders/${o.id}/status`, stranger.token, { status: 'PICKED_UP' }), 403);
    ok(await call('POST', `/orders/${o.id}/driver-location`, stranger.token, { latitude: 1, longitude: 1 }), 404);
    ok(await call('PATCH', `/orders/${o.id}/status`, winner.token, { status: 'DELIVERED' }), 400);
  });

  it('BUG SEC-L2: two identical status changes at once give one success and a 4xx, not a 500', async () => {
    const r = await rider(admin);
    const o = await job();
    ok(await accept(r, o));
    const results = await Promise.all(Array.from({ length: 5 }, () => call('PATCH', `/orders/${o.id}/status`, r.token, { status: 'PICKED_UP' })));
    expect(results.filter((x) => x.s === 200)).toHaveLength(1);
    expect(results.filter((x) => x.s >= 500)).toHaveLength(0);
  });

  it('BUG SEC-M7: a store cannot cancel (and restock) goods the rider already has', async () => {
    const counted = await product(shop, 5);
    const r = await rider(admin);
    const o = await order(cust, counted, 2);
    await ready(shop, o.id);
    ok(await accept(r, o));
    await advance(r.token, o.id, 'PICKED_UP');
    const res = await call('PATCH', `/orders/${o.id}/status`, shop.token, { status: 'CANCELLED' });
    expect(res.s).toBeGreaterThanOrEqual(400);
    expect(await stockOf(shop, counted)).toBe(3);
  });
});
