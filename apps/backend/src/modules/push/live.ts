// Live updates: a signed-in page keeps one stream open and is told when something it shows has changed.
// Events carry no private data, only what changed ("order", "location", "notice", "jobs") and an order id;
// the page then asks the normal, permission-checked endpoints for the details.
import { FastifyPluginAsync } from 'fastify';
import { randomUUID } from 'node:crypto';

type Client = { id: string; userId: string; role: string; write: (chunk: string) => boolean };
const clients = new Map<string, Client>();
const MAX_PER_USER = 5;

export type LiveEvent = { type: 'order' | 'location' | 'notice' | 'jobs'; orderId?: string };

/** Sends to the listed users and/or everyone connected with the listed roles. Never throws. */
export function publish(event: LiveEvent, to: { users?: (string | null | undefined)[]; roles?: string[] }) {
  const users = new Set((to.users ?? []).filter(Boolean) as string[]);
  const roles = new Set(to.roles ?? []);
  const text = `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
  for (const client of clients.values()) {
    if (!users.has(client.userId) && !roles.has(client.role)) continue;
    try { client.write(text); } catch { clients.delete(client.id); }
  }
}

export const liveClients = () => clients.size;

const liveRoutes: FastifyPluginAsync = async (fastify: any) => {
  fastify.get('/events', { preHandler: [fastify.authenticate] }, (request: any, reply: any) => {
    const { id: userId, role } = request.user;
    // A user may have a few open pages; the oldest is dropped beyond that.
    const mine = [...clients.values()].filter(c => c.userId === userId);
    while (mine.length >= MAX_PER_USER) { const old = mine.shift()!; clients.delete(old.id); try { old.write('event: bye\ndata: {}\n\n'); } catch { /* closed */ } }

    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
    });
    res.write('retry: 4000\nevent: ready\ndata: {}\n\n');

    const id = randomUUID();
    clients.set(id, { id, userId, role, write: chunk => res.write(chunk) });
    // A comment every 25 seconds keeps phones and proxies from closing an idle stream.
    const beat = setInterval(() => { try { res.write(': ping\n\n'); } catch { /* closed */ } }, 25000);
    const done = () => { clearInterval(beat); clients.delete(id); };
    request.raw.on('close', done);
    res.on('error', done);
  });
};

export default liveRoutes;
