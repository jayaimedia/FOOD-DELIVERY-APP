import { PrismaClient } from '@prisma/client';
import { FastifyPluginAsync } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient;
  }
}

const prismaPlugin: FastifyPluginAsync = async (fastify) => {
  const prisma = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

  // Test connection
  try {
    await prisma.$connect();
    fastify.log.info('✅ Database connected');
  } catch (error) {
    fastify.log.error(error, '❌ Database connection failed');
    throw error;
  }

  // Decorate fastify instance
  fastify.decorate('prisma', prisma);

  // Graceful shutdown
  fastify.addHook('onClose', async () => {
    await prisma.$disconnect();
    fastify.log.info('📦 Database disconnected');
  });
};

export default prismaPlugin;