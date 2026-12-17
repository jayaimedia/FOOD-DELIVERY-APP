import { FastifyPluginAsync } from 'fastify';
import { CartService } from './service.js';
import type { Input } from '../../utils/validate.js';
import {
  addToCartSchema,
  updateCartItemSchema,
  cartItemIdParamSchema,
  clearCartSchema,
} from './schemas.js';

const cartRoutes: FastifyPluginAsync = async (fastify) => {
  const cartService = new CartService(fastify);

  // Get cart
  fastify.get('/', {
    preHandler: [fastify.authenticate, fastify.requireCustomer],
  }, async (request, reply) => {
    return await cartService.getCart(request.user!.id);
  });

  // Add to cart
  fastify.post<Input<typeof addToCartSchema>>('/', {
    preHandler: [fastify.authenticate, fastify.requireCustomer],
    schema: addToCartSchema,
  }, async (request, reply) => {
    try {
      return await cartService.addToCart(request.user!.id, request.body);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'PRODUCT_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Product not found' });
        }
        if (error.message === 'PRODUCT_NOT_AVAILABLE') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Product is not available' });
        }
        if (error.message === 'MERCHANT_NOT_AVAILABLE') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Merchant is not available' });
        }
        if (error.message === 'INSUFFICIENT_STOCK') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Insufficient stock' });
        }
        if (error.message === 'DIFFERENT_MERCHANT') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Cart contains items from a different merchant. Clear cart first.' });
        }
      }
      throw error;
    }
  });

  // Update cart item
  fastify.patch<Input<typeof updateCartItemSchema>>('/:itemId', {
    preHandler: [fastify.authenticate, fastify.requireCustomer],
    schema: updateCartItemSchema,
  }, async (request, reply) => {
    try {
      return await cartService.updateCartItem(request.user!.id, request.params.itemId, request.body);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'CART_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Cart not found' });
        }
        if (error.message === 'CART_ITEM_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Cart item not found' });
        }
        if (error.message === 'INSUFFICIENT_STOCK') {
          return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Insufficient stock' });
        }
      }
      throw error;
    }
  });

  // Remove from cart
  fastify.delete<Input<typeof cartItemIdParamSchema>>('/:itemId', {
    preHandler: [fastify.authenticate, fastify.requireCustomer],
    schema: cartItemIdParamSchema,
  }, async (request, reply) => {
    try {
      return await cartService.removeFromCart(request.user!.id, request.params.itemId);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'CART_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Cart not found' });
        }
        if (error.message === 'CART_ITEM_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Cart item not found' });
        }
      }
      throw error;
    }
  });

  // Clear cart
  fastify.delete<Input<typeof clearCartSchema>>('/', {
    preHandler: [fastify.authenticate, fastify.requireCustomer],
    schema: clearCartSchema,
  }, async (request, reply) => {
    return await cartService.clearCart(request.user!.id, request.body?.merchantId);
  });

  // Validate cart for checkout
  fastify.get('/validate', {
    preHandler: [fastify.authenticate, fastify.requireCustomer],
  }, async (request, reply) => {
    try {
      return await cartService.validateCartForCheckout(request.user!.id);
    } catch (error) {
      if (error instanceof Error && error.message === 'CART_EMPTY') {
        return reply.status(400).send({ statusCode: 400, error: 'Bad Request', message: 'Cart is empty' });
      }
      throw error;
    }
  });
};

export default cartRoutes;