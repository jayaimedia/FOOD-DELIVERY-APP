import { fail } from '../../utils/httpError.js';
import { FastifyPluginAsync } from 'fastify';
import { MerchantService } from './service.js';
import type { Input } from '../../utils/validate.js';
import {
  createMerchantSchema,
  updateMerchantSchema,
  createCategorySchema,
  updateCategorySchema,
  createProductSchema,
  updateProductSchema,
  merchantIdParamSchema,
  merchantQuerySchema,
  productQuerySchema,
} from './schemas.js';

const merchantRoutes: FastifyPluginAsync = async (fastify) => {
  const merchantService = new MerchantService(fastify);

  // ==================== PUBLIC ROUTES ====================

  // Search merchants (public)
  // Public pages show approved stores only, without owner or billing details.
  const publicStore = ({ userId, email, commissionRate, _count, ...store }: any) =>
    ({ ...store, _count: _count && { products: _count.products, reviews: _count.reviews } });
  const requireListed = async (id: string) => {
    if (!await fastify.prisma.merchant.count({ where: { id, isActive: true } })) throw fail(404, 'Merchant not found');
  };

  fastify.get<Input<typeof merchantQuerySchema>>('/merchants', {
    schema: merchantQuerySchema,
  }, async (request, reply) => {
    const found: any = await merchantService.searchMerchants(request.query);
    return { ...found, data: found.data.map(publicStore) };
  });

  // Get cuisine types
  fastify.get('/merchants/cuisines', async (request, reply) => {
    return await merchantService.getCuisineTypes();
  });

  // Get nearby merchants
  fastify.get('/merchants/nearby', {
    schema: {
      querystring: {
        type: 'object',
        properties: {
          latitude: { type: 'number', minimum: -90, maximum: 90 },
          longitude: { type: 'number', minimum: -180, maximum: 180 },
          radius: { type: 'number', minimum: 0.5, maximum: 50, default: 5 },
          limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
        },
        required: ['latitude', 'longitude'],
      },
    },
  }, async (request, reply) => {
    const { latitude, longitude, radius = 5, limit = 10 } = request.query as any;
    return (await merchantService.getNearbyMerchants(latitude, longitude, radius, limit)).map(publicStore);
  });

  // Get merchant by ID (public)
  fastify.get<Input<typeof merchantIdParamSchema>>('/merchants/:id', {
    schema: merchantIdParamSchema,
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantById(request.params.id);
    if (!merchant?.isActive) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant not found' });
    }
    return publicStore(merchant);
  });

  // Get merchant products (public)
  fastify.get<Input<typeof productQuerySchema>>('/merchants/:merchantId/products', {
    schema: productQuerySchema,
  }, async (request, reply) => {
    await requireListed(request.params.merchantId);
    return await merchantService.getProducts(request.params.merchantId, request.query);
  });

  // Get product by ID (public)
  fastify.get<{ Params: { merchantId: string; productId: string } }>('/merchants/:merchantId/products/:productId', {
    schema: {
      params: {
        type: 'object',
        properties: {
          merchantId: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' },
          productId: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' },
        },
        required: ['merchantId', 'productId'],
      },
    },
  }, async (request, reply) => {
    await requireListed(request.params.merchantId);
    const product = await merchantService.getProductById(request.params.merchantId, request.params.productId);
    if (!product) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Product not found' });
    }
    return product;
  });

  // Get merchant categories (public)
  fastify.get<{ Params: { merchantId: string } }>('/merchants/:merchantId/categories', {
  }, async (request, reply) => {
    await requireListed(request.params.merchantId);
    return await merchantService.getCategories(request.params.merchantId);
  });

  // ==================== MERCHANT PROTECTED ROUTES ====================

  // Create merchant profile
  fastify.post<Input<typeof createMerchantSchema>>('/merchant', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
    schema: createMerchantSchema,
  }, async (request, reply) => {
    try {
      const merchant = await merchantService.createMerchant(request.user!.id, request.body);
      return reply.status(201).send(merchant);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'MERCHANT_ALREADY_EXISTS') {
          return reply.status(409).send({ statusCode: 409, error: 'Conflict', message: 'Merchant profile already exists' });
        }
        if (error.message === 'MERCHANT_EMAIL_EXISTS') {
          return reply.status(409).send({ statusCode: 409, error: 'Conflict', message: 'Merchant email already registered' });
        }
      }
      throw error;
    }
  });

  // Get own merchant profile
  fastify.get('/merchant/me', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    return merchant;
  });

  // Update own merchant profile
  fastify.patch<Input<typeof updateMerchantSchema>>('/merchant/me', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
    schema: updateMerchantSchema,
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    return await merchantService.updateMerchant(merchant.id, request.body);
  });

  // Toggle open/closed status
  fastify.patch('/merchant/me/toggle-status', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    return await merchantService.updateMerchant(merchant.id, { isOpen: !merchant.isOpen });
  });

  // Get merchant stats
  fastify.get('/merchant/me/stats', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    return await merchantService.getMerchantStats(merchant.id);
  });

  // ==================== CATEGORY ROUTES (Merchant) ====================

  // Create category
  fastify.post<Input<typeof createCategorySchema>>('/merchant/me/categories', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
    schema: createCategorySchema,
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    return await merchantService.createCategory(merchant.id, request.body);
  });

  // Get categories
  fastify.get('/merchant/me/categories', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    return await merchantService.getCategories(merchant.id);
  });

  // Update category
  fastify.patch<Input<typeof updateCategorySchema>>('/merchant/me/categories/:categoryId', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
    schema: updateCategorySchema,
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    try {
      return await merchantService.updateCategory(merchant.id, request.params.categoryId, request.body);
    } catch (error) {
      if (error instanceof Error && error.message === 'CATEGORY_NOT_FOUND') {
        return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Category not found' });
      }
      throw error;
    }
  });

  // Delete category
  fastify.delete<{ Params: { categoryId: string } }>('/merchant/me/categories/:categoryId', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
    schema: {
      params: {
        type: 'object',
        properties: {
          categoryId: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' },
        },
        required: ['categoryId'],
      },
    },
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    try {
      return await merchantService.deleteCategory(merchant.id, request.params.categoryId);
    } catch (error) {
      if (error instanceof Error && error.message === 'CATEGORY_NOT_FOUND') {
        return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Category not found' });
      }
      throw error;
    }
  });

  // ==================== PRODUCT ROUTES (Merchant) ====================

  // Create product
  fastify.post<Input<typeof createProductSchema>>('/merchant/me/products', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
    schema: createProductSchema,
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    try {
      return await merchantService.createProduct(merchant.id, request.body);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'CATEGORY_NOT_FOUND') {
          return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Category not found' });
        }
      }
      throw error;
    }
  });

  // Get products (with merchant filters)
  fastify.get('/merchant/me/products', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          categoryId: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' },
          search: { type: 'string' },
          isAvailable: { type: 'boolean' },
          page: { type: 'integer', minimum: 1, default: 1 },
          limit: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
          sortBy: { type: 'string', enum: ['name', 'price', 'displayOrder', 'createdAt'], default: 'displayOrder' },
          sortOrder: { type: 'string', enum: ['asc', 'desc'], default: 'asc' },
        },
      },
    },
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    const { categoryId, search, isAvailable, page, limit, sortBy, sortOrder } = request.query as any;
    const where: any = { merchantId: merchant.id };
    if (categoryId) where.categoryId = categoryId;
    if (search) where.OR = [{ name: { contains: search } }, { description: { contains: search } }];
    if (isAvailable !== undefined) where.isAvailable = isAvailable;

    const [products, total] = await Promise.all([
      fastify.prisma.product.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
        include: { category: { select: { id: true, name: true } } },
      }),
      fastify.prisma.product.count({ where }),
    ]);

    return { data: products, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  });

  // Get product by ID
  fastify.get<{ Params: { productId: string } }>('/merchant/me/products/:productId', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
    schema: {
      params: {
        type: 'object',
        properties: {
          productId: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' },
        },
        required: ['productId'],
      },
    },
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    const product = await merchantService.getProductById(merchant.id, request.params.productId);
    if (!product) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Product not found' });
    }
    return product;
  });

  // Update product
  fastify.patch<Input<typeof updateProductSchema>>('/merchant/me/products/:productId', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
    schema: updateProductSchema,
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    try {
      return await merchantService.updateProduct(merchant.id, request.params.productId, request.body);
    } catch (error) {
      if (error instanceof Error && error.message === 'PRODUCT_NOT_FOUND') {
        return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Product not found' });
      }
      throw error;
    }
  });

  // Toggle product availability
  fastify.patch<{ Params: { productId: string }; Body: { isAvailable: boolean } }>('/merchant/me/products/:productId/toggle-availability', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
    schema: {
      params: {
        type: 'object',
        properties: {
          productId: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' },
        },
        required: ['productId'],
      },
      body: {
        type: 'object',
        properties: {
          isAvailable: { type: 'boolean' },
        },
        required: ['isAvailable'],
      },
    },
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    try {
      return await merchantService.updateProductAvailability(merchant.id, request.params.productId, request.body.isAvailable);
    } catch (error) {
      if (error instanceof Error && error.message === 'PRODUCT_NOT_FOUND') {
        return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Product not found' });
      }
      throw error;
    }
  });

  // Delete product
  fastify.delete<{ Params: { productId: string } }>('/merchant/me/products/:productId', {
    preHandler: [fastify.authenticate, fastify.requireMerchant],
    schema: {
      params: {
        type: 'object',
        properties: {
          productId: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' },
        },
        required: ['productId'],
      },
    },
  }, async (request, reply) => {
    const merchant = await merchantService.getMerchantByUserId(request.user!.id);
    if (!merchant) {
      return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Merchant profile not found' });
    }
    try {
      return await merchantService.deleteProduct(merchant.id, request.params.productId);
    } catch (error) {
      if (error instanceof Error && error.message === 'PRODUCT_NOT_FOUND') {
        return reply.status(404).send({ statusCode: 404, error: 'Not Found', message: 'Product not found' });
      }
      throw error;
    }
  });
};

export default merchantRoutes;