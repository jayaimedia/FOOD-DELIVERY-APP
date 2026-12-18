import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { calculateDistance } from '../../utils/geo.js';
import { tellAdmins } from '../push/notify.js';

// The towns OORILO delivers to in the pilot. A place further than RADIUS_KM from every one is "coming soon".
// Change this list when a new town opens.
export const RADIUS_KM = 20;
export const AREAS = [
  { name: 'Bapatla', latitude: 15.9042, longitude: 80.4672 },
  { name: 'Chirala', latitude: 15.8238, longitude: 80.352 },
  { name: 'Ponnur', latitude: 16.07, longitude: 80.556 },
  { name: 'Repalle', latitude: 16.019, longitude: 80.829 },
  { name: 'Vinukonda', latitude: 16.05, longitude: 79.744 },
  { name: 'Addanki', latitude: 15.811, longitude: 79.974 },
  { name: 'Macherla', latitude: 16.478, longitude: 79.435 },
  { name: 'Piduguralla', latitude: 16.481, longitude: 79.889 },
];

export function nearestArea(latitude: number, longitude: number) {
  return AREAS.map((area) => ({ area, km: calculateDistance(latitude, longitude, area.latitude, area.longitude) }))
    .sort((a, b) => a.km - b.km)[0];
}

const attempt = z.object({
  name: z.string().trim().min(1).max(120),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
}).strict();

// One alert per place a day, so a person tapping again and again does not fill the admin's bell.
const told = new Map<string, number>();

const areaRoutes: FastifyPluginAsync = async (fastify: any) => {
  fastify.get('/service-areas', async () => ({ radiusKm: RADIUS_KM, areas: AREAS }));

  fastify.post('/service-areas/outside', {
    schema: z.object({ body: attempt }) as any,
    bodyLimit: 2 * 1024,
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
  }, async (request: any) => {
    const { name, latitude, longitude } = request.body;
    const { area, km } = nearestArea(latitude, longitude);
    // Someone inside the area cannot raise an alert.
    if (km <= RADIUS_KM) return { outside: false };
    const key = `${latitude.toFixed(1)},${longitude.toFixed(1)}`;
    const last = told.get(key) ?? 0;
    if (Date.now() - last > 24 * 60 * 60 * 1000) {
      told.set(key, Date.now());
      if (told.size > 5000) told.clear();
      void tellAdmins(fastify, 'Someone outside our area',
        `${name} (${latitude.toFixed(2)}, ${longitude.toFixed(2)}) is about ${Math.round(km)} km from ${area.name}. They were told we are coming soon.`);
    }
    return { outside: true };
  });
};

export default areaRoutes;
