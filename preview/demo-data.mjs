// Demo data for the local test server only (DEMO=1). Never run it against the live database.
// Same numbers on every start: 11 stores in 5 towns, 20 customers, 5 riders and 1000 orders.
const TOWNS = [
  ['Bapatla', 15.9044, 80.4675, '522101'], ['Guntur', 16.3067, 80.4365, '522002'], ['Chirala', 15.8166, 80.3522, '523155'],
  ['Tenali', 16.2430, 80.6405, '522201'], ['Ponnur', 16.0711, 80.5501, '522124'],
];
// name, town, kind, menu (name, price, vegetarian)
const STORES = [
  ['Coastal Spice Kitchen', 0, 'Andhra', [['Chicken Biryani', 240], ['Fish Fry', 260], ['Veg Meals', 120, true], ['Gongura Chicken', 280]]],
  ['Sri Lakshmi Tiffins', 0, 'South Indian', [['Masala Dosa', 70, true], ['Idli (4)', 40, true], ['Pesarattu', 60, true], ['Filter Coffee', 30, true]]],
  ['Bapatla Fresh Mart', 0, 'Grocery', [['Sona Masoori Rice 5kg', 390, true], ['Toor Dal 1kg', 165, true], ['Milk 1L', 64, true], ['Tomatoes 1kg', 40, true]]],
  ['Guntur Mirchi House', 1, 'Andhra', [['Guntur Chicken Curry', 270], ['Mutton Fry', 360], ['Egg Biryani', 180], ['Curd Rice', 90, true]]],
  ['Dragon Bowl', 1, 'Chinese', [['Veg Noodles', 140, true], ['Chicken Fried Rice', 190], ['Gobi Manchurian', 150, true], ['Chilli Chicken', 220]]],
  ['Green Basket', 1, 'Grocery', [['Basmati Rice 1kg', 145, true], ['Sunflower Oil 1L', 150, true], ['Onions 1kg', 35, true], ['Eggs (12)', 90]]],
  ['Chirala Sea Food', 2, 'Seafood', [['Prawn Biryani', 320], ['Crab Curry', 340], ['Fish Pulusu', 250], ['Plain Rice', 60, true]]],
  ['Sweet Corner', 2, 'Bakery', [['Bread', 45, true], ['Ladoo 500g', 220, true], ['Veg Puff', 25, true], ['Chocolate Cake 500g', 380, true]]],
  ['Tenali Tandoor', 3, 'North Indian', [['Paneer Butter Masala', 210, true], ['Butter Naan', 45, true], ['Tandoori Chicken', 320], ['Dal Tadka', 140, true]]],
  ['Ponnur Juice Point', 4, 'Beverages', [['Mango Juice', 80, true], ['Sweet Lime Juice', 60, true], ['Lassi', 70, true], ['Fruit Salad', 110, true]]],
];
const FIRST = ['Ravi', 'Lakshmi', 'Suresh', 'Anjali', 'Kiran', 'Divya', 'Naresh', 'Swathi', 'Prasad', 'Meena'];

