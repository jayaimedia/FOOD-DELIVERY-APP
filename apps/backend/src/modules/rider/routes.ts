import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

const ACTIVE = ['DRIVER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'];
const include = {
  items: { select: { name: true, quantity: true } },
  merchant: { select: { name: true, address: true, phone: true } },
};

const riderRoutes: FastifyPluginAsync = async (fastify: any) => {
  const guard = { preHandler: [fastify.requireDriver] };
  // A rider profile is created only by a super admin, so having one means approved.
  const profileOf = (userId: string) => fastify.prisma.driverProfile.findUnique({ where: { userId } });
  const refuse = (reply: any, message: string) =>
    reply.status(409).send({ statusCode: 409, error: 'Conflict', message });

  fastify.get('/me', guard, async (request: any) => {
    const profile = await profileOf(request.user.id);
    return { approved: !!profile, isOnline: !!profile?.isOnline };
  });

  fastify.patch('/online', { ...guard, schema: z.object({ body: z.object({ isOnline: z.boolean() }) }) as any },
    async (request: any, reply: any) => {
      if (!await profileOf(request.user.id)) return refuse(reply, 'Waiting for admin approval');
      const { isOnline } = request.body;
      await fastify.prisma.driverProfile.update({ where: { userId: request.user.id }, data: { isOnline, isAvailable: isOnline } });
      return { approved: true, isOnline };
    });

  // Open jobs show the drop area only; the full address comes after accepting.
  fastify.get('/jobs', guard, async (request: any) => {
    if (!(await profileOf(request.user.id))?.isOnline) return [];
    const orders = await fastify.prisma.order.findMany({
      where: { status: 'READY_FOR_PICKUP', deliveryType: 'DELIVERY', driverId: null },
      orderBy: { createdAt: 'asc' },
      include: { ...include, deliveryAddress: { select: { city: true, postalCode: true } } },
    });
    return orders;
  });

  fastify.get('/orders', guard, async (request: any) =>
    fastify.prisma.order.findMany({
      where: { driverId: request.user.id, status: { in: ACTIVE } },
      include: { ...include, deliveryAddress: true, customer: { select: { firstName: true, phone: true } } },
    }));

  fastify.post('/jobs/:id/accept', guard, async (request: any, reply: any) => {
    if (!(await profileOf(request.user.id))?.isOnline) return refuse(reply, 'Go online to accept jobs');
    const busy = await fastify.prisma.order.count({ where: { driverId: request.user.id, status: { in: ACTIVE } } });
    if (busy) return refuse(reply, 'Finish your current delivery first');

    // Conditional update: only one rider can win the same job.
    const claimed = await fastify.prisma.order.updateMany({
      where: { id: request.params.id, status: 'READY_FOR_PICKUP', deliveryType: 'DELIVERY', driverId: null },
      data: { driverId: request.user.id, status: 'DRIVER_ASSIGNED' },
    });
    if (!claimed.count) return refuse(reply, 'This job is no longer available');
    await fastify.prisma.orderStatusHistory.create({
      data: { orderId: request.params.id, status: 'DRIVER_ASSIGNED', changedBy: request.user.id },
    });
    return { accepted: true };
  });
};

export default riderRoutes;
