import { describe, expect, it } from 'vitest';
import { adminToken, partner, customer, product, order, call, ok, PASSWORD } from './helpers/api.mjs';

describe('deleting an account', () => {
  it('needs the password, waits for open orders, then removes the details', async () => {
    const admin = await adminToken();
    const [p, c] = [await partner(admin), await customer(admin)];
    const placed = await order(c, await product(p, undefined, 100), 2);
    const remove = (who, password = PASSWORD) => call('POST', '/auth/me/delete', who, { password });
    expect((await remove(null)).s).toBe(401);
    expect((await remove(c.token, 'wrong-password')).s).toBe(400);
    expect((await remove(c.token)).s).toBe(400); // order still open
    expect((await remove(p.token)).s).toBe(400);
    ok(await call('PATCH', `/orders/${placed.id}/status`, c.token, { status: 'CANCELLED' }));
    ok(await remove(c.token));
    expect((await call('POST', '/auth/login', null, { email: c.email, password: PASSWORD })).s).toBeGreaterThanOrEqual(400);
    const gone = ok(await call('GET', `/admin/users/${c.id}`, admin));
    expect(gone).toMatchObject({ firstName: 'Deleted', phone: null, addresses: [], orderCount: 1 });
    ok(await remove(p.token));
    expect(ok(await call('GET', `/admin/merchants/${p.store.id}`, admin))).toMatchObject({ isActive: false, phone: '' });
  });
});
