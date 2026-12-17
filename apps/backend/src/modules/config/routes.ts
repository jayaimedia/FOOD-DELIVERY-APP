import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { brandSchema, readBrand, writeBrand } from './brand.js';

const configRoutes: FastifyPluginAsync = async (fastify: any) => {
  fastify.get('/config', async (_request: any, reply: any) => {
    reply.header('Cache-Control', 'no-cache');
    return readBrand((error) => fastify.log.error(error, 'brand.json is unreadable; serving defaults'));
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
