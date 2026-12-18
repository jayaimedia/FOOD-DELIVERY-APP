import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { brandSchema, readBrand, writeBrand } from './brand.js';

const configRoutes: FastifyPluginAsync = async (fastify: any) => {
  fastify.get('/config', async (_request: any, reply: any) => {
    reply.header('Cache-Control', 'no-cache');
    return readBrand((error) => fastify.log.error(error, 'brand.json is unreadable; serving defaults'));
  });

  // Offers with a photo, for the home banner. Only what a customer may see: no limits, uses or amounts given.
  fastify.get('/offers', async (_request: any, reply: any) => {
    reply.header('Cache-Control', 'public, max-age=60');
    const coupons = await fastify.prisma.coupon.findMany({
      where: { isActive: true, imageKey: { not: null }, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      orderBy: { createdAt: 'desc' }, take: 5,
    });
    return coupons.map((c: any) => ({ code: c.code, percent: c.percent, value: c.value, maxDiscount: c.maxDiscount, minSubtotal: c.minSubtotal, imageKey: c.imageKey }));
  });

  fastify.put('/admin/config', {
    preHandler: [fastify.requireAdmin],
    bodyLimit: 400 * 1024, // room for a 200 KB logo in base64
    schema: z.object({ body: brandSchema }) as any,
  }, async (request: any) => {
    await writeBrand(request.body);
    return request.body;
  });
};

export default configRoutes;
