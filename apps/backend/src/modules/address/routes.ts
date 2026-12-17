import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

const body = z.object({
  label: z.string().max(40).optional(),
  street: z.string().min(3).max(200),
  city: z.string().min(1).max(80),
  state: z.string().min(1).max(80),
  postalCode: z.string().regex(/^\d{6}$/, 'PIN code must be 6 digits'),
  // Required: the delivery radius check is meaningless without them.
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  instructions: z.string().max(300).optional(),
});

const addressRoutes: FastifyPluginAsync = async (fastify: any) => {
  const guard = { preHandler: [fastify.requireCustomer] };

  fastify.get('/', guard, async (request: any) =>
    fastify.prisma.address.findMany({ where: { userId: request.user.id }, orderBy: { createdAt: 'desc' } }));

  fastify.post('/', { ...guard, schema: z.object({ body }) as any }, async (request: any, reply: any) =>
    reply.status(201).send(await fastify.prisma.address.create({ data: { ...request.body, userId: request.user.id } })));
};

export default addressRoutes;
