// Stock can never be oversold or returned twice. "BUG" numbers point into docs/SECURITY_REVIEW.md.
import { beforeAll, describe, it, expect } from 'vitest';
import { call, ok, adminToken, customer, partner, product, order, stockOf } from './helpers/api.mjs';

describe('stock limits', () => {
  let admin, shop, cust;
  const add = (c, item, quantity) => call('POST', '/cart', c.token, { productId: item.id, quantity });
  const checkout = (c) => call('POST', '/orders', c.token, { deliveryType: 'PICKUP', paymentMethod: 'CASH' });
  const ordersOf = async (c) => ok(await call('GET', '/orders', c.token)).data;

  beforeAll(async () => {
    admin = await adminToken();
    shop = await partner(admin);
  });

  it('refuses more than is in stock, in one step or several', async () => {
    cust = await customer(admin);
    const item = await product(shop, 3);
    ok(await add(cust, item, 4), 400);
    const cart = ok(await add(cust, item, 2));
    ok(await add(cust, item, 2), 400);
    ok(await call('PATCH', `/cart/${cart.items[0].id}`, cust.token, { quantity: 4 }), 400);
    ok(await add(cust, item, 0), 400);
    ok(await add(cust, item, 1.5), 400);
    ok(await add(cust, item, 100), 400);
  });

  it('sells the last units to only one of several customers', async () => {
    const item = await product(shop, 2);
    const buyers = [];
    for (let i = 0; i < 4; i++) {
      const c = await customer(admin);
      ok(await add(c, item, 2));
      buyers.push(c);
    }
    const results = await Promise.all(buyers.map(checkout));
    expect(results.filter((r) => r.s === 201)).toHaveLength(1);
    expect(results.filter((r) => r.s === 400)).toHaveLength(3);
    expect(await stockOf(shop, item)).toBe(0);
  });

  it('places nothing when one line of the order is short', async () => {
    const [plenty, last] = [await product(shop, 10), await product(shop, 1)];
    const [a, b] = [await customer(admin), await customer(admin)];
    ok(await add(a, plenty, 2));
    ok(await add(a, last, 1));
    await order(b, last, 1, 'PICKUP');
    ok(await checkout(a), 400);
    expect(await stockOf(shop, plenty)).toBe(10);
    expect(await ordersOf(a)).toHaveLength(0);
  });

  it('returns stock once, however many cancels arrive', async () => {
    const c = await customer(admin);
    const item = await product(shop, 5);
    const o = await order(c, item, 2, 'PICKUP');
    await Promise.all(Array.from({ length: 5 }, () => call('POST', `/orders/${o.id}/cancel`, c.token, { reason: 'x' })));
    expect(await stockOf(shop, item)).toBe(5);
  });

  it('BUG SEC-L3: cancelling a cancelled order is a 400, not a server error', async () => {
    const c = await customer(admin);
    const o = await order(c, await product(shop, 5), 1, 'PICKUP');
    ok(await call('POST', `/orders/${o.id}/cancel`, c.token, { reason: 'x' }));
    ok(await call('POST', `/orders/${o.id}/cancel`, c.token, { reason: 'again' }), 400);
  });

  it('BUG SEC-M8: a double-tapped checkout makes one order', async () => {
    const c = await customer(admin);
    const item = await product(shop, 20);
    ok(await add(c, item, 2));
    await Promise.all([checkout(c), checkout(c), checkout(c)]);
    expect(await ordersOf(c)).toHaveLength(1);
  });

  it('BUG SEC-H2: an item withdrawn after it was added cannot be ordered', async () => {
    const c = await customer(admin);
    const item = await product(shop, 5);
    ok(await add(c, item, 1));
    ok(await call('DELETE', `/merchant/me/products/${item.id}`, shop.token));
    ok(await checkout(c), 400);
  });

  it('BUG SEC-H2: a store that closed after items were added takes no order', async () => {
    const c = await customer(admin);
    const item = await product(shop, 5);
    ok(await add(c, item, 1));
    ok(await call('PATCH', '/merchant/me', shop.token, { isOpen: false }));
    const res = await checkout(c);
    ok(await call('PATCH', '/merchant/me', shop.token, { isOpen: true }));
    ok(res, 400);
  });

  it('refuses a negative stock count', async () => {
    ok(await call('POST', '/merchant/me/products', shop.token, { name: 'x', price: 1, stockQuantity: -1 }), 400);
  });
});
