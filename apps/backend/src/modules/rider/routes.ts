import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { ACTIVE_DELIVERY as ACTIVE, claimJob } from '../order/claim.js';
import { orderChanged } from '../push/notify.js';
import { publish } from '../push/live.js';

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

  fastify.patch('/online', { ...guard, schema: z.object({ body: z.object({ isOnline: z.boolean(), latitude: z.number().min(-90).max(90).optional(), longitude: z.number().min(-180).max(180).optional() }) }) as any },
    async (request: any, reply: any) => {
      if (!await profileOf(request.user.id)) return refuse(reply, 'Waiting for admin approval');
      const { isOnline, latitude, longitude } = request.body;
      // Without a location, an old one is cleared rather than hiding jobs in the rider's present town.
      const where = latitude !== undefined && longitude !== undefined ? { currentLat: latitude, currentLng: longitude, lastLocationUpdate: new Date() } : { currentLat: null, currentLng: null };
      await fastify.prisma.driverProfile.update({ where: { userId: request.user.id }, data: { isOnline, isAvailable: isOnline, ...(isOnline && where) } });
      publish({ type: 'location' }, { roles: ['ADMIN'] });
      return { approved: true, isOnline };
    });

  // Open jobs show the drop area only; the full address comes after accepting.
  fastify.get('/jobs', guard, async (request: any) => {
    const profile = await profileOf(request.user.id);
    if (!profile?.isOnline) return [];
    // Stores within about 8 km of the rider; a rider who shared no location sees everything.
    const near = profile.currentLat != null && profile.currentLng != null
      ? { merchant: { latitude: { gte: profile.currentLat - 0.072, lte: profile.currentLat + 0.072 }, longitude: { gte: profile.currentLng - 0.075, lte: profile.currentLng + 0.075 } } } : {};
    const orders = await fastify.prisma.order.findMany({
      where: { status: 'READY_FOR_PICKUP', deliveryType: 'DELIVERY', driverId: null, ...near },
      orderBy: { createdAt: 'asc' },
      take: 30,
      select: {
        id: true, orderNumber: true, status: true, total: true, paymentMethod: true,
        ...include,
        deliveryAddress: { select: { city: true, postalCode: true } },
      },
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
    await claimJob(fastify.prisma, request.params.id, request.user.id, request.user.id);
    orderChanged(fastify, request.params.id);
    return { accepted: true };
  });
};

export default riderRoutes;