export async function addDemoData(prisma, passwordHash, hoursAlwaysOpen = true) {
  let seed = 7;
  const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const near = ([, lat, lng]) => ({ latitude: lat + (random(200) - 100) / 10000, longitude: lng + (random(200) - 100) / 10000 });
  let phone = 7000000000;
  const person = (email, firstName, lastName, role) => prisma.user.create({
    data: { email, firstName, lastName, role, phone: `+91${++phone}`, passwordHash, status: 'ACTIVE', emailVerified: true, phoneVerified: true },
  });
  const address = (userId, town, i) => prisma.address.create({
    data: { userId, street: `${10 + i} Main Road`, city: town[0], state: 'Andhra Pradesh', postalCode: town[3], ...near(town) },
  });

  await person('admin2@demo.local', 'Demo', 'Admin', 'ADMIN');

  const customers = [];
  const first = await prisma.user.findUnique({ where: { email: 'customer@quickcart.local' }, include: { addresses: true } });
  for (let i = 0; i < 20; i++) {
    const user = i === 0 ? first : await person(`customer${i + 1}@demo.local`, FIRST[i % 10], `Customer ${i + 1}`, 'CUSTOMER');
    customers.push({ id: user.id, town: i % 5, address: await address(user.id, TOWNS[i % 5], i) });
  }

  const riders = [];
  const driver = await prisma.user.findUnique({ where: { email: 'driver@quickcart.local' } });
  riders.push(driver.id);
  for (let i = 2; i <= 5; i++) {
    const user = await person(`rider${i}@demo.local`, FIRST[(i + 3) % 10], `Rider ${i}`, 'DRIVER');
    await prisma.driverProfile.create({ data: { userId: user.id, licenseNumber: `DEMO-LIC-${i}`, vehicleType: 'BIKE', vehicleNumber: `AP07DEMO${i}`, isOnline: false, isAvailable: true } });
    riders.push(user.id);
  }

  const stores = [];
  for (const [i, [name, townIndex, kind, menu]] of STORES.entries()) {
    const town = TOWNS[townIndex];
    // The grocery sign-in is the fixed default account; the others are numbered.
    const email = name === 'Bapatla Fresh Mart' ? 'grocery@quickcart.local' : `store${i + 1}@demo.local`;
    const owner = await person(email, FIRST[i % 10], 'Owner', 'MERCHANT');
    const store = await prisma.merchant.create({
      data: {
        userId: owner.id, name, description: `${kind} in ${town[0]} (demo)`, cuisineTypes: JSON.stringify([kind]),
        phone: owner.phone, email, address: `Market Road, ${town[0]}`, ...near(town), deliveryFee: 20 + (i % 3) * 10,
        minOrderAmount: 100, estimatedPrepTime: 20 + (i % 4) * 5,
        opensAt: hoursAlwaysOpen ? '00:00' : '08:00', closesAt: hoursAlwaysOpen ? '23:59' : '22:00',
      },
    });
    const products = [];
    for (const [dish, price, veg] of menu) {
      products.push(await prisma.product.create({ data: { merchantId: store.id, name: dish, price, isVegetarian: !!veg, allergens: '[]' } }));
    }
    stores.push({ id: store.id, town: townIndex, fee: store.deliveryFee, products });
  }
  const tasty = await prisma.merchant.findFirst({ where: { name: 'Tasty Bites' }, include: { products: true } });
  stores.push({ id: tasty.id, town: 0, fee: tasty.deliveryFee, products: tasty.products });

  const FLOW = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'DRIVER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'];
  const existing = await prisma.order.count();
  const orders = [], items = [], history = [];
  const now = Date.now();
  for (let i = existing; i < 1000; i++) {
    const id = `demo-order-${i}`;
    const customer = customers[random(customers.length)];
    const local = stores.filter((s) => s.town === customer.town);
    const store = local[random(local.length)];
    const pickup = random(5) === 0;
    // The newest 40 are still in progress; older ones are finished, a few cancelled.
    const recent = i >= 960;
    let status = recent ? FLOW[random(7)] : random(12) === 0 ? 'CANCELLED' : 'DELIVERED';
    if (pickup && ['DRIVER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(status)) status = 'READY_FOR_PICKUP';
    const createdAt = new Date(recent ? now - (1000 - i) * 60_000 : now - 3_600_000 - random(60 * 24 * 60) * 60_000);
    let subtotal = 0;
    for (let line = 0; line <= random(3); line++) {
      const product = store.products[(line + i) % store.products.length];
      const quantity = 1 + random(3);
      subtotal += product.price * quantity;
      items.push({ orderId: id, productId: product.id, name: product.name, price: product.price, quantity, createdAt });
    }
    const deliveryFee = pickup ? 0 : store.fee;
    const percent = Math.round(subtotal * 5) / 100;
    const carried = !pickup && ['DRIVER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'].includes(status);
    orders.push({
      id, orderNumber: `DEMO${String(i).padStart(6, '0')}`, customerId: customer.id, merchantId: store.id,
      driverId: carried ? riders[random(riders.length)] : null, deliveryAddressId: pickup ? null : customer.address.id,
      status, deliveryType: pickup ? 'PICKUP' : 'DELIVERY', subtotal, deliveryFee, platformFee: percent, tax: percent,
      total: Math.round((subtotal + deliveryFee + percent * 2) * 100) / 100,
      paymentMethod: 'CASH', paymentStatus: status === 'DELIVERED' ? 'COMPLETED' : 'PENDING', createdAt,
      actualDeliveryTime: status === 'DELIVERED' ? new Date(createdAt.getTime() + 35 * 60_000) : null,
      cancelledAt: status === 'CANCELLED' ? new Date(createdAt.getTime() + 5 * 60_000) : null,
    });
    history.push({ orderId: id, status: 'PENDING', createdAt });
    if (status !== 'PENDING') history.push({ orderId: id, status, createdAt: new Date(Math.min(now, createdAt.getTime() + 20 * 60_000)) });
  }
  await prisma.order.createMany({ data: orders });
  await prisma.orderItem.createMany({ data: items });
  await prisma.orderStatusHistory.createMany({ data: history });
  // Sample ratings on some delivered orders, so the demo shows stars with counts.
  const reviews = orders.filter((o) => o.status === 'DELIVERED' && random(3) === 0)
    .map((o) => ({ orderId: o.id, customerId: o.customerId, merchantId: o.merchantId, rating: 3 + random(3), images: '[]', createdAt: o.createdAt }));
  await prisma.review.createMany({ data: reviews });
  for (const store of stores) {
    const own = reviews.filter((r) => r.merchantId === store.id);
    if (own.length) await prisma.merchant.update({ where: { id: store.id }, data: { rating: own.reduce((sum, r) => sum + r.rating, 0) / own.length, reviewCount: own.length } });
  }
  console.log(`Demo data: ${stores.length} stores, ${customers.length} customers, ${riders.length} riders, ${await prisma.order.count()} orders`);
}
