import '@fastify/jwt';
import type { PrismaClient } from '@prisma/client';
import type { preHandlerAsyncHookHandler } from 'fastify';

export type UserRole = 'CUSTOMER' | 'MERCHANT' | 'DRIVER' | 'ADMIN';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    user: { id: string; email: string; role: UserRole; status: string };
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient;
    redis: any;
    minio: any;
    meili: any;
    stripe: any;
    authenticate: preHandlerAsyncHookHandler;
    optionalAuth: preHandlerAsyncHookHandler;
    requireRole: (...roles: UserRole[]) => preHandlerAsyncHookHandler;
    requireCustomer: preHandlerAsyncHookHandler;
    requireMerchant: preHandlerAsyncHookHandler;
    requireDriver: preHandlerAsyncHookHandler;
    requireAdmin: preHandlerAsyncHookHandler;
    requireMerchantOrAdmin: preHandlerAsyncHookHandler;
    requireDriverOrAdmin: preHandlerAsyncHookHandler;
  }
}
