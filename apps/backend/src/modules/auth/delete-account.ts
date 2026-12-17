// Deleting an account. Orders stay as business records, with the person's details taken off them.
import type { FastifyPluginAsync } from 'fastify';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { forgetUser } from '../push/notify.js';
import { googlePerson } from './google.js';

const OPEN = { notIn: ['DELIVERED', 'CANCELLED', 'REFUNDED'] };

const deleteAccountRoutes: FastifyPluginAsync = async (fastify: any) => {
  fastify.post('/auth/me/delete', {
    preHandler: [fastify.authenticate],
    // Someone who signed up with Google has no password, and proves who they are with Google again.
    schema: z.object({ body: z.object({ password: z.string().min(1).max(200).optional(), credential: z.string().min(1).max(4096).optional() }) }) as any,
    config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
  }, async (request: any, reply: any) => {
    const refuse = (message: string) => reply.status(400).send({ statusCode: 400, error: 'Bad Request', message });
    const db = fastify.prisma;
    const id = request.user.id;
    const user = await db.user.findUnique({ where: { id }, include: { merchant: { select: { id: true } } } });
    const { password, credential } = request.body;
    const proven = !!user && (credential ? (await googlePerson(credential))?.email === user.email.toLowerCase() : await bcrypt.compare(password ?? '', user.passwordHash));
    if (!proven) return refuse(credential ? 'That is not the Google account on this sign-in' : 'That password is not correct');
    if (user.role === 'ADMIN') return refuse('An admin account cannot be deleted here');
    const open = await db.order.count({ where: { status: OPEN, OR: [{ customerId: id }, { driverId: id }, ...(user.merchant ? [{ merchantId: user.merchant.id }] : [])] } });
    if (open) return refuse('You have an order in progress. Delete your account after it is finished.');

    await db.$transaction([
      db.address.deleteMany({ where: { userId: id } }),
      db.cart.deleteMany({ where: { userId: id } }),
      db.refreshToken.deleteMany({ where: { userId: id } }),
      db.otpCode.deleteMany({ where: { userId: id } }),
      db.notification.deleteMany({ where: { userId: id } }),
      db.favorite.deleteMany({ where: { userId: id } }),
      db.paymentMethodModel.deleteMany({ where: { userId: id } }),
      db.driverLocationUpdate.deleteMany({ where: { order: { driverId: id } } }),
      db.driverProfile.deleteMany({ where: { userId: id } }),
      db.order.updateMany({ where: { customerId: id }, data: { notes: null } }),
      db.review.updateMany({ where: { customerId: id }, data: { comment: null, images: '[]' } }),
      db.merchant.updateMany({ where: { userId: id }, data: { isActive: false, isOpen: false, phone: '', email: '' } }),
      db.user.update({
        where: { id },
        data: {
          email: `deleted-${id}@deleted.invalid`, phone: null, firstName: 'Deleted', lastName: 'user', passwordHash: '!',
          avatarUrl: null, dateOfBirth: null, gender: null, status: 'SUSPENDED', emailVerified: false, phoneVerified: false,
        },
      }),
    ]);
    forgetUser(id);
    return { deleted: true };
  });
};

export default deleteAccountRoutes;
