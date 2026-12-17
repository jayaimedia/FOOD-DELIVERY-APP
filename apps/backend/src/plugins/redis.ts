import Redis from 'ioredis';
import { FastifyPluginAsync } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    redis: Redis | null;
  }
}

const redisPlugin: FastifyPluginAsync = async (fastify) => {
  let redis: Redis | null = null;

  try {
    redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => {
        if (times > 3) {
          return null; // Stop retrying
        }
        return Math.min(times * 200, 2000);
      },
      lazyConnect: true,
      connectTimeout: 5000,
    });

    redis.on('connect', () => {
      fastify.log.info('✅ Redis connected');
    });

    redis.on('error', (error) => {
      fastify.log.debug({ err: error }, 'Redis connection error (non-fatal)');
    });

    redis.on('close', () => {
      fastify.log.debug('Redis connection closed');
    });

    await redis.connect();
  } catch (error) {
    fastify.log.warn('⚠️ Redis not available, continuing without cache');
    redis = null;
  }

  fastify.decorate('redis', redis);

  fastify.addHook('onClose', async () => {
    if (redis) {
      await redis.quit();
      fastify.log.info('📦 Redis disconnected');
    }
  });
};

export default redisPlugin;