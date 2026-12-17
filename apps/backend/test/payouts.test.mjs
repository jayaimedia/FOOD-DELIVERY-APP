import { describe, expect, it } from 'vitest';
import { adminToken, account, partner, customer, rider, product, order, ready, advance, call, ok } from './helpers/api.mjs';

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

describe('payout report', () => {
  it('is for the admin only and needs real dates', async () => {
    const admin = await adminToken();
    const path = `/admin/payouts?from=${today}&to=${today}`;
    expect((await call('GET', path, null)).s).toBe(401);
    const c = await account(admin, 'CUSTOMER');
    expect((await call('GET', path, c.token)).s).toBe(403);
    expect((await call('GET', '/admin/payouts?from=yesterday&to=today', admin)).s).toBe(400);
    const old = ok(await call('GET', '/admin/payouts?from=2000-01-01&to=2000-01-02', admin));
    expect(old).toMatchObject({ totals: { orders: 0, total: 0 }, stores: [], riders: [] });
  });

  it('adds up delivered orders and says who holds the cash', async () => {
    const admin = await adminToken();
    const [p, c, r] = [await partner(admin), await customer(admin), await rider(admin)];
    const item = await product(p, undefined, 100);
    const delivery = await order(c, item, 2);
    await ready(p, delivery.id);
    ok(await call('POST', `/rider/jobs/${delivery.id}/accept`, r.token));
    await advance(r.token, delivery.id, 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED');
    const pickup = await order(c, item, 1, 'PICKUP');
    await ready(p, pickup.id);
    await advance(p.token, pickup.id, 'DELIVERED');
    await order(c, item, 5); // not delivered, so not counted

    const report = ok(await call('GET', `/admin/payouts?from=${today}&to=${today}`, admin));
    // Delivery: 200 food + 30 delivery + 10 platform + 10 tax. Pickup: 100 + 5 + 5.
    expect(report.stores.find(s => s.id === p.store.id)).toMatchObject({ orders: 2, food: 300, deliveryFees: 30, platformFees: 15, tax: 15, total: 360, cash: 110, commission: 45, due: 255 });
    expect(report.riders.find(x => x.id === r.id)).toMatchObject({ orders: 1, cash: 250, deliveryFees: 30 });
  });
});
