import { readFileSync } from 'node:fs';
import { expect, inject } from 'vitest';

export const PASSWORD = 'SmokeTest123!';
export const AT = { latitude: 15.9046, longitude: 80.4675 };

// Each test file starts somewhere else, so files do not share one address and use up its sign-up limit.
let ip = Math.floor(Math.random() * 1_000_000);
const nextIp = () => { ip += 1; return `10.${(ip >> 16) & 255}.${(ip >> 8) & 255}.${ip & 255}`; };

export async function call(method, path, token, body, headers = {}) {
  const r = await fetch(inject('api') + path, {
    method,
    headers: {
      'X-Forwarded-For': nextIp(),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: body && JSON.stringify(body),
  });
  return { s: r.status, b: await r.json().catch(() => ({})) };
}

/** Asserts the status and returns the body; the body is shown when it is wrong. */
export function ok(response, status = 200) {
  expect(response.s, JSON.stringify(response.b).slice(0, 400)).toBe(status);
  return response.b;
}

export const login = async (email, password = PASSWORD) =>
  ok(await call('POST', '/auth/login', null, { email, password })).accessToken;

export const adminToken = () => login('admin@quickcart.local', 'admin123');

let seq = 0;
/** A signed-up and admin-activated account: { id, email, token, refreshToken }. */
export async function account(admin, role) {
  seq += 1;
  const email = `${role.toLowerCase()}-${Date.now().toString(36)}-${seq}@example.test`;
  const reg = ok(await call('POST', '/auth/register', null, { email, password: PASSWORD, firstName: role, lastName: 'T', role }), 201);
  ok(await call('PATCH', `/admin/users/${reg.user.id}/status`, admin, { status: 'ACTIVE' }));
  return { id: reg.user.id, email, token: reg.accessToken, refreshToken: reg.refreshToken };
}

export async function customer(admin) {
  const c = await account(admin, 'CUSTOMER');
  c.address = ok(await call('POST', '/addresses', c.token, { street: '1 Test St', city: 'Bapatla', state: 'AP', postalCode: '522101', ...AT }), 201);
  return c;
}

/** A partner with an approved, open store. */
export async function partner(admin) {
  const p = await account(admin, 'MERCHANT');
  p.store = ok(await call('POST', '/merchant', p.token, {
    name: 'Test Grocery', phone: '9000000002', email: `store-${p.email}`, address: 'Main Road', ...AT,
    cuisineTypes: ['Grocery'], deliveryFee: 30, opensAt: '00:00', closesAt: '23:59',
  }), 201);
  ok(await call('PATCH', `/admin/merchants/${p.store.id}`, admin, { isActive: true }));
  return p;
}

export const product = async (p, stockQuantity, price = 60) =>
  ok(await call('POST', '/merchant/me/products', p.token, { name: 'Rice 1kg', price, ...(stockQuantity !== undefined && { stockQuantity }) }));

export async function rider(admin) {
  const r = await account(admin, 'DRIVER');
  ok(await call('POST', '/admin/riders', admin, { userId: r.id, licenseNumber: `LIC-${r.id.slice(-10)}`, vehicleType: 'BIKE', vehicleNumber: 'AP07AB1234' }));
  ok(await call('PATCH', '/rider/online', r.token, { isOnline: true }));
  return r;
}

/** Puts `quantity` of an item in the customer's cart and places the order. */
export async function order(c, item, quantity = 1, deliveryType = 'DELIVERY', extra = {}) {
  ok(await call('POST', '/cart', c.token, { productId: item.id, quantity }));
  return ok(await call('POST', '/orders', c.token, {
    deliveryType, paymentMethod: 'CASH', ...(deliveryType === 'DELIVERY' && { deliveryAddressId: c.address.id }), ...extra,
  }), 201);
}

export async function advance(token, orderId, ...statuses) {
  for (const status of statuses) ok(await call('PATCH', `/orders/${orderId}/status`, token, { status }));
}

export const ready = (p, orderId) => advance(p.token, orderId, 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP');

export const stockOf = async (p, item) => ok(await call('GET', `/merchant/me/products/${item.id}`, p.token)).stockQuantity;

/** The verification code, which the server logs outside production. */
export async function emailCode(email) {
  const pattern = new RegExp(`OTP for EMAIL_VERIFICATION to ${email.replace(/\./g, '\\.')}: (\\d{6})`);
  for (let i = 0; i < 40; i++) {
    const code = readFileSync(inject('logFile'), 'utf8').replace(/\x1b\[[0-9;]*m/g, '').match(pattern)?.[1];
    if (code) return code;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No verification code logged for ${email}`);
}
