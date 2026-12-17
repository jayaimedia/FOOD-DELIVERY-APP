import { FastifyPluginAsync } from 'fastify';
import { FastifyRequest, FastifyReply } from 'fastify';

type UserRole = 'CUSTOMER' | 'MERCHANT' | 'DRIVER' | 'ADMIN';

declare module 'fastify' {
  interface FastifyRequest {
    user?: {
      id: string;
      email: string;
      role: UserRole;
      status: string;
    };
  }
}

const authPlugin: FastifyPluginAsync = async (fastify) => {
  // Authenticate decorator - verifies JWT and attaches user to request
  fastify.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
      const user = request.user as { id: string; email: string; role: UserRole; status: string };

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
  fastify.decorate('optionalAuth', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
      const user = request.user as { id: string; email: string; role: UserRole; status: string };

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
    return async (request: FastifyRequest, reply: FastifyReply) => {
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
};

export default authPlugin;