import { describe, expect, it } from 'vitest';
import { adminToken, partner, customer, product, call, ok } from './helpers/api.mjs';

describe('offer codes', () => {
  it('takes money off once per customer, and gives the use back on cancel', async () => {
    const admin = await adminToken();
    const [p, c] = [await partner(admin), await customer(admin)];
    const item = await product(p, undefined, 100);
    const code = `SAVE${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
    ok(await call('POST', '/admin/coupons', admin, { code, percent: true, value: 50, maxDiscount: 60, minSubtotal: 150 }), 201);
    expect((await call('POST', '/admin/coupons', c.token, { code: 'HACK', percent: false, value: 1 })).s).toBe(403);
    expect((await call('POST', '/admin/coupons', admin, { code: 'TOOBIG', percent: true, value: 100 })).s).toBe(400);

    const basket = quantity => call('POST', '/cart', c.token, { productId: item.id, quantity });
    const place = () => call('POST', '/orders', c.token, { deliveryType: 'PICKUP', paymentMethod: 'CASH', couponCode: code.toLowerCase() });
    ok(await basket(1));
    expect((await place()).s).toBe(400); // below the minimum
    ok(await basket(1));
    expect(ok(await call('POST', '/orders/coupon', c.token, { code }))).toEqual({ code, discount: 60 });
    // 200 food + 10 platform + 10 tax - 60
    const first = ok(await place(), 201);
    expect(first).toMatchObject({ discount: 60, total: 160, couponCode: code });
    ok(await basket(2));
    expect((await place()).s).toBe(400); // already used
    ok(await call('PATCH', `/orders/${first.id}/status`, c.token, { status: 'CANCELLED' }));
    expect(ok(await place(), 201).total).toBe(160);
  });

  it('shows an offer with a saved photo on the public list, and only then', async () => {
    const admin = await adminToken();
    const mark = Date.now().toString(36).toUpperCase();
    const [withPhoto, without] = [`PIC${mark}`.slice(0, 20), `NOPIC${mark}`.slice(0, 20)];
    ok(await call('POST', '/admin/coupons', admin, { code: withPhoto, percent: true, value: 10, imageKey: 'offer-fruit' }), 201);
    ok(await call('POST', '/admin/coupons', admin, { code: without, percent: true, value: 10 }), 201);
    expect((await call('POST', '/admin/coupons', admin, { code: `BAD${mark}`.slice(0, 20), percent: true, value: 10, imageKey: '../secret' })).s).toBe(400);
    const list = ok(await call('GET', '/offers', undefined));
    const mine = list.find(o => o.code === withPhoto);
    expect(mine).toEqual({ code: withPhoto, percent: true, value: 10, maxDiscount: null, minSubtotal: 0, imageKey: 'offer-fruit' });
    expect(list.some(o => o.code === without)).toBe(false);
  });
});
