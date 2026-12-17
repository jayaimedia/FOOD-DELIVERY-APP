import { readFileSync } from 'node:fs';
const B = 'http://127.0.0.1:3999/api/v1';
let fail = 0;
async function call(method, path, token, body) {
  const r = await fetch(B + path, { method, headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
  return { s: r.status, b: await r.json().catch(() => ({})) };
}
const check = (name, r, want) => { const ok = r.s === want; if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', name, r.s, ok ? '' : JSON.stringify(r.b).slice(0, 300)); return r.b; };
const login = async (e, p) => (await call('POST', '/auth/login', null, { email: e, password: p })).b.accessToken;

const list = check('list merchants', await call('GET', '/merchants'), 200);
check('search', await call('GET', '/merchants?search=tasty'), 200);
const m = list.data[0].id;
check('menu', await call('GET', `/merchants/${m}/products?limit=50`), 200);
check('one product (seeded id)', await call('GET', `/merchants/${m}/products/prod-chicken-65`), 200);
check('categories', await call('GET', `/merchants/${m}/categories`), 200);

const reg = check('register', await call('POST', '/auth/register', null, { email: 'e2e@example.test', password: 'SmokeTest123!', firstName: 'E', lastName: 'T', phone: '9000000001' }), 201);
const t = reg.accessToken;
check('cart blocked before verify', await call('GET', '/cart', t), 403);
let code;
for (let i = 0; i < 40 && !code; i++) {
  code = readFileSync(process.argv[2], 'utf8').replace(/\x1b\[[0-9;]*m/g, '').match(/OTP for EMAIL_VERIFICATION to e2e@example\.test: (\d{6})/)?.[1];
  if (!code) await new Promise(r => setTimeout(r, 250));
}
check('wrong code refused', await call('POST', '/auth/verify-email', t, { token: code === '111111' ? '222222' : '111111' }), 400);
check('verify', await call('POST', '/auth/verify-email', t, { token: code }), 200);
check('add to cart', await call('POST', '/cart', t, { productId: 'prod-chicken-65', quantity: 3 }), 200);
check('view cart', await call('GET', '/cart', t), 200);
const o = check('pickup order', await call('POST', '/orders', t, { deliveryType: 'PICKUP', paymentMethod: 'CASH' }), 201);
check('order list', await call('GET', '/orders', t), 200);
check('order detail', await call('GET', `/orders/${o.id}`, t), 200);
check('tracking', await call('GET', `/orders/${o.id}/track`, t), 200);
check('stats', await call('GET', '/orders/stats/overview', t), 200);
const mt = await login('merchant@quickcart.local', 'merchant123');
check('merchant sees own order', await call('GET', `/orders/${o.id}`, mt), 200);
check('merchant confirms', await call('PATCH', `/orders/${o.id}/status`, mt, { status: 'CONFIRMED' }), 200);
check('merchant products', await call('GET', '/merchant/me/products', mt), 200);
check('customer cancels', await call('POST', `/orders/${o.id}/cancel`, t, { reason: 'test' }), 200);
check('other customer blocked', await call('GET', `/orders/${o.id}`, await login('customer@quickcart.local', 'customer123')), 403);

check('ADMIN signup refused', await call('POST', '/auth/register', null, { email: 'x@example.test', password: 'SmokeTest123!', firstName: 'X', lastName: 'Y', role: 'ADMIN' }), 400);
check('bad email refused', await call('POST', '/auth/register', null, { email: 'bad', password: '1', firstName: 'X', lastName: 'Y' }), 400);
check('negative quantity refused', await call('POST', '/cart', t, { productId: 'prod-chicken-65', quantity: -5 }), 400);
check('anonymous cart refused', await call('POST', '/cart', null, {}), 401);
console.log(fail ? `${fail} FAILED` : 'ALL PASSED');
