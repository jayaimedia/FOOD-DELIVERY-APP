// Order notices, listed inside the app and sent as browser notifications (standard Web Push; no outside
// account needed). Keys, devices and recent notices are in a file beside the database: no schema change.
import { randomUUID } from 'node:crypto';
import { publish } from './live.js';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import webpush from 'web-push';

export type Device = { userId: string; endpoint: string; keys: { p256dh: string; auth: string } };
type Notice = { id: string; userId: string; title: string; body: string; at: string; read: boolean };
type Store = { publicKey: string; privateKey: string; devices: Device[]; notices?: Notice[] };

const file = () => resolve(join(dirname((process.env.DATABASE_URL || 'file:./dev.db').replace(/^file:/, '').split('?')[0]), 'push.json'));

/** Only the browser makers' push services, so a sign-up cannot make the server call other addresses. */
export function isPushService(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && !url.port
      && /(^fcm\.googleapis\.com|\.push\.services\.mozilla\.com|\.push\.apple\.com|\.notify\.windows\.com)$/.test(url.hostname);
  } catch { return false; }
}

// Reads and writes are synchronous, so two requests cannot interleave.
// Read from disk once, as one server process owns the file and every open app asks every few seconds.
let cached: Store | undefined;

function load(): Store {
  if (cached) return cached;
  try {
    return (cached = JSON.parse(readFileSync(file(), 'utf8')) as Store);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    const fresh = { ...webpush.generateVAPIDKeys(), devices: [] };
    save(fresh);
    return fresh;
  }
}

function save(store: Store) {
  writeFileSync(`${file()}.tmp`, JSON.stringify(store), { mode: 0o600 });
  renameSync(`${file()}.tmp`, file());
  cached = store;
}

export const publicKey = () => load().publicKey;

/** A device belongs to whoever signed up on it last; each person keeps their newest five. */
export function addDevice(device: Device) {
  const store = load();
  const others = store.devices.filter(d => d.endpoint !== device.endpoint);
  const mine = others.filter(d => d.userId === device.userId).slice(-4);
  store.devices = [...others.filter(d => d.userId !== device.userId), ...mine, device].slice(-5000);
  save(store);
}

function removeDevice(endpoint: string) {
  const store = load();
  store.devices = store.devices.filter(d => d.endpoint !== endpoint);
  save(store);
}

export const noticesFor = (userId: string) => (load().notices ?? []).filter(n => n.userId === userId).slice(0, 30)
  .map(({ userId: _, ...notice }) => notice);

export function markRead(userId: string) {
  const store = load();
  for (const n of store.notices ?? []) if (n.userId === userId) n.read = true;
  save(store);
}

/** Newest first; old ones drop off. */
function keep(userIds: string[], title: string, body: string) {
  const store = load();
  const at = new Date().toISOString();
  store.notices = [...userIds.map(userId => ({ id: randomUUID(), userId, title, body, at, read: false })), ...store.notices ?? []].slice(0, 3000);
  publish({ type: 'notice' }, { users: userIds });
  save(store);
}

async function send(prisma: any, userIds: string[], title: string, body: string) {
  const active = new Set((await prisma.user.findMany({ where: { id: { in: userIds }, status: 'ACTIVE' }, select: { id: true } })).map((u: any) => u.id));
  keep([...active] as string[], title, body);
  const { publicKey, privateKey, devices } = load();
  await Promise.all(devices.filter(d => active.has(d.userId)).map(device =>
    webpush.sendNotification(device, JSON.stringify({ title, body }), {
      vapidDetails: { subject: process.env.FRONTEND_URL?.startsWith('https:') ? process.env.FRONTEND_URL : 'https://localhost', publicKey, privateKey },
      TTL: 60 * 60, timeout: 10_000,
    }).catch((error: any) => { if (error?.statusCode === 404 || error?.statusCode === 410) removeDevice(device.endpoint); })));
}

