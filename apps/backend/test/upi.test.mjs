import { describe, expect, it } from 'vitest';
import { adminToken, partner, customer, rider, product, order, ready, advance, call, ok } from './helpers/api.mjs';

describe('UPI at handover', () => {
  it('gives the rider a code for the exact amount and records how it was paid', async () => {
    const admin = await adminToken();
    const [p, c, r] = [await partner(admin), await customer(admin), await rider(admin)];
    const item = await product(p, undefined, 100);
    const setUpi = body => call('PUT', '/admin/payment', admin, body);
    ok(await setUpi({ upiId: '', payeeName: '' }));
    ok(await call('POST', '/cart', c.token, { productId: item.id, quantity: 1 }));
    expect((await call('POST', '/orders', c.token, { deliveryType: 'PICKUP', paymentMethod: 'UPI' })).s).toBe(400);
    expect((await call('PUT', '/admin/payment', c.token, { upiId: 'thief@bank', payeeName: 'Thief' })).s).toBe(403);
    expect((await setUpi({ upiId: 'not an id', payeeName: 'X Y' })).s).toBe(400);
    ok(await setUpi({ upiId: 'shop.test@okbank', payeeName: 'Test Payee' }));

    const placed = await order(c, item, 1, 'DELIVERY', { paymentMethod: 'UPI' });
    await ready(p, placed.id);
    ok(await call('POST', `/rider/jobs/${placed.id}/accept`, r.token));
    expect((await call('GET', `/payment/upi/${placed.id}`, c.token)).s).toBe(403);
    const code = ok(await call('GET', `/payment/upi/${placed.id}`, r.token));
    expect(code.link).toContain('upi://pay?pa=shop.test@okbank&pn=Test%20Payee');
    expect(code.link).toContain(`am=${placed.total.toFixed(2)}`);
    await advance(r.token, placed.id, 'PICKED_UP', 'IN_TRANSIT');
    expect((await call('PATCH', `/orders/${placed.id}/status`, r.token, { status: 'DELIVERED' })).s).toBe(400);
    const done = ok(await call('PATCH', `/orders/${placed.id}/status`, r.token, { status: 'DELIVERED', paidBy: 'CASH' }));
    expect(done).toMatchObject({ paymentMethod: 'CASH', paymentStatus: 'COMPLETED' });
    ok(await setUpi({ upiId: '', payeeName: '' }));
  });
});
