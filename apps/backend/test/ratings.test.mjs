import { describe, expect, it } from 'vitest';
import { adminToken, advance, call, customer, ok, order, partner, product, ready, rider } from './helpers/api.mjs';

describe('ratings', () => {
  it('shows stars and a count on the store and the item after a delivered order is rated', async () => {
    const admin = await adminToken();
    const [p, c, r] = [await partner(admin), await customer(admin), await rider(admin)];
    const item = await product(p);
    const placed = await order(c, item, 2);
    await ready(p, placed.id);
    ok(await call('POST', `/rider/jobs/${placed.id}/accept`, r.token));
    await advance(r.token, placed.id, 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED');
    ok(await call('POST', `/orders/${placed.id}/rate`, c.token, { rating: 4 }));
    expect((await call('POST', `/orders/${placed.id}/rate`, c.token, { rating: 5 })).s).toBeGreaterThanOrEqual(400);
    expect(ok(await call('GET', `/merchants/${p.store.id}`))).toMatchObject({ rating: 4, reviewCount: 1 });
    expect(ok(await call('GET', `/merchants/${p.store.id}/products`)).data[0]).toMatchObject({ rating: 4, ratingCount: 1 });
  });

  it('keeps up to four extra photos on a dish', async () => {
    const admin = await adminToken();
    const p = await partner(admin);
    const item = await product(p);
    const links = [1, 2].map((n) => `https://example.test/${n}.jpg`);
    ok(await call('PATCH', `/merchant/me/products/${item.id}`, p.token, { moreImages: links }));
    expect(JSON.parse(ok(await call('GET', `/merchants/${p.store.id}/products`)).data[0].moreImages)).toEqual(links);
    expect((await call('PATCH', `/merchant/me/products/${item.id}`, p.token, { moreImages: Array(5).fill(links[0]) })).s).toBe(400);
  });
});
