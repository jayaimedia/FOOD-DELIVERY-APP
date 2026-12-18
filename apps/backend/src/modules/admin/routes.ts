import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { OFFER_PHOTOS } from '../coupons/discount.js';

const userSelect = {
  id: true, email: true, phone: true, firstName: true, lastName: true, role: true, status: true, createdAt: true,
  driverProfile: { select: { vehicleType: true, vehicleNumber: true } },
};

const adminRoutes: FastifyPluginAsync = async (fastify: any) => {
  const guard = { preHandler: [fastify.requireAdmin] };
  const withBody = (body: z.ZodTypeAny) => ({ ...guard, schema: z.object({ body }) as any });

  fastify.get('/overview', guard, async () => {
    const [users, stores, pendingStores, orders, delivered] = await Promise.all([
      fastify.prisma.user.count(),
      fastify.prisma.merchant.count({ where: { isActive: true } }),
      fastify.prisma.merchant.count({ where: { isActive: false } }),
      fastify.prisma.order.count(),
      fastify.prisma.order.aggregate({ where: { status: 'DELIVERED' }, _sum: { total: true } }),
    ]);
    return { users, stores, pendingStores, orders, deliveredValue: delivered._sum.total ?? 0 };
  });

  // Everything moving right now: active orders with their store, drop point and rider, plus online riders.
  const ACTIVE = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'DRIVER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'];
  fastify.get('/live', guard, async () => {
    const [orders, riders] = await Promise.all([
      fastify.prisma.order.findMany({
        where: { status: { in: ACTIVE } }, orderBy: { createdAt: 'desc' }, take: 200,
        select: {
          id: true, orderNumber: true, status: true, deliveryType: true, total: true, scheduledFor: true, createdAt: true,
          merchant: { select: { id: true, name: true, latitude: true, longitude: true } },
          customer: { select: { firstName: true } },
          deliveryAddress: { select: { latitude: true, longitude: true } },
          driver: { select: { id: true, firstName: true, lastName: true, phone: true, driverProfile: { select: { currentLat: true, currentLng: true, lastLocationUpdate: true, vehicleType: true, vehicleNumber: true } } } },
        },
      }),
      fastify.prisma.driverProfile.findMany({
        where: { isOnline: true },
        select: { currentLat: true, currentLng: true, lastLocationUpdate: true, vehicleType: true, vehicleNumber: true, user: { select: { id: true, firstName: true, lastName: true, phone: true } } },
      }),
    ]);
    const busy = new Set(orders.map((o: any) => o.driver?.id).filter(Boolean));
    return {
      at: new Date().toISOString(),
      orders: orders.map((o: any) => ({
        id: o.id, orderNumber: o.orderNumber, status: o.status, deliveryType: o.deliveryType, total: o.total, scheduledFor: o.scheduledFor, createdAt: o.createdAt,
        store: o.merchant, customer: o.customer.firstName,
        drop: o.deliveryType === 'DELIVERY' && o.deliveryAddress?.latitude ? { latitude: o.deliveryAddress.latitude, longitude: o.deliveryAddress.longitude } : null,
        rider: o.driver ? {
          id: o.driver.id, name: `${o.driver.firstName} ${o.driver.lastName}`, phone: o.driver.phone, vehicle: `${o.driver.driverProfile?.vehicleType ?? ''} ${o.driver.driverProfile?.vehicleNumber ?? ''}`.trim(),
          latitude: o.driver.driverProfile?.currentLat ?? null, longitude: o.driver.driverProfile?.currentLng ?? null, updatedAt: o.driver.driverProfile?.lastLocationUpdate ?? null,
        } : null,
      })),
      riders: riders.map((r: any) => ({
        id: r.user.id, name: `${r.user.firstName} ${r.user.lastName}`, phone: r.user.phone, vehicle: `${r.vehicleType} ${r.vehicleNumber}`,
        latitude: r.currentLat, longitude: r.currentLng, updatedAt: r.lastLocationUpdate, busy: busy.has(r.user.id),
      })),
    };
  });

  // Money from delivered orders between two Indian calendar days (both included).
  const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d => !Number.isNaN(Date.parse(d)));
  fastify.get('/payouts', { ...guard, schema: z.object({ query: z.object({ from: day, to: day }) }) as any }, async (request: any) => {
    const start = new Date(`${request.query.from}T00:00:00+05:30`);
    const end = new Date(new Date(`${request.query.to}T00:00:00+05:30`).getTime() + 24 * 60 * 60 * 1000);
    const range = { gte: start, lt: end };
    // The database adds up; only one row per store, rider and way of paying comes back.
    const groups = await fastify.prisma.order.groupBy({
      by: ['merchantId', 'driverId', 'deliveryType', 'paymentMethod'],
      where: { status: 'DELIVERED', OR: [{ actualDeliveryTime: range }, { actualDeliveryTime: null, createdAt: range }] },
      _count: { _all: true },
      _sum: { subtotal: true, deliveryFee: true, platformFee: true, tax: true, total: true, discount: true },
    });
    const ids = (key: string) => [...new Set(groups.map((g: any) => g[key]).filter(Boolean))];
    const [merchants, drivers] = await Promise.all([
      fastify.prisma.merchant.findMany({ where: { id: { in: ids('merchantId') } }, select: { id: true, name: true, commissionRate: true } }),
      fastify.prisma.user.findMany({ where: { id: { in: ids('driverId') } }, select: { id: true, firstName: true, lastName: true } }),
    ]);
    const merchantOf = new Map<string, any>(merchants.map((m: any) => [m.id, m]));
    const driverOf = new Map<string, any>(drivers.map((d: any) => [d.id, d]));
    const empty = () => ({ orders: 0, food: 0, deliveryFees: 0, platformFees: 0, tax: 0, total: 0, cash: 0, commission: 0, due: 0, discounts: 0, upi: 0 });
    const stores = new Map<string, any>(), riders = new Map<string, any>();
    const totals = empty();
    const add = (row: any, g: any, cash: boolean) => {
      const s = g._sum, food = s.subtotal ?? 0;
      row.orders += g._count._all; row.food += food; row.deliveryFees += s.deliveryFee ?? 0; row.platformFees += s.platformFee ?? 0;
      row.tax += s.tax ?? 0; row.total += s.total ?? 0; if (cash) row.cash += s.total ?? 0;
      // At the store's rate as it is now; food sales less commission is the store's share.
      const commission = Math.round(food * (merchantOf.get(g.merchantId)?.commissionRate ?? 0) * 100) / 100;
      row.commission += commission; row.due += food - commission; row.discounts += s.discount ?? 0;
      if (g.paymentMethod === 'UPI') row.upi += s.total ?? 0;
    };
    const rowFor = (map: Map<string, any>, id: string, name: string) => map.get(id) ?? map.set(id, { id, name, ...empty() }).get(id);
    for (const g of groups) {
      const cash = g.paymentMethod === 'CASH';
      const pickup = g.deliveryType === 'PICKUP';
      add(totals, g, cash);
      // A store holds cash only for orders the customer collected; riders hold the rest.
      add(rowFor(stores, g.merchantId, merchantOf.get(g.merchantId)?.name ?? 'Unknown store'), g, cash && pickup);
      const driver = g.driverId ? driverOf.get(g.driverId) : null;
      if (driver && !pickup) add(rowFor(riders, driver.id, `${driver.firstName} ${driver.lastName}`), g, cash);
    }
    const tidy = (row: any) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 100) / 100 : v]));
    const list = (map: Map<string, any>) => [...map.values()].map(tidy).sort((a: any, b: any) => b.total - a.total);
    return { totals: tidy(totals), stores: list(stores), riders: list(riders) };
  });

  // Search runs on the server, so every account can be found, however many there are.
  const listQuery = z.object({ q: z.string().trim().max(80).optional(), page: z.coerce.number().int().min(1).default(1) });
  fastify.get('/users', { ...guard, schema: z.object({ query: listQuery }) as any }, async (request: any) => {
    const { q, page } = request.query;
    // Every word must match somewhere, so "Ravi Kumar" finds first and last name.
    const where = q ? { AND: q.split(/\s+/).map((word: string) => ({ OR: ['firstName', 'lastName', 'email', 'phone', 'role', 'status']
      .map(field => ({ [field]: { contains: field === 'role' || field === 'status' ? word.toUpperCase() : word } })) })) } : {};
    const [data, total] = await Promise.all([
      fastify.prisma.user.findMany({ where, select: userSelect, orderBy: { createdAt: 'desc' }, skip: (page - 1) * 50, take: 50 }),
      fastify.prisma.user.count({ where }),
    ]);
    return { data, total };
  });

  const orderLine = { id: true, orderNumber: true, status: true, total: true, createdAt: true, merchant: { select: { name: true } }, customer: { select: { firstName: true } } };
  const missing = (reply: any) => reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Not found' });

  fastify.get('/coupons', guard, async () => {
    const [coupons, used] = await Promise.all([
      fastify.prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } }),
      fastify.prisma.order.groupBy({ by: ['couponCode'], where: { couponCode: { not: null }, status: { not: 'CANCELLED' } }, _count: true, _sum: { discount: true } }),
    ]);
    return coupons.map((c: any) => {
      const row = used.find((u: any) => u.couponCode === c.code);
      return { ...c, used: row?._count ?? 0, given: row?._sum.discount ?? 0 };
    });
  });

  fastify.post('/coupons', withBody(z.object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/, 'use 3 to 20 letters or digits'),
    percent: z.boolean(),
    value: z.number().positive().max(10000),
    maxDiscount: z.number().positive().max(10000).optional(),
    minSubtotal: z.number().min(0).max(100000).default(0),
    totalUses: z.number().int().positive().optional(),
    expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d => !Number.isNaN(Date.parse(d))).optional(),
    imageKey: z.enum(OFFER_PHOTOS).optional(),
  }).refine(c => !c.percent || c.value <= 90, { message: 'a percentage can be at most 90', path: ['value'] })), async (request: any, reply: any) => {
    const { expiresOn, ...coupon } = request.body;
    if (await fastify.prisma.coupon.findUnique({ where: { code: coupon.code } })) {
      return reply.status(409).send({ statusCode: 409, error: 'Conflict', message: 'That code already exists' });
    }
    // Valid to the end of that day in India.
    const expiresAt = expiresOn ? new Date(`${expiresOn}T23:59:59+05:30`) : null;
    return reply.status(201).send(await fastify.prisma.coupon.create({ data: { ...coupon, expiresAt } }));
  });

  fastify.patch('/coupons/:id', withBody(z.object({ isActive: z.boolean() })), async (request: any) =>
    fastify.prisma.coupon.update({ where: { id: request.params.id }, data: { isActive: request.body.isActive } }));

  fastify.get('/users/:id', guard, async (request: any, reply: any) => {
    const user = await fastify.prisma.user.findUnique({
      where: { id: request.params.id },
      select: { ...userSelect, addresses: { select: { id: true, street: true, city: true, postalCode: true } }, merchant: { select: { id: true, name: true } } },
    });
    if (!user) return missing(reply);
    const where = user.role === 'DRIVER' ? { driverId: user.id } : user.role === 'MERCHANT' ? { merchant: { userId: user.id } } : { customerId: user.id };
    const [orders, orderCount] = await Promise.all([
      fastify.prisma.order.findMany({ where, select: orderLine, orderBy: { createdAt: 'desc' }, take: 20 }),
      fastify.prisma.order.count({ where }),
    ]);
    return { ...user, orders, orderCount };
  });

  fastify.get('/merchants/:id', guard, async (request: any, reply: any) => {
    const store = await fastify.prisma.merchant.findUnique({
      where: { id: request.params.id },
      select: {
        id: true, name: true, description: true, address: true, phone: true, email: true, isActive: true, isOpen: true,
        opensAt: true, closesAt: true, deliveryFee: true, minOrderAmount: true, commissionRate: true, rating: true, reviewCount: true,
        user: { select: { id: true, firstName: true, lastName: true } },
        products: { select: { id: true, name: true, price: true, isAvailable: true }, orderBy: { name: 'asc' } },
      },
    });
    if (!store) return missing(reply);
    const where = { merchantId: store.id };
    const [orders, orderCount, delivered] = await Promise.all([
      fastify.prisma.order.findMany({ where, select: orderLine, orderBy: { createdAt: 'desc' }, take: 20 }),
      fastify.prisma.order.count({ where }),
      fastify.prisma.order.aggregate({ where: { ...where, status: 'DELIVERED' }, _sum: { subtotal: true } }),
    ]);
    return { ...store, orders, orderCount, foodSales: delivered._sum.subtotal ?? 0 };
  });

  fastify.patch('/users/:id/status', withBody(z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) })),
    async (request: any, reply: any) => {
      if (request.params.id === request.user.id) {
        return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'You cannot change your own status' });
      }
      const { status } = request.body;
      if (status === 'SUSPENDED') {
        await fastify.prisma.refreshToken.updateMany({ where: { userId: request.params.id, revokedAt: null }, data: { revokedAt: new Date() } });
        await fastify.prisma.driverProfile.updateMany({ where: { userId: request.params.id }, data: { isOnline: false, isAvailable: false } });
        // Their store stops taking orders until an admin approves it again.
        await fastify.prisma.merchant.updateMany({ where: { userId: request.params.id }, data: { isActive: false } });
      }
      return fastify.prisma.user.update({ where: { id: request.params.id }, data: { status }, select: userSelect });
    });

  fastify.get('/merchants', guard, async () =>
    fastify.prisma.merchant.findMany({
      select: { id: true, name: true, address: true, phone: true, isActive: true, isOpen: true, _count: { select: { products: true, orders: true } } },
      orderBy: { createdAt: 'desc' },
    }));

  fastify.patch('/merchants/:id', withBody(z.object({ isActive: z.boolean() })), async (request: any) =>
    fastify.prisma.merchant.update({ where: { id: request.params.id }, data: { isActive: request.body.isActive }, select: { id: true, isActive: true } }));

  fastify.post('/riders', withBody(z.object({
    userId: z.string().min(1),
    licenseNumber: z.string().min(4).max(30),
    vehicleType: z.enum(['BIKE', 'SCOOTER', 'CYCLE', 'CAR']),
    vehicleNumber: z.string().min(4).max(20),
  })), async (request: any, reply: any) => {
    const { userId, ...vehicle } = request.body;
    const user = await fastify.prisma.user.findUnique({ where: { id: userId } });
    if (user?.role !== 'DRIVER') {
      return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'That account is not a rider' });
    }
    await fastify.prisma.driverProfile.upsert({ where: { userId }, create: { userId, ...vehicle }, update: vehicle });
    return { approved: true };
  });
};

export default adminRoutes;
