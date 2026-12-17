import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

// Contact and franchise messages. Kept in a file beside the database, so no schema change is needed.
const MAX_KEPT = 2000;
const file = () => resolve(join(dirname((process.env.DATABASE_URL || 'file:./dev.db').replace(/^file:/, '').split('?')[0]), 'enquiries.json'));

const enquirySchema = z.object({
  kind: z.enum(['CONTACT', 'FRANCHISE']),
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^\+?[0-9 -]{7,20}$/, 'must be a phone number'),
  email: z.union([z.literal(''), z.string().trim().email().max(120)]).optional(),
  town: z.string().trim().max(80).optional(),
  message: z.string().trim().min(5).max(1500),
}).strict();

type Enquiry = z.infer<typeof enquirySchema> & { id: string; createdAt: string };

async function read(): Promise<Enquiry[]> {
  try {
    return JSON.parse(await readFile(file(), 'utf8'));
  } catch (error) {
    // Only a missing file means "none yet"; anything else must not be overwritten.
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

let saving: Promise<unknown> = Promise.resolve();

const enquiryRoutes: FastifyPluginAsync = async (fastify: any) => {
  fastify.post('/enquiries', {
    schema: z.object({ body: enquirySchema }) as any,
    bodyLimit: 8 * 1024,
    config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
  }, async (request: any, reply: any) => {
    const next = saving.catch(() => {}).then(async () => {
      const all = [{ ...request.body, id: randomUUID(), createdAt: new Date().toISOString() }, ...await read()].slice(0, MAX_KEPT);
      await mkdir(dirname(file()), { recursive: true });
      await writeFile(`${file()}.tmp`, JSON.stringify(all), { mode: 0o600 });
      await rename(`${file()}.tmp`, file());
    });
    saving = next;
    await next;
    return reply.status(201).send({ received: true });
  });

  fastify.get('/admin/enquiries', { preHandler: [fastify.requireAdmin] }, async () => read());
};

export default enquiryRoutes;
