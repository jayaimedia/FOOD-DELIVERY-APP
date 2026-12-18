// Admin, partner, rider and customer through one delivery and two collections. Steps run in order.
import { describe, it, expect } from 'vitest';
import { call, ok, adminToken, login, order, advance, stockOf, AT, PASSWORD } from './helpers/api.mjs';

describe('four roles', () => {
  let admin, cust, part, ride, c, p, r, store, item, addr, first, third;
  const signup = async (email, role) =>
    ok(await call('POST', '/auth/register', null, { email, password: PASSWORD, firstName: role, lastName: 'T', role }), 201);

  it('signs three users up and the admin activates them', async () => {
    admin = await adminToken();
    cust = await signup('c@example.test', 'CUSTOMER');
    part = await signup('p@example.test', 'MERCHANT');
    ride = await signup('r@example.test', 'DRIVER');
    for (const u of [cust, part, ride]) ok(await call('PATCH', `/admin/users/${u.user.id}/status`, admin, { status: 'ACTIVE' }));
    [c, p, r] = [cust.accessToken, part.accessToken, ride.accessToken];
    ok(await call('GET', '/admin/users', c), 403);
    ok(await call('GET', '/admin/overview', admin));
    ok(await call('GET', '/admin/users', admin));
    expect(await login('c@example.test')).toBeTruthy();
  });

  it('creates a store that waits for approval', async () => {
    store = ok(await call('POST', '/merchant', p, { name: 'E2E Grocery', phone: '9000000002', email: 's@example.test', address: 'Main Road', ...AT, cuisineTypes: ['Grocery'], deliveryFee: 30, opensAt: '00:00', closesAt: '23:59' }), 201);
    expect(store.isActive).toBe(false);
    item = ok(await call('POST', '/merchant/me/products', p, { name: 'Rice 1kg', price: 60, stockQuantity: 5 }));
    ok(await call('GET', '/merchant/me/products?limit=50', p));
    ok(await call('POST', '/cart', c, { productId: item.id, quantity: 1 }), 400);
    ok(await call('GET', '/admin/merchants', admin));
    ok(await call('PATCH', `/admin/merchants/${store.id}`, admin, { isActive: true }));
  });

  it('takes a delivery order and reserves stock', async () => {
    addr = ok(await call('POST', '/addresses', c, { street: '1 Test St', city: 'Bapatla', state: 'AP', postalCode: '522101', ...AT }), 201);
    ok(await call('GET', '/addresses', c));
    first = await order({ token: c, address: addr }, item, 2);
    expect(await stockOf({ token: p }, item)).toBe(3);
    // The admin's live feed shows it, with the drop point and no rider yet; others cannot read it.
    const live = ok(await call('GET', '/admin/live', admin));
    const seen = live.orders.find((o) => o.id === first.id);
    expect(seen).toMatchObject({ status: 'PENDING', rider: null });
    expect(seen.drop).toBeTruthy();
    expect(Array.isArray(live.riders)).toBe(true);
    ok(await call('GET', '/admin/live', c), 403);
  });

  it('needs an approved rider', async () => {
    ok(await call('PATCH', '/rider/online', r, { isOnline: true }), 409);
    ok(await call('POST', '/admin/riders', admin, { userId: ride.user.id, licenseNumber: 'LIC12345', vehicleType: 'BIKE', vehicleNumber: 'AP07AB1234' }));
    ok(await call('PATCH', '/rider/online', r, { isOnline: true }));
  });

  it('delivers the order and records cash as paid', async () => {
    await advance(p, first.id, 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP');
    expect(ok(await call('GET', '/rider/jobs', r)).some((j) => j.id === first.id)).toBe(true);
    ok(await call('POST', `/rider/jobs/${first.id}/accept`, r));
    ok(await call('POST', `/rider/jobs/${first.id}/accept`, r), 409);
    expect(ok(await call('GET', '/rider/orders', r))).toHaveLength(1);
    await advance(r, first.id, 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED');
    expect(ok(await call('GET', `/orders/${first.id}`, c)).paymentStatus).toBe('COMPLETED');
  });

  it('returns stock when a collection order is cancelled', async () => {
    const second = await order({ token: c }, item, 3, 'PICKUP');
    expect(await stockOf({ token: p }, item)).toBe(0);
    ok(await call('POST', `/orders/${second.id}/cancel`, c, { reason: 'x' }));
    expect(await stockOf({ token: p }, item)).toBe(3);
  });

  it('lets the store hand over a collection order', async () => {
    third = await order({ token: c }, item, 1, 'PICKUP');
    await advance(p, third.id, 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'DELIVERED');
  });

  it('blocks a suspended customer', async () => {
    ok(await call('PATCH', `/admin/users/${cust.user.id}/status`, admin, { status: 'SUSPENDED' }));
    ok(await call('GET', '/cart', c), 403);
  });
});
