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
