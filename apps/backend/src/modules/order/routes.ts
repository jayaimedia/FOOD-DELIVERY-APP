import { FastifyPluginAsync } from 'fastify';
import { OrderService } from './service.js';
import type { Input } from '../../utils/validate.js';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  assignDriverSchema,
  updateDriverLocationSchema,
  orderIdParamSchema,
  orderQuerySchema,
  rateOrderSchema,
} from './schemas.js';
import { z } from 'zod';
import { discountFor, normalise } from '../coupons/discount.js';
// import { OrderStatus, UserRole } from '@prisma/client';

const orderRoutes: FastifyPluginAsync = async (fastify) => {
  const orderService = new OrderService(fastify);

  // Create order from cart
  fastify.post<Input<typeof createOrderSchema>>('/', {
    preHandler: [fastify.authenticate, fastify.requireCustomer],
    schema: createOrderSchema,
  }, async (request, reply) => {
    try {
      const order = await orderService.createOrder(request.user!.id, {
        ...request.body,
        pickupTime: request.body.pickupTime ? new Date(request.body.pickupTime) : undefined,
        scheduledFor: request.body.scheduledFor ? new Date(request.body.scheduledFor) : undefined,
      });
      return reply.status(201).send(order);
    } catch (error) {
      if (error instanceof Error) {
        const messages: Record<string, { code: number; message: string }> = {
          CART_EMPTY: { code: 400, message: 'Cart is empty' },
          DIFFERENT_MERCHANT: { code: 400, message: 'Cart contains items from different merchants' },
          MERCHANT_NOT_AVAILABLE: { code: 400, message: 'Merchant is not available' },
          BELOW_MIN_ORDER: { code: 400, message: `Order below minimum amount` },
          DELIVERY_ADDRESS_REQUIRED: { code: 400, message: 'Delivery address is required' },
          ADDRESS_NOT_FOUND: { code: 404, message: 'Delivery address not found' },
          OUTSIDE_DELIVERY_RADIUS: { code: 400, message: 'Address is outside delivery radius' },
          INVALID_PICKUP_TIME: { code: 400, message: 'Invalid pickup time' },
          INSUFFICIENT_STOCK: { code: 400, message: 'Some items just went out of stock' },
        };
        if (messages[error.message]) {
          return reply.status(messages[error.message].code).send({
            statusCode: messages[error.message].code,
            error: 'Bad Request',
            message: messages[error.message].message,
          });
        }
      }
      throw error;
    }
  });

  // What a code would take off the current cart, before placing the order.
  fastify.post('/coupon', {
    preHandler: [fastify.authenticate, fastify.requireCustomer],
    schema: z.object({ body: z.object({ code: z.string().trim().min(3).max(20) }) }) as any,
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
  }, async (request: any) => {
    const cart = await fastify.prisma.cart.findUnique({ where: { userId: request.user.id }, include: { items: { include: { product: true } } } });
    const subtotal = cart?.items.reduce((sum, item) => sum + item.product.price * item.quantity, 0) ?? 0;
    const discount = await discountFor(fastify.prisma, request.body.code, request.user.id, subtotal);
    return { code: normalise(request.body.code), discount };
  });

  // Get order by ID
  fastify.get<Input<typeof orderIdParamSchema>>('/:id', {
    preHandler: [fastify.authenticate],
    schema: orderIdParamSchema,
  }, async (request, reply) => {
    try {
      return await orderService.getOrderById(request.params.id, request.user!.id, request.user!.role);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'ORDER_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Order not found' });
        }
        if (error.message === 'UNAUTHORIZED') {
          return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'Not authorized to view this order' });
        }
      }
      throw error;
    }
  });

  // Get user's orders
  fastify.get<Input<typeof orderQuerySchema>>('/', {
    preHandler: [fastify.authenticate],
    schema: orderQuerySchema,
  }, async (request, reply) => {
    return await orderService.getOrders(request.user!.id, request.user!.role, request.query);
  });

  // Update order status (merchant/driver/admin)
  fastify.patch<Input<typeof updateOrderStatusSchema>>('/:id/status', {
    preHandler: [fastify.authenticate],
    schema: updateOrderStatusSchema,
  }, async (request, reply) => {
    try {
      return await orderService.updateOrderStatus(request.params.id, request.user!.id, request.user!.role, request.body);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'ORDER_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Order not found' });
        }
        if (error.message === 'UNAUTHORIZED') {
          return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'Not authorized' });
        }
        if (error.message.startsWith('INVALID_STATUS_TRANSITION')) {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: error.message });
        }
        if (error.message === 'CUSTOMER_CAN_ONLY_CANCEL') {
          return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'Customers can only cancel orders' });
        }
        if (error.message === 'CANNOT_CANCEL_AT_THIS_STAGE') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Cannot cancel at this stage' });
        }
        if (error.message === 'MERCHANT_INVALID_STATUS') {
          return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'Invalid status for merchant' });
        }
        if (error.message === 'DRIVER_INVALID_STATUS') {
          return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'Invalid status for driver' });
        }
      }
      throw error;
    }
  });

  // Assign driver (merchant/admin)
  fastify.post<Input<typeof assignDriverSchema>>('/:id/assign-driver', {
    preHandler: [fastify.authenticate, fastify.requireMerchantOrAdmin],
    schema: assignDriverSchema,
  }, async (request, reply) => {
    try {
      return await orderService.assignDriver(request.params.id, request.body.driverId, request.user!.id, request.user!.role);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'UNAUTHORIZED') {
          return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'Not authorized' });
        }
        if (error.message === 'ORDER_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Order not found' });
        }
        if (error.message === 'ORDER_NOT_READY_FOR_PICKUP') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Order is not ready for pickup' });
        }
        if (error.message === 'DRIVER_NOT_AVAILABLE') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Driver is not available' });
        }
      }
      throw error;
    }
  });

  // Update driver location (driver)
  fastify.post<Input<typeof updateDriverLocationSchema>>('/:id/driver-location', {
    preHandler: [fastify.authenticate, fastify.requireDriver],
    schema: updateDriverLocationSchema,
  }, async (request, reply) => {
    try {
      return await orderService.updateDriverLocation(request.params.id, request.user!.id, request.body);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'ORDER_NOT_FOUND_OR_NOT_ASSIGNED') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Order not found or not assigned to you' });
        }
        if (error.message === 'INVALID_ORDER_STATUS_FOR_LOCATION_UPDATE') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Invalid order status for location update' });
        }
      }
      throw error;
    }
  });

  // Rate order (customer)
  fastify.post<Input<typeof rateOrderSchema>>('/:id/rate', {
    preHandler: [fastify.authenticate, fastify.requireCustomer],
    schema: rateOrderSchema,
  }, async (request, reply) => {
    try {
      return await orderService.rateOrder(request.params.id, request.user!.id, request.body);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'ORDER_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Order not found' });
        }
        if (error.message === 'UNAUTHORIZED') {
          return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'Not authorized' });
        }
        if (error.message === 'CAN_ONLY_RATE_DELIVERED_ORDERS') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Can only rate delivered orders' });
        }
        if (error.message === 'ALREADY_RATED') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Order already rated' });
        }
      }
      throw error;
    }
  });

  // Cancel order
  fastify.post<{ Params: { id: string }; Body: { reason: string } }>('/:id/cancel', {
    preHandler: [fastify.authenticate],
    schema: {
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', pattern: '^c[a-z0-9]{24}$' },
        },
        required: ['id'],
      },
      body: {
        type: 'object',
        properties: {
          reason: { type: 'string', maxLength: 500 },
        },
        required: ['reason'],
      },
    },
  }, async (request, reply) => {
    try {
      return await orderService.cancelOrder(request.params.id, request.user!.id, request.user!.role, request.body.reason);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'ORDER_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Order not found' });
        }
        if (error.message === 'UNAUTHORIZED') {
          return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'Not authorized' });
        }
        if (error.message === 'CUSTOMER_CAN_ONLY_CANCEL') {
          return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'Customers can only cancel orders' });
        }
        if (error.message === 'CANNOT_CANCEL_AT_THIS_STAGE') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Cannot cancel at this stage' });
        }
      }
      throw error;
    }
  });

  // Get order tracking
  fastify.get<Input<typeof orderIdParamSchema>>('/:id/track', {
    preHandler: [fastify.authenticate],
    schema: orderIdParamSchema,
  }, async (request, reply) => {
    try {
      return await orderService.getOrderTracking(request.params.id, request.user!.id, request.user!.role);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'ORDER_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Order not found' });
        }
        if (error.message === 'UNAUTHORIZED') {
          return reply.status(403).send({ statusCode: 403, error: 'Forbidden', message: 'Not authorized' });
        }
      }
      throw error;
    }
  });

  // Get order stats
  fastify.get('/stats/overview', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    return await orderService.getOrderStats(request.user!.id, request.user!.role);
  });
};

export default orderRoutes;