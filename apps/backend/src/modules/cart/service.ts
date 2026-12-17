import { isOpenNow } from '../../utils/hours.js';
import { FastifyInstance } from 'fastify';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export class CartService {
  constructor(private fastify: FastifyInstance) {}

  async getCart(userId: string) {
    const cart = await this.fastify.prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              include: {
                merchant: {
                  select: {
                    id: true,
                    name: true,
                    logoUrl: true,
                    deliveryFee: true,
                    minOrderAmount: true,
                    estimatedPrepTime: true,
                    isOpen: true,
                    opensAt: true,
                    closesAt: true,
                    isActive: true,
                  },
                },
                category: { select: { id: true, name: true } },
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!cart) {
      // Create cart if doesn't exist
      const created = await this.fastify.prisma.cart.create({ data: { userId } });
      return { ...created, items: [], groupedItems: [], total: 0, itemCount: 0 };
    }

    // Parse allergens for each product
    const itemsWithParsedAllergens = cart.items.map(item => ({
      ...item,
      product: {
        ...item.product,
        allergens: JSON.parse(item.product.allergens || '[]'),
      },
    }));

    // Group items by merchant
    const groupedItems = itemsWithParsedAllergens.reduce((acc, item) => {
      const merchantId = item.product.merchant.id;
      if (!acc[merchantId]) {
        acc[merchantId] = {
          merchant: item.product.merchant,
          items: [],
          subtotal: 0,
        };
      }
      const itemTotal = item.product.price * item.quantity;
      acc[merchantId].items.push(item);
      acc[merchantId].subtotal += itemTotal;
      return acc;
    }, {} as Record<string, { merchant: any; items: any[]; subtotal: number }>);

    const total = Object.values(groupedItems).reduce((sum, g) => sum + g.subtotal, 0);

    return {
      ...cart,
      items: itemsWithParsedAllergens,
      groupedItems: Object.values(groupedItems),
      total,
      itemCount: cart.items.length,
    };
  }

  async addToCart(userId: string, data: { productId: string; quantity: number; notes?: string }) {
    // Get or create cart
    let cart = await this.fastify.prisma.cart.findUnique({ where: { userId } });
    if (!cart) {
      cart = await this.fastify.prisma.cart.create({ data: { userId } });
    }

    // Check product exists and is available
    const product = await this.fastify.prisma.product.findUnique({
      where: { id: data.productId },
      include: { merchant: true },
    });

    if (!product) {
      throw new Error('PRODUCT_NOT_FOUND');
    }

    if (!product.isAvailable) {
      throw new Error('PRODUCT_NOT_AVAILABLE');
    }

    if (!product.merchant.isActive || !isOpenNow(product.merchant)) {
      throw new Error('MERCHANT_NOT_AVAILABLE');
    }

    // Check stock
    if (product.stockQuantity !== null && product.stockQuantity < data.quantity) {
      throw new Error('INSUFFICIENT_STOCK');
    }

    // Check if cart already has items from a different merchant
    const existingItems = await this.fastify.prisma.cartItem.findMany({
      where: { cartId: cart.id },
      include: { product: { include: { merchant: true } } },
    });

    if (existingItems.length > 0) {
      const existingMerchantId = existingItems[0].product.merchantId;
      if (existingMerchantId !== product.merchantId) {
        throw new Error('DIFFERENT_MERCHANT');
      }
    }

    // Add or update cart item
    const existingItem = await this.fastify.prisma.cartItem.findUnique({
      where: { cartId_productId: { cartId: cart.id, productId: data.productId } },
    });

    let cartItem;
    if (existingItem) {
      const newQuantity = existingItem.quantity + data.quantity;
      if (product.stockQuantity !== null && product.stockQuantity < newQuantity) {
        throw new Error('INSUFFICIENT_STOCK');
      }
      cartItem = await this.fastify.prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: newQuantity, notes: data.notes ?? existingItem.notes },
      });
    } else {
      cartItem = await this.fastify.prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: data.productId,
          quantity: data.quantity,
          notes: data.notes,
        },
      });
    }

    return this.getCart(userId);
  }

  async updateCartItem(userId: string, itemId: string, data: { quantity: number; notes?: string }) {
    const cart = await this.fastify.prisma.cart.findUnique({ where: { userId } });
    if (!cart) {
      throw new Error('CART_NOT_FOUND');
    }

    const cartItem = await this.fastify.prisma.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
      include: { product: true },
    });

    if (!cartItem) {
      throw new Error('CART_ITEM_NOT_FOUND');
    }

    // Check stock
    if (cartItem.product.stockQuantity !== null && cartItem.product.stockQuantity < data.quantity) {
      throw new Error('INSUFFICIENT_STOCK');
    }

    if (data.quantity === 0) {
      await this.fastify.prisma.cartItem.delete({ where: { id: itemId } });
    } else {
      await this.fastify.prisma.cartItem.update({
        where: { id: itemId },
        data: { quantity: data.quantity, notes: data.notes ?? cartItem.notes },
      });
    }

    return this.getCart(userId);
  }

  async removeFromCart(userId: string, itemId: string) {
    const cart = await this.fastify.prisma.cart.findUnique({ where: { userId } });
    if (!cart) {
      throw new Error('CART_NOT_FOUND');
    }

    const cartItem = await this.fastify.prisma.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
    });

    if (!cartItem) {
      throw new Error('CART_ITEM_NOT_FOUND');
    }

    await this.fastify.prisma.cartItem.delete({ where: { id: itemId } });

    return this.getCart(userId);
  }

  async clearCart(userId: string, merchantId?: string) {
    const cart = await this.fastify.prisma.cart.findUnique({ where: { userId } });
    if (!cart) {
      return { message: 'Cart is already empty' };
    }

    if (merchantId) {
      // Get items from specific merchant
      const items = await this.fastify.prisma.cartItem.findMany({
        where: { cartId: cart.id, product: { merchantId } },
        select: { id: true },
      });
      await this.fastify.prisma.cartItem.deleteMany({
        where: { id: { in: items.map(i => i.id) } },
      });
    } else {
      await this.fastify.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    }

    return this.getCart(userId);
  }

  async validateCartForCheckout(userId: string) {
    const cart = await this.getCart(userId);

    if (!cart.groupedItems || cart.groupedItems.length === 0) {
      throw new Error('CART_EMPTY');
    }

    const validation = {
      isValid: true,
      errors: [] as string[],
      warnings: [] as string[],
    };

    for (const group of cart.groupedItems) {
      const merchant = group.merchant;
      if (!merchant.isActive) {
        validation.isValid = false;
        validation.errors.push(`${merchant.name} is currently inactive`);
      }
      if (!isOpenNow(merchant)) {
        validation.warnings.push(`${merchant.name} is currently closed`);
      }
      if (group.subtotal < merchant.minOrderAmount) {
        validation.isValid = false;
        validation.errors.push(`${merchant.name} requires a minimum order of ₹${merchant.minOrderAmount}`);
      }
    }

    return { cart, validation };
  }
}