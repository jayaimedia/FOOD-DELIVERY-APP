import { isOpenNow } from '../../utils/hours.js';
import { fail } from '../../utils/httpError.js';
import { FastifyInstance } from 'fastify';
import { calculateDistance } from '../../utils/geo.js';

type UserRole = 'CUSTOMER' | 'MERCHANT' | 'DRIVER' | 'ADMIN';

function positiveInteger(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export class MerchantService {
  constructor(private fastify: FastifyInstance) {}

  async createMerchant(userId: string, data: {
    name: string;
    description?: string;
    phone: string;
    email: string;
    address: string;
    latitude: number;
    longitude: number;
    cuisineTypes: string[];
    deliveryRadius?: number;
    minOrderAmount?: number;
    deliveryFee?: number;
    estimatedPrepTime?: number;
    opensAt: string;
    closesAt: string;
    schedule?: Array<{ dayOfWeek: number; opensAt: string; closesAt: string; isClosed?: boolean }>;
  }) {
    // Check if user already has a merchant profile
    const existing = await this.fastify.prisma.merchant.findUnique({
      where: { userId },
    });

    if (existing) {
      throw new Error('MERCHANT_ALREADY_EXISTS');
    }

    // Check if email is unique for merchant
    const existingEmail = await this.fastify.prisma.merchant.findFirst({
      where: { email: data.email },
    });

    if (existingEmail) {
      throw new Error('MERCHANT_EMAIL_EXISTS');
    }

    const merchant = await this.fastify.prisma.merchant.create({
      data: {
        userId,
        isActive: false,
        name: data.name,
        description: data.description,
        phone: data.phone,
        email: data.email,
        address: data.address,
        latitude: data.latitude,
        longitude: data.longitude,
        cuisineTypes: JSON.stringify(data.cuisineTypes),
        deliveryRadius: data.deliveryRadius ?? 5,
        minOrderAmount: data.minOrderAmount ?? 0,
        deliveryFee: data.deliveryFee ?? 0,
        estimatedPrepTime: data.estimatedPrepTime ?? 30,
        opensAt: data.opensAt,
        closesAt: data.closesAt,
        schedules: data.schedule ? {
          create: data.schedule.map(s => ({
            dayOfWeek: s.dayOfWeek,
            opensAt: s.opensAt,
            closesAt: s.closesAt,
            isClosed: s.isClosed ?? false,
          })),
        } : undefined,
      },
      include: {
        schedules: true,
      },
    });

    return merchant;
  }

  async getMerchantByUserId(userId: string) {
    const merchant = await this.fastify.prisma.merchant.findUnique({
      where: { userId },
      include: {
        schedules: true,
        categories: { where: { isActive: true }, orderBy: { displayOrder: 'asc' } },
        _count: { select: { products: true, orders: true, reviews: true } },
      },
    });

    if (merchant) {
      return {
        ...merchant,
        cuisineTypes: JSON.parse(merchant.cuisineTypes || '[]'),
      };
    }
    return merchant;
  }

  async getMerchantById(id: string) {
    const merchant = await this.fastify.prisma.merchant.findUnique({
      where: { id },
      include: {
        schedules: true,
        categories: { where: { isActive: true }, orderBy: { displayOrder: 'asc' } },
        _count: { select: { products: true, orders: true, reviews: true } },
      },
    });

    if (merchant) {
      return {
        ...merchant,
        isOpen: isOpenNow(merchant),
        cuisineTypes: JSON.parse(merchant.cuisineTypes || '[]'),
      };
    }
    return merchant;
  }

  async updateMerchant(id: string, data: any) {
    const updateData = { ...data };
    if (updateData.cuisineTypes) {
      updateData.cuisineTypes = JSON.stringify(updateData.cuisineTypes);
    }

    const merchant = await this.fastify.prisma.merchant.update({
      where: { id },
      data: updateData,
      include: {
        schedules: true,
        categories: { where: { isActive: true }, orderBy: { displayOrder: 'asc' } },
      },
    });

    if (merchant) {
      return {
        ...merchant,
        cuisineTypes: JSON.parse(merchant.cuisineTypes || '[]'),
      };
    }
    return merchant;
  }

  async deleteMerchant(id: string) {
    return this.fastify.prisma.merchant.delete({
      where: { id },
    });
  }

  async searchMerchants(params: {
    latitude?: number;
    longitude?: number;
    radius?: number;
    cuisine?: string;
    search?: string;
    isOpen?: boolean;
    page: number;
    limit: number;
    sortBy: string;
    sortOrder: 'asc' | 'desc';
  }) {
    const {
      latitude,
      longitude,
      radius = 5,
      cuisine,
      search,
      isOpen,
      page,
      limit,
      sortBy = 'rating',
      sortOrder = 'desc',
    } = params;
    // Fastify passes raw query values when these routes use Zod schemas.
    // Normalize pagination before using it for slicing and the response.
    const pageNum = positiveInteger(page, 1);
    const limitNum = positiveInteger(limit, 20);

    const where: any = {
      isActive: true,
    };

    if (cuisine) {
      // For SQLite, we need to search in the JSON string
      where.cuisineTypes = { contains: cuisine };
    }

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
      ];
    }

    // Only stores that could be in range, so other towns are never read. The box is wider than the circle.
    if (latitude !== undefined && longitude !== undefined) {
      const widest = await this.fastify.prisma.merchant.aggregate({ where: { isActive: true }, _max: { deliveryRadius: true } });
      const km = Math.max(Number(radius), widest._max.deliveryRadius ?? 0);
      const lat = km / 110, lng = km / (110 * Math.max(Math.cos(Number(latitude) * Math.PI / 180), 0.1));
      where.latitude = { gte: Number(latitude) - lat, lte: Number(latitude) + lat };
      where.longitude = { gte: Number(longitude) - lng, lte: Number(longitude) + lng };
    }

    // Just enough to filter and sort; the rest is loaded for the one page shown.
    const merchants = await this.fastify.prisma.merchant.findMany({
      where,
      select: { id: true, latitude: true, longitude: true, deliveryRadius: true, rating: true, deliveryFee: true, estimatedPrepTime: true, isOpen: true, opensAt: true, closesAt: true },
    });

    // Parse cuisineTypes and filter by distance if location provided
    let filtered = merchants.map(m => ({
      ...m,
      isOpen: isOpenNow(m),
    }));
    if (isOpen !== undefined) filtered = filtered.filter(m => m.isOpen === isOpen);

    if (latitude !== undefined && longitude !== undefined) {
      filtered = filtered.filter(m => {
        const distance = calculateDistance(latitude, longitude, m.latitude, m.longitude);
        return distance <= (m.deliveryRadius > radius ? m.deliveryRadius : radius);
      });
    }

    // Sort
    filtered.sort((a, b) => {
      let aVal: any, bVal: any;
      switch (sortBy) {
        case 'rating':
          aVal = a.rating;
          bVal = b.rating;
          break;
        case 'deliveryFee':
          aVal = a.deliveryFee;
          bVal = b.deliveryFee;
          break;
        case 'estimatedPrepTime':
          aVal = a.estimatedPrepTime;
          bVal = b.estimatedPrepTime;
          break;
        case 'distance':
          if (latitude !== undefined && longitude !== undefined) {
            aVal = calculateDistance(latitude, longitude, a.latitude, a.longitude);
            bVal = calculateDistance(latitude, longitude, b.latitude, b.longitude);
          } else {
            aVal = 0;
            bVal = 0;
          }
          break;
        default:
          aVal = a.rating;
          bVal = b.rating;
      }
      return sortOrder === 'asc' ? aVal - bVal : bVal - aVal;
    });

    const total = filtered.length;
    const paginated = filtered.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    const details = new Map((await this.fastify.prisma.merchant.findMany({
      where: { id: { in: paginated.map(m => m.id) } },
      include: {
        categories: { where: { isActive: true } },
        _count: { select: { products: true, reviews: true } },
      },
    })).map((m: any) => [m.id, m]));

    // Add distance to each merchant if location provided
    const results = paginated.map(m => {
      const full: any = details.get(m.id);
      const merchant: any = { ...full, isOpen: m.isOpen, cuisineTypes: JSON.parse(full.cuisineTypes || '[]') };
      if (latitude !== undefined && longitude !== undefined) {
        merchant.distance = calculateDistance(latitude, longitude, m.latitude, m.longitude);
      }
      return merchant;
    });

    return {
      data: results,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    };
  }

  async getNearbyMerchants(latitude: number, longitude: number, radius: number = 5, limit: number = 10) {
    const merchants = await this.fastify.prisma.merchant.findMany({
      where: {
        isActive: true,
        isOpen: true,
      },
      include: {
        categories: { where: { isActive: true } },
        _count: { select: { products: true, reviews: true } },
      },
    });

    const nearby = merchants
      .map(m => ({
        ...m,
        cuisineTypes: JSON.parse(m.cuisineTypes || '[]'),
        distance: calculateDistance(latitude, longitude, m.latitude, m.longitude),
      }))
      .filter(m => isOpenNow(m) && m.distance <= Math.min(m.deliveryRadius, radius))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, limit);

    return nearby;
  }

  async getCuisineTypes() {
    const merchants = await this.fastify.prisma.merchant.findMany({
      where: { isActive: true },
      select: { cuisineTypes: true },
    });

    const cuisines = new Set<string>();
    merchants.forEach(m => {
      try {
        const types = JSON.parse(m.cuisineTypes || '[]');
        types.forEach((c: string) => cuisines.add(c));
      } catch {
        // Ignore parse errors
      }
    });

    return Array.from(cuisines).sort();
  }

  // Categories
  async createCategory(merchantId: string, data: { name: string; description?: string; imageUrl?: string; displayOrder?: number }) {
    // Verify merchant ownership
    const merchant = await this.fastify.prisma.merchant.findUnique({ where: { id: merchantId } });
    if (!merchant) {
      throw new Error('MERCHANT_NOT_FOUND');
    }

    return this.fastify.prisma.category.create({
      data: {
        merchantId,
        name: data.name,
        description: data.description,
        imageUrl: data.imageUrl,
        displayOrder: data.displayOrder ?? 0,
      },
    });
  }

  async getCategories(merchantId: string) {
    return this.fastify.prisma.category.findMany({
      where: { merchantId, isActive: true },
      orderBy: { displayOrder: 'asc' },
      include: {
        _count: { select: { products: true } },
      },
    });
  }

  async updateCategory(merchantId: string, categoryId: string, data: any) {
    const category = await this.fastify.prisma.category.findFirst({
      where: { id: categoryId, merchantId },
    });

    if (!category) {
      throw new Error('CATEGORY_NOT_FOUND');
    }

    return this.fastify.prisma.category.update({
      where: { id: categoryId },
      data,
    });
  }

  async deleteCategory(merchantId: string, categoryId: string) {
    const category = await this.fastify.prisma.category.findFirst({
      where: { id: categoryId, merchantId },
    });

    if (!category) {
      throw new Error('CATEGORY_NOT_FOUND');
    }

    return this.fastify.prisma.category.update({
      where: { id: categoryId },
      data: { isActive: false },
    });
  }

  // Products
  async createProduct(merchantId: string, data: {
    categoryId?: string;
    name: string;
    description?: string;
    imageUrl?: string;
    price: number;
    originalPrice?: number;
    isVegetarian?: boolean;
    isVegan?: boolean;
    isGlutenFree?: boolean;
    isSpicy?: boolean;
    allergens?: string[];
    calories?: number;
    prepTime?: number;
    stockQuantity?: number;
  }) {
    const merchant = await this.fastify.prisma.merchant.findUnique({ where: { id: merchantId } });
    if (!merchant) {
      throw new Error('MERCHANT_NOT_FOUND');
    }

    if (data.categoryId) {
      const category = await this.fastify.prisma.category.findFirst({
        where: { id: data.categoryId, merchantId },
      });
      if (!category) {
        throw new Error('CATEGORY_NOT_FOUND');
      }
    }

    return this.fastify.prisma.product.create({
      data: {
        merchantId,
        categoryId: data.categoryId,
        name: data.name,
        description: data.description,
        imageUrl: data.imageUrl,
        price: data.price,
        originalPrice: data.originalPrice,
        isVegetarian: data.isVegetarian ?? false,
        isVegan: data.isVegan ?? false,
        isGlutenFree: data.isGlutenFree ?? false,
        isSpicy: data.isSpicy ?? false,
        allergens: JSON.stringify(data.allergens ?? []),
        calories: data.calories,
        prepTime: data.prepTime ?? 10,
        stockQuantity: data.stockQuantity,
      },
    });
  }

  async getProducts(merchantId: string, params: {
    categoryId?: string;
    search?: string;
    isVegetarian?: boolean;
    isVegan?: boolean;
    isGlutenFree?: boolean;
    minPrice?: number;
    maxPrice?: number;
    page: number;
    limit: number;
    sortBy: string;
    sortOrder: 'asc' | 'desc';
  }) {
    const { categoryId, search, isVegetarian, isVegan, isGlutenFree, minPrice, maxPrice, page, limit, sortBy, sortOrder } = params;

    const where: any = {
      merchantId,
      isAvailable: true,
    };

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
      ];
    }

    if (isVegetarian !== undefined) where.isVegetarian = isVegetarian;
    if (isVegan !== undefined) where.isVegan = isVegan;
    if (isGlutenFree !== undefined) where.isGlutenFree = isGlutenFree;
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price.gte = minPrice;
      if (maxPrice !== undefined) where.price.lte = maxPrice;
    }

    // Ensure defaults
    const pageNum = positiveInteger(page, 1);
    const limitNum = positiveInteger(limit, 20);
    const sortByField = sortBy || 'displayOrder';
    const sortOrderDir = sortOrder || 'asc';

    const [products, total] = await Promise.all([
      this.fastify.prisma.product.findMany({
        where,
        orderBy: { [sortByField]: sortOrderDir },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        include: {
          category: { select: { id: true, name: true } },
        },
      }),
      this.fastify.prisma.product.count({ where }),
    ]);

    // An item's stars are the ratings of delivered orders that contained it.
    const reviews = await this.fastify.prisma.review.findMany({
      where: { merchantId },
      select: { rating: true, order: { select: { items: { select: { productId: true } } } } },
    });
    const stars = new Map<string, { sum: number; count: number }>();
    for (const review of reviews) {
      for (const productId of new Set(review.order.items.map(item => item.productId))) {
        const entry = stars.get(productId) || { sum: 0, count: 0 };
        stars.set(productId, { sum: entry.sum + review.rating, count: entry.count + 1 });
      }
    }

    // Parse allergens
    const parsedProducts = products.map(p => ({
      ...p,
      allergens: JSON.parse(p.allergens || '[]'),
      rating: stars.has(p.id) ? stars.get(p.id)!.sum / stars.get(p.id)!.count : 0,
      ratingCount: stars.get(p.id)?.count || 0,
    }));

    return {
      data: parsedProducts,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    };
  }

  async getProductById(merchantId: string, productId: string) {
    const product = await this.fastify.prisma.product.findFirst({
      where: { id: productId, merchantId },
      include: {
        category: { select: { id: true, name: true } },
        merchant: { select: { id: true, name: true, deliveryFee: true, minOrderAmount: true } },
      },
    });

    if (product) {
      return {
        ...product,
        allergens: JSON.parse(product.allergens || '[]'),
      };
    }
    return product;
  }

  async updateProduct(merchantId: string, productId: string, data: any) {
    const product = await this.fastify.prisma.product.findFirst({
      where: { id: productId, merchantId },
    });

    if (!product) {
      throw new Error('PRODUCT_NOT_FOUND');
    }
    if (data.categoryId && !await this.fastify.prisma.category.count({ where: { id: data.categoryId, merchantId } })) {
      throw fail(404, 'Category not found');
    }

    const updateData = { ...data };
    if (updateData.moreImages) {
      updateData.moreImages = JSON.stringify(updateData.moreImages);
    }
    if (updateData.allergens) {
      updateData.allergens = JSON.stringify(updateData.allergens);
    }

    const updated = await this.fastify.prisma.product.update({
      where: { id: productId },
      data: updateData,
    });

    if (updated) {
      return {
        ...updated,
        allergens: JSON.parse(updated.allergens || '[]'),
      };
    }
    return updated;
  }

  async deleteProduct(merchantId: string, productId: string) {
    const product = await this.fastify.prisma.product.findFirst({
      where: { id: productId, merchantId },
    });

    if (!product) {
      throw new Error('PRODUCT_NOT_FOUND');
    }

    return this.fastify.prisma.product.update({
      where: { id: productId },
      data: { isAvailable: false },
    });
  }

  async updateProductAvailability(merchantId: string, productId: string, isAvailable: boolean) {
    const product = await this.fastify.prisma.product.findFirst({
      where: { id: productId, merchantId },
    });

    if (!product) {
      throw new Error('PRODUCT_NOT_FOUND');
    }

    return this.fastify.prisma.product.update({
      where: { id: productId },
      data: { isAvailable },
    });
  }

  async getMerchantStats(merchantId: string) {
    const [
      totalOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      totalRevenue,
      avgRating,
      totalReviews,
    ] = await Promise.all([
      this.fastify.prisma.order.count({ where: { merchantId } }),
      this.fastify.prisma.order.count({ where: { merchantId, status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP'] } } }),
      this.fastify.prisma.order.count({ where: { merchantId, status: 'DELIVERED' } }),
      this.fastify.prisma.order.count({ where: { merchantId, status: 'CANCELLED' } }),
      this.fastify.prisma.order.aggregate({
        where: { merchantId, status: 'DELIVERED', paymentStatus: 'COMPLETED' },
        _sum: { total: true },
      }),
      this.fastify.prisma.merchant.findUnique({
        where: { id: merchantId },
        select: { rating: true, reviewCount: true },
      }),
      this.fastify.prisma.review.count({ where: { merchantId } }),
    ]);

    return {
      totalOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      totalRevenue: totalRevenue._sum.total ?? 0,
      avgRating: avgRating?.rating ?? 0,
      totalReviews: avgRating?.reviewCount ?? 0,
    };
  }
}