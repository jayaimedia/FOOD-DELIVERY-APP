import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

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

  // Money from delivered orders between two Indian calendar days (both included).
  const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d => !Number.isNaN(Date.parse(d)));
  fastify.get('/payouts', { ...guard, schema: z.object({ query: z.object({ from: day, to: day }) }) as any }, async (request: any) => {
    const start = new Date(`${request.query.from}T00:00:00+05:30`);
    const end = new Date(new Date(`${request.query.to}T00:00:00+05:30`).getTime() + 24 * 60 * 60 * 1000);
    const range = { gte: start, lt: end };
    const orders = await fastify.prisma.order.findMany({
      where: { status: 'DELIVERED', OR: [{ actualDeliveryTime: range }, { actualDeliveryTime: null, createdAt: range }] },
      select: {
        subtotal: true, deliveryFee: true, platformFee: true, tax: true, total: true, deliveryType: true, paymentMethod: true,
        merchant: { select: { id: true, name: true, commissionRate: true } },
        driver: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    const empty = () => ({ orders: 0, food: 0, deliveryFees: 0, platformFees: 0, tax: 0, total: 0, cash: 0, commission: 0, due: 0 });
    const stores = new Map<string, any>(), riders = new Map<string, any>();
    const totals = empty();
    const add = (row: any, o: any, cash: boolean) => {
      row.orders += 1; row.food += o.subtotal; row.deliveryFees += o.deliveryFee; row.platformFees += o.platformFee;
      row.tax += o.tax; row.total += o.total; if (cash) row.cash += o.total;
      // At the store's rate as it is now; food sales less commission is the store's share.
      const commission = Math.round(o.subtotal * o.merchant.commissionRate * 100) / 100;
      row.commission += commission; row.due += o.subtotal - commission;
    };
    const rowFor = (map: Map<string, any>, id: string, name: string) => map.get(id) ?? map.set(id, { id, name, ...empty() }).get(id);
    for (const o of orders) {
      const cash = o.paymentMethod === 'CASH';
      const pickup = o.deliveryType === 'PICKUP';
      add(totals, o, cash);
      // A store holds cash only for orders the customer collected; riders hold the rest.
      add(rowFor(stores, o.merchant.id, o.merchant.name), o, cash && pickup);
      if (o.driver && !pickup) add(rowFor(riders, o.driver.id, `${o.driver.firstName} ${o.driver.lastName}`), o, cash);
    }
    const tidy = (row: any) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 100) / 100 : v]));
    const list = (map: Map<string, any>) => [...map.values()].map(tidy).sort((a: any, b: any) => b.total - a.total);
    return { totals: tidy(totals), stores: list(stores), riders: list(riders) };
  });

  fastify.get('/users', guard, async () =>
    fastify.prisma.user.findMany({ select: userSelect, orderBy: { createdAt: 'desc' }, take: 200 }));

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
