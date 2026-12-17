import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

const MAX_BYTES = 1024 * 1024;
const NAME = /^[a-f0-9]{32}\.jpg$/;

// Photos sit next to the database, so they are on the same data volume.
const folder = () => resolve(process.env.UPLOAD_DIR
  || join(dirname((process.env.DATABASE_URL || 'file:./dev.db').replace(/^file:/, '').split('?')[0]), 'uploads'));

const uploadRoutes: FastifyPluginAsync = async (fastify) => {
  // The apps shrink photos to JPEG before sending them.
  fastify.post('/merchant/me/photos', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
    schema: z.object({ body: z.object({ data: z.string().min(1).max(Math.ceil(MAX_BYTES * 4 / 3) + 4) }) }),
    bodyLimit: 2 * MAX_BYTES,
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
  }, async (request: any, reply: any) => {
    const bytes = Buffer.from(request.body.data, 'base64');
    if (bytes.length > MAX_BYTES || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
      return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Send a JPEG photo smaller than 1 MB' });
    }
    const name = `${randomBytes(16).toString('hex')}.jpg`;
    await mkdir(folder(), { recursive: true });
    await writeFile(join(folder(), name), bytes);
    return reply.status(201).send({ url: `/api/v1/uploads/${name}` });
  });

  fastify.get('/uploads/:name', async (request: any, reply: any) => {
    const { name } = request.params;
    const path = join(folder(), name);
    if (!NAME.test(name) || !(await stat(path).catch(() => null))) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Photo not found' });
    }
    return reply
      .header('Content-Type', 'image/jpeg')
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .header('Cross-Origin-Resource-Policy', 'cross-origin')
      .send(createReadStream(path));
  });
};

export default uploadRoutes;
