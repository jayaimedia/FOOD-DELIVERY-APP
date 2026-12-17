import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { addDevice, isPushService, markRead, noticesFor, publicKey } from './notify.js';

const subscription = z.object({
  endpoint: z.string().max(600).refine(isPushService, 'unknown push service'),
  keys: z.object({ p256dh: z.string().min(80).max(100), auth: z.string().min(16).max(40) }),
});

const pushRoutes: FastifyPluginAsync = async (fastify: any) => {
  fastify.get('/notices', { preHandler: [fastify.authenticate] }, async (request: any) => noticesFor(request.user.id));

  fastify.post('/notices/read', { preHandler: [fastify.authenticate] }, async (request: any) => {
    markRead(request.user.id);
    return { read: true };
  });

  fastify.get('/push/key', { preHandler: [fastify.authenticate] }, async () => ({ key: publicKey() }));

  fastify.post('/push/subscribe', {
    preHandler: [fastify.authenticate],
    schema: z.object({ body: subscription }) as any,
    bodyLimit: 4 * 1024,
  }, async (request: any, reply: any) => {
    const { endpoint, keys } = request.body;
    addDevice({ userId: request.user.id, endpoint, keys });
    return reply.status(201).send({ subscribed: true });
  });
};

export default pushRoutes;
