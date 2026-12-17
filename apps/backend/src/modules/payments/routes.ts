import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { readUpi, writeUpi } from './upi.js';

const upiSchema = z.object({
  // Empty switches UPI off.
  upiId: z.string().trim().max(80).regex(/^$|^[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}$/, 'a UPI ID looks like name@bank'),
  payeeName: z.string().trim().max(50),
}).refine(v => !v.upiId || v.payeeName.length >= 2, { message: 'enter the name on the UPI account', path: ['payeeName'] });

const paymentRoutes: FastifyPluginAsync = async (fastify: any) => {
  fastify.get('/payment/options', async () => ({ upi: !!readUpi() }));

  fastify.get('/admin/payment', { preHandler: [fastify.requireAdmin] }, async () => readUpi() ?? { upiId: '', payeeName: '' });

  fastify.put('/admin/payment', { preHandler: [fastify.requireAdmin], schema: z.object({ body: upiSchema }) as any }, async (request: any) => {
    writeUpi(request.body);
    fastify.log.warn({ admin: request.user.id }, 'UPI ID for payments was changed');
    return request.body;
  });

  // What the QR code holds. Only whoever hands the order over can ask.
  fastify.get('/payment/upi/:orderId', { preHandler: [fastify.authenticate] }, async (request: any, reply: any) => {
    const refuse = (code: number, message: string) => reply.status(code).send({ statusCode: code, error: 'Error', message });
    const order = await fastify.prisma.order.findUnique({
      where: { id: request.params.orderId },
      select: { orderNumber: true, total: true, status: true, deliveryType: true, driverId: true, merchant: { select: { userId: true } } },
    });
    const mine = order && (order.deliveryType === 'PICKUP' ? order.merchant.userId : order.driverId) === request.user.id;
    if (!mine) return refuse(403, 'Not your order');
    const upi = readUpi();
    if (!upi) return refuse(400, 'UPI is not set up');
    if (['DELIVERED', 'CANCELLED', 'REFUNDED'].includes(order.status)) return refuse(400, 'This order is closed');
    const amount = order.total.toFixed(2);
    const query = new URLSearchParams({ pa: upi.upiId, pn: upi.payeeName, am: amount, cu: 'INR', tn: `Order ${order.orderNumber.slice(-6)}` });
    // Some UPI apps do not read "+" as a space, or "%40" as "@".
    return { ...upi, amount, link: `upi://pay?${query.toString().replaceAll('+', '%20').replaceAll('%40', '@')}` };
  });
};

export default paymentRoutes;
