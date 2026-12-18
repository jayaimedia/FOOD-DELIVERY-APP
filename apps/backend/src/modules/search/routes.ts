// Search suggestions while typing: stores, dishes and cuisines that match. Public, short, rate limited like the rest.
import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { isOpenNow } from '../../utils/hours.js';
import { calculateDistance } from '../../utils/geo.js';

const query = z.object({
  q: z.string().trim().min(1).max(40),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
}).strict();

const storeSelect = {
  id: true, name: true, description: true, cuisineTypes: true, rating: true, reviewCount: true, deliveryFee: true, minOrderAmount: true,
  estimatedPrepTime: true, coverImageUrl: true, logoUrl: true, opensAt: true, closesAt: true, isOpen: true, address: true,
  latitude: true, longitude: true, deliveryRadius: true,
} as const;

const searchRoutes: FastifyPluginAsync = async (fastify: any) => {
  fastify.get('/search/suggest', async (request: any, reply: any) => {
    const parsed = query.safeParse(request.query);
    if (!parsed.success) return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Type 1 to 40 characters' });
    const { q, latitude, longitude } = parsed.data;
    const near = (m: { latitude: number; longitude: number; deliveryRadius: number }) =>
      latitude === undefined || longitude === undefined || calculateDistance(latitude, longitude, m.latitude, m.longitude) <= Math.max(m.deliveryRadius, 5);
    const clean = ({ latitude: _a, longitude: _b, deliveryRadius: _c, cuisineTypes, ...m }: any) => {
      let cuisines: string[] = [];
      try { cuisines = JSON.parse(cuisineTypes); } catch { /* stored as plain text */ }
      return { ...m, cuisineTypes: cuisines, isOpen: isOpenNow(m) };
    };

    const [byName, byCuisine, dishes] = await Promise.all([
      fastify.prisma.merchant.findMany({ where: { isActive: true, name: { contains: q } }, select: storeSelect, orderBy: { rating: 'desc' }, take: 20 }),
      fastify.prisma.merchant.findMany({ where: { isActive: true, cuisineTypes: { contains: q } }, select: storeSelect, take: 40 }),
      fastify.prisma.product.findMany({
        where: { isAvailable: true, name: { contains: q }, merchant: { isActive: true } },
        select: { id: true, name: true, price: true, imageUrl: true, isVegetarian: true, merchant: { select: storeSelect } },
        orderBy: { name: 'asc' }, take: 30,
      }),
    ]);

    const stores = byName.filter(near).slice(0, 4).map(clean);
    // Cuisine names that contain what was typed, taken from the stores that serve them.
    const lower = q.toLowerCase();
    const cuisines = [...new Set(byCuisine.filter(near).flatMap((m: any) => { try { return JSON.parse(m.cuisineTypes) as string[]; } catch { return []; } }))]
      .filter((c) => String(c).toLowerCase().includes(lower)).slice(0, 3);
    const foods = dishes.filter((d: any) => near(d.merchant)).slice(0, 5)
      .map((d: any) => ({ id: d.id, name: d.name, price: d.price, imageUrl: d.imageUrl, isVegetarian: d.isVegetarian, store: clean(d.merchant) }));
    return { stores, dishes: foods, cuisines };
  });
};

export default searchRoutes;
