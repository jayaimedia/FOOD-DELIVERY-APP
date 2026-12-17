const B = 'http://127.0.0.1:3999/api/v1';
let fail = 0, n = 0;
async function call(method, path, token, body) {
  const r = await fetch(B + path, { method, headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
  return { s: r.status, b: await r.json().catch(() => ({})) };
}
const check = (name, r, want) => { n++; if (r.s !== want) { fail++; console.log('FAIL', name, r.s, JSON.stringify(r.b).slice(0, 300)); } return r.b; };
const must = (name, ok) => { n++; if (!ok) { fail++; console.log('FAIL', name); } };
const pw = 'SmokeTest123!';
const signup = async (email, role) => check(`register ${role}`, await call('POST', '/auth/register', null, { email, password: pw, firstName: role, lastName: 'T', role }), 201);
const login = async (email, password) => (await call('POST', '/auth/login', null, { email, password })).b.accessToken;

const admin = await login('admin@quickcart.local', 'admin123');
const cust = await signup('c@example.test', 'CUSTOMER');
const part = await signup('p@example.test', 'MERCHANT');
const ride = await signup('r@example.test', 'DRIVER');
for (const u of [cust, part, ride]) check('admin activates', await call('PATCH', `/admin/users/${u.user.id}/status`, admin, { status: 'ACTIVE' }), 200);
const c = cust.accessToken, p = part.accessToken, r = ride.accessToken;
check('customer blocked from admin', await call('GET', '/admin/users', c), 403);
check('overview', await call('GET', '/admin/overview', admin), 200);
check('users', await call('GET', '/admin/users', admin), 200);

const at = { latitude: 15.9046, longitude: 80.4675 };
const store = check('create store', await call('POST', '/merchant', p, { name: 'E2E Grocery', phone: '9000000002', email: 's@example.test', address: 'Main Road', ...at, cuisineTypes: ['Grocery'], deliveryFee: 30, opensAt: '09:00', closesAt: '22:00' }), 201);
must('new store awaits approval', store.isActive === false);
const item = check('add item', await call('POST', '/merchant/me/products', p, { name: 'Rice 1kg', price: 60, stockQuantity: 5 }), 200);
check('partner menu', await call('GET', '/merchant/me/products?limit=50', p), 200);
check('unapproved store not orderable', await call('POST', '/cart', c, { productId: item.id, quantity: 1 }), 400);
check('admin stores', await call('GET', '/admin/merchants', admin), 200);
check('approve store', await call('PATCH', `/admin/merchants/${store.id}`, admin, { isActive: true }), 200);

const addr = check('add address', await call('POST', '/addresses', c, { street: '1 Test St', city: 'Bapatla', state: 'AP', postalCode: '522101', ...at }), 201);
check('list addresses', await call('GET', '/addresses', c), 200);
check('add to cart', await call('POST', '/cart', c, { productId: item.id, quantity: 2 }), 200);
const order = check('delivery order', await call('POST', '/orders', c, { deliveryType: 'DELIVERY', deliveryAddressId: addr.id, paymentMethod: 'CASH' }), 201);
const stock = async () => (await call('GET', `/merchant/me/products/${item.id}`, p)).b.stockQuantity;
must('stock reserved', await stock() === 3);

check('unapproved rider cannot go online', await call('PATCH', '/rider/online', r, { isOnline: true }), 409);
check('approve rider', await call('POST', '/admin/riders', admin, { userId: ride.user.id, licenseNumber: 'LIC12345', vehicleType: 'BIKE', vehicleNumber: 'AP07AB1234' }), 200);
check('online', await call('PATCH', '/rider/online', r, { isOnline: true }), 200);
for (const status of ['CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP']) check(status, await call('PATCH', `/orders/${order.id}/status`, p, { status }), 200);
must('job listed', (check('jobs', await call('GET', '/rider/jobs', r), 200)).some(j => j.id === order.id));
check('accept', await call('POST', `/rider/jobs/${order.id}/accept`, r), 200);
check('accept twice', await call('POST', `/rider/jobs/${order.id}/accept`, r), 409);
must('rider sees active job', check('rider orders', await call('GET', '/rider/orders', r), 200).length === 1);
for (const status of ['PICKED_UP', 'IN_TRANSIT', 'DELIVERED']) check(status, await call('PATCH', `/orders/${order.id}/status`, r, { status }), 200);
must('delivered and paid', (await call('GET', `/orders/${order.id}`, c)).b.paymentStatus === 'COMPLETED');

await call('POST', '/cart', c, { productId: item.id, quantity: 3 });
const second = check('pickup order', await call('POST', '/orders', c, { deliveryType: 'PICKUP', paymentMethod: 'CASH' }), 201);
must('stock empty', await stock() === 0);
check('cancel', await call('POST', `/orders/${second.id}/cancel`, c, { reason: 'x' }), 200);
must('stock returned', await stock() === 3);
await call('POST', '/cart', c, { productId: item.id, quantity: 1 });
const third = check('pickup again', await call('POST', '/orders', c, { deliveryType: 'PICKUP', paymentMethod: 'CASH' }), 201);
for (const status of ['CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'DELIVERED']) check('handover ' + status, await call('PATCH', `/orders/${third.id}/status`, p, { status }), 200);

check('suspend', await call('PATCH', `/admin/users/${cust.user.id}/status`, admin, { status: 'SUSPENDED' }), 200);
check('suspended blocked', await call('GET', '/cart', c), 403);
console.log(`${n - fail}/${n} passed`);
