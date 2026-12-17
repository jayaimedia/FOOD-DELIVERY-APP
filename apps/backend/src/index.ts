import 'dotenv/config';
import Fastify from 'fastify';
import { PrismaClient } from '@prisma/client';
import { useZodValidation } from './utils/validate.js';
import { documentRoute } from './utils/apiDocs.js';

import type { UserRole } from './types/fastify.js';

async function main() {
  // The fallback secret is public knowledge, so production must not start with it.
  if (process.env.NODE_ENV === 'production' && (process.env.JWT_SECRET?.length ?? 0) < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters in production');
  }

  const fastify = Fastify({
    // Behind a reverse proxy, rate limits must see the visitor's address, not the proxy's.
    trustProxy: process.env.TRUST_PROXY === 'true',
    logger: {
      level: process.env.LOG_LEVEL || 'info',
      transport: process.env.NODE_ENV !== 'production' ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss Z',
          ignore: 'pid,hostname',
        },
      } : undefined,
    },
    ajv: {
      customOptions: {
        removeAdditional: 'all',
        coerceTypes: 'array',
      },
    },
  });

  // Register core plugins
  await fastify.register(import('@fastify/helmet'), {
    contentSecurityPolicy: false,
  });

  await fastify.register(import('@fastify/cors'), {
    origin: [process.env.FRONTEND_URL || 'http://localhost:5173', process.env.ADMIN_URL || 'http://localhost:5174'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  await fastify.register(import('@fastify/rate-limit'), {
    max: parseInt(process.env.RATE_LIMIT_MAX || '100'),
    timeWindow: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000'),
  });

  // Register JWT
  await fastify.register(import('@fastify/jwt'), {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
    sign: {
      expiresIn: process.env.JWT_ACCESS_TOKEN_EXPIRY || '15m',
    },
  });

  // Register Swagger
  await fastify.register(import('@fastify/swagger'), {
    transform: documentRoute as any,
    openapi: {
      info: {
        title: 'OORILO API',
        description: 'Food and grocery delivery API. Sign in with POST /api/v1/auth/login, then press Authorize and paste the accessToken. Test accounts are listed in docs/API_TEST_GUIDE.md.',
        version: '1.0.0',
      },
      servers: [
        {
          url: `http://localhost:${process.env.PORT || 3000}`,
          description: 'Development server',
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
      security: [
        {
          bearerAuth: [],
        },
      ],
    },
  });

  // API docs are for development and demos; production hides them unless asked.
  if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_DOCS === 'true') {
    await fastify.register(import('@fastify/swagger-ui'), {
      routePrefix: '/docs',
      uiConfig: {
        docExpansion: 'list',
        deepLinking: true,
      },
      staticCSP: true,
    });
  }

  // Register multipart for file uploads
  await fastify.register(import('@fastify/multipart'), {
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB
    },
  });

  // Register websocket for real-time features
  await fastify.register(import('@fastify/websocket'));

  // Register sensible (adds useful decorators)
  await fastify.register(import('@fastify/sensible'));

  // ==================== INLINE PRISMA PLUGIN ====================
  // SQLite takes one writer at a time. Parallel connections make simultaneous requests
  // block each other until they all fail, so queries share a single connection.
  const url = process.env.DATABASE_URL;
  const sqlite = url?.startsWith('file:') && !url.includes('connection_limit');
  const prisma = new PrismaClient({
    ...(sqlite && { datasources: { db: { url: `${url}${url!.includes('?') ? '&' : '?'}connection_limit=1` } } }),
    transactionOptions: { maxWait: 10_000, timeout: 10_000 },
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

  try {
    await prisma.$connect();
    fastify.log.info('✅ Database connected');
  } catch (error) {
    fastify.log.error(error, '❌ Database connection failed');
    throw error;
  }

  fastify.decorate('prisma', prisma);

  fastify.addHook('onClose', async () => {
    await prisma.$disconnect();
    fastify.log.info('📦 Database disconnected');
  });

  // ==================== INLINE REDIS PLUGIN ====================
  let redis: any = null;
  try {
    const { Redis } = await import('ioredis');
    redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      maxRetriesPerRequest: 3,
      retryStrategy: (times: number) => {
        if (times > 3) return null;
        return Math.min(times * 200, 2000);
      },
      lazyConnect: true,
      connectTimeout: 5000,
    });

    redis.on('connect', () => fastify.log.info('✅ Redis connected'));
    redis.on('error', (error: any) => fastify.log.debug({ err: error }, 'Redis connection error (non-fatal)'));
    redis.on('close', () => fastify.log.debug('Redis connection closed'));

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

  // ==================== INLINE MINIO PLUGIN ====================
  let minio: any = null;
  try {
    const { Client } = await import('minio');
    minio = new Client({
      endPoint: process.env.MINIO_ENDPOINT || 'localhost',
      port: parseInt(process.env.MINIO_PORT || '9000'),
      useSSL: process.env.MINIO_USE_SSL === 'true',
      accessKey: process.env.MINIO_ACCESS_KEY || 'quickcart',
      secretKey: process.env.MINIO_SECRET_KEY || 'quickcart_dev_password',
    });

    const bucket = process.env.MINIO_BUCKET || 'quickcart';
    try {
      const exists = await minio.bucketExists(bucket);
      if (!exists) {
        await minio.makeBucket(bucket, 'us-east-1');
        fastify.log.info(`✅ MinIO bucket "${bucket}" created`);
      } else {
        fastify.log.info(`✅ MinIO bucket "${bucket}" exists`);
      }
    } catch (error) {
      fastify.log.debug({ err: error }, 'MinIO bucket check error (non-fatal)');
      minio = null;
    }
  } catch (error) {
    fastify.log.warn('⚠️ MinIO not available, continuing without object storage');
    minio = null;
  }

  fastify.decorate('minio', minio);

  fastify.addHook('onClose', async () => {
    if (minio) fastify.log.info('📦 MinIO client released');
  });

  // ==================== INLINE MEILISEARCH PLUGIN ====================
  let meili: any = null;
  try {
    const { Meilisearch } = await import('meilisearch');
    meili = new Meilisearch({
      host: process.env.MEILISEARCH_HOST || 'http://localhost:7700',
      apiKey: process.env.MEILISEARCH_API_KEY || 'quickcart_master_key',
    });

    try {
      const health = await meili.health();
      fastify.log.info(`✅ Meilisearch connected: ${health.status}`);
    } catch (error) {
      fastify.log.debug({ err: error }, 'Meilisearch health check error (non-fatal)');
      meili = null;
    }
  } catch (error) {
    fastify.log.warn('⚠️ Meilisearch not available, continuing without search');
    meili = null;
  }

  fastify.decorate('meili', meili);

  // ==================== INLINE STRIPE PLUGIN ====================
  let stripe: any = null;
  try {
    const Stripe = (await import('stripe')).default;
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (secretKey && secretKey !== 'sk_test_doesnotexist') {
      stripe = new Stripe(secretKey, {
        apiVersion: '2023-10-16',
        typescript: true,
      });
      fastify.log.info('✅ Stripe initialized');
    } else {
      fastify.log.warn('⚠️ Stripe not configured, continuing without payments');
    }
  } catch (error) {
    fastify.log.warn('⚠️ Stripe initialization failed, continuing without payments');
    stripe = null;
  }

  fastify.decorate('stripe', stripe);

  // ==================== AUTH DECORATORS ====================
  // Authenticate decorator - verifies JWT and attaches user to request
  fastify.decorate('authenticate', async (request: any, reply: any) => {
    try {
      await request.jwtVerify();
      const user = request.user as { id: string; email: string; role: string; status: string };

      // Check if user exists and is active
      const dbUser = await fastify.prisma.user.findUnique({
        where: { id: user.id },
        select: { id: true, email: true, role: true, status: true },
      });

      if (!dbUser) {
        return reply.status(401).send({
          statusCode: 401,
          error: 'Unauthorized',
          message: 'User not found',
        });
      }

      if (dbUser.status !== 'ACTIVE') {
        return reply.status(403).send({
          statusCode: 403,
          error: 'Forbidden',
          message: 'Account is not active',
        });
      }

      request.user = dbUser;
    } catch (error) {
      return reply.status(401).send({
        statusCode: 401,
        error: 'Unauthorized',
        message: 'Invalid or expired token',
      });
    }
  });

  // Optional authentication - doesn't fail if no token
  fastify.decorate('optionalAuth', async (request: any, reply: any) => {
    try {
      await request.jwtVerify();
      const user = request.user as { id: string; email: string; role: string; status: string };

      const dbUser = await fastify.prisma.user.findUnique({
        where: { id: user.id },
        select: { id: true, email: true, role: true, status: true },
      });

      if (dbUser && dbUser.status === 'ACTIVE') {
        request.user = dbUser;
      }
    } catch {
      // Ignore - optional auth
    }
  });

  // Role-based access control
  fastify.decorate('requireRole', (...allowedRoles: UserRole[]) => {
    return async (request: any, reply: any) => {
      await fastify.authenticate(request, reply);

      if (reply.sent) return;

      const user = request.user!;
      if (!allowedRoles.includes(user.role)) {
        return reply.status(403).send({
          statusCode: 403,
          error: 'Forbidden',
          message: `Required role: ${allowedRoles.join(' or ')}`,
        });
      }
    };
  });

  // Specific role decorators
  fastify.decorate('requireCustomer', fastify.requireRole('CUSTOMER'));
  fastify.decorate('requireMerchant', fastify.requireRole('MERCHANT'));
  fastify.decorate('requireDriver', fastify.requireRole('DRIVER'));
  fastify.decorate('requireAdmin', fastify.requireRole('ADMIN'));
  fastify.decorate('requireMerchantOrAdmin', fastify.requireRole('MERCHANT', 'ADMIN'));
  fastify.decorate('requireDriverOrAdmin', fastify.requireRole('DRIVER', 'ADMIN'));

  // Global error handler
  fastify.setErrorHandler((error, request, reply) => {
    fastify.log.error(error);

    if (error.validation) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        details: error.validation,
      });
    }

    if (error.statusCode && error.statusCode < 500) {
      return reply.status(error.statusCode).send({
        statusCode: error.statusCode,
        error: error.name,
        message: error.message,
      });
    }

    return reply.status(500).send({
      statusCode: 500,
      error: 'Internal Server Error',
      message: process.env.NODE_ENV === 'production' ? 'An unexpected error occurred' : error.message,
    });
  });

  // Route schemas written in Zod are enforced here; Fastify ignores them otherwise.
  fastify.addHook('onRoute', useZodValidation);

  // ==================== REGISTER ROUTES ====================
  await fastify.register(import('./modules/auth/routes.js'), { prefix: '/api/v1' });
  await fastify.register(import('./modules/merchant/routes.js'), { prefix: '/api/v1' });
  await fastify.register(import('./modules/cart/routes.js'), { prefix: '/api/v1/cart' });
  await fastify.register(import('./modules/order/routes.js'), { prefix: '/api/v1/orders' });
  await fastify.register(import('./modules/address/routes.js'), { prefix: '/api/v1/addresses' });
  await fastify.register(import('./modules/rider/routes.js'), { prefix: '/api/v1/rider' });
  await fastify.register(import('./modules/admin/routes.js'), { prefix: '/api/v1/admin' });
  await fastify.register(import('./modules/config/routes.js'), { prefix: '/api/v1' });

  // Health check endpoint
  fastify.get('/health', async () => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development',
    };
  });

  // Ready check endpoint
  fastify.get('/ready', async () => {
    try {
      await fastify.prisma.$queryRaw`SELECT 1`;
      return { status: 'ready' };
    } catch (error) {
      fastify.log.error(error);
      throw fastify.httpErrors.serviceUnavailable('Service not ready');
    }
  });

  // 404 handler
  fastify.setNotFoundHandler((request, reply) => {
    return reply.status(404).send({
      statusCode: 404,
      error: 'Not Found',
      message: `Route ${request.method} ${request.url} not found`,
    });
  });

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    fastify.log.info(`Received ${signal}, shutting down gracefully...`);
    try {
      await fastify.close();
      fastify.log.info('Server closed successfully');
      process.exit(0);
    } catch (error) {
      fastify.log.error(error);
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // Start server
  try {
    const port = parseInt(process.env.PORT || '3000');
    const host = process.env.HOST || '0.0.0.0';
    await fastify.listen({ port, host });
    fastify.log.info(`🚀 Server running at http://${host}:${port}`);
    fastify.log.info(`📚 API Docs at http://${host}:${port}/docs`);
  } catch (error) {
    fastify.log.error(error);
    process.exit(1);
  }
}

main();

export { main };