/** A notice for every admin, for things that are not about one order. Never fails the request that raised it. */
export async function tellAdmins(fastify: any, title: string, body: string) {
  try {
    const admins = (await fastify.prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true } })).map((a: any) => a.id);
    if (admins.length) await send(fastify.prisma, admins, title, body);
  } catch (error: any) { fastify.log.warn({ error: error.message }, 'Admin notice failed'); }
}

const CUSTOMER_NEWS: Record<string, string> = {
  CONFIRMED: 'The store accepted your order', PREPARING: 'Your order is being prepared',
  READY_FOR_PICKUP: 'Your order is ready', DRIVER_ASSIGNED: 'A delivery partner is assigned',
  IN_TRANSIT: 'Your order is on the way', DELIVERED: 'Your order is delivered', CANCELLED: 'Your order was cancelled',
};

/** Tells the people concerned that an order changed. Never delays or fails the request that changed it. */
export function orderChanged(fastify: any, orderId: string) {
  void (async () => {
    const prisma = fastify.prisma;
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { orderNumber: true, status: true, deliveryType: true, customerId: true, driverId: true, merchant: { select: { userId: true, name: true, latitude: true, longitude: true } } },
    });
    if (!order) return;
    // Live screens first: the people concerned refresh at once; riders see job lists change.
    publish({ type: 'order', orderId }, { users: [order.customerId, order.merchant.userId, order.driverId], roles: ['ADMIN'] });
    if (order.deliveryType === 'DELIVERY' && ['READY_FOR_PICKUP', 'DRIVER_ASSIGNED', 'CANCELLED'].includes(order.status)) publish({ type: 'jobs', orderId }, { roles: ['DRIVER'] });
    const number = `#${order.orderNumber.slice(-6)}`;
    const jobs: Promise<unknown>[] = [];
    const tell = (ids: string[], title: string, body: string) => ids.length && jobs.push(send(prisma, ids, title, body));
    const admins = order.status === 'PENDING' || order.status === 'CANCELLED'
      ? (await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true } })).map((a: any) => a.id) : [];
    if (order.status === 'PENDING') {
      tell([order.customerId], 'Order placed', `${order.merchant.name}, order ${number}. Waiting for the store to accept.`);
      tell([order.merchant.userId], 'New order', `Order ${number} is waiting for you to accept.`);
      tell(admins, 'New order', `${order.merchant.name}, order ${number}`);
    } else if (CUSTOMER_NEWS[order.status]) tell([order.customerId], CUSTOMER_NEWS[order.status], `${order.merchant.name}, order ${number}`);
    if (order.status === 'CANCELLED') tell(admins, 'Order cancelled', `${order.merchant.name}, order ${number}`);
    if (order.status === 'CANCELLED') tell([order.merchant.userId, ...(order.driverId ? [order.driverId] : [])], 'Order cancelled', `Order ${number} was cancelled.`);
    if (order.status === 'READY_FOR_PICKUP' && order.deliveryType === 'DELIVERY' && !order.driverId) {
      // The same area as the job list: about 8 km, plus riders who shared no location.
      const { latitude, longitude } = order.merchant;
      const riders = await prisma.driverProfile.findMany({
        where: { isOnline: true, isAvailable: true, OR: [{ currentLat: null }, { currentLat: { gte: latitude - 0.072, lte: latitude + 0.072 }, currentLng: { gte: longitude - 0.075, lte: longitude + 0.075 } }] },
        select: { userId: true },
      });
      tell(riders.map((r: any) => r.userId), 'New delivery job', `Pick up from ${order.merchant.name}.`);
    }
    await Promise.all(jobs);
  })().catch(error => fastify.log.warn({ error: error.message }, 'Order notification failed'));
}

/** Drops a deleted account's devices and notices. */
export function forgetUser(userId: string) {
  const store = load();
  store.devices = store.devices.filter(d => d.userId !== userId);
  store.notices = (store.notices ?? []).filter(n => n.userId !== userId);
  save(store);
}
