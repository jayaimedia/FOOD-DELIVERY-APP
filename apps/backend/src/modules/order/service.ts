import { isOpenNow, badSlot } from '../../utils/hours.js';
import { FastifyInstance } from 'fastify';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { calculateDistance } from '../../utils/geo.js';
import { fail } from '../../utils/httpError.js';
import { claimJob } from './claim.js';
import { orderChanged } from '../push/notify.js';
import { publish } from '../push/live.js';
import { readUpi } from '../payments/upi.js';
import { discountFor, normalise } from '../coupons/discount.js';

type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'READY_FOR_PICKUP' | 'DRIVER_ASSIGNED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED' | 'REFUNDED';
type PaymentStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';
type DeliveryType = 'DELIVERY' | 'PICKUP';
type PaymentMethod = 'CARD' | 'CASH' | 'WALLET' | 'UPI';
type UserRole = 'CUSTOMER' | 'MERCHANT' | 'DRIVER' | 'ADMIN';

export class OrderService {
  constructor(private fastify: FastifyInstance) {}

  private generateOrderNumber(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = randomBytes(4).toString('hex').toUpperCase();
    return `QC${timestamp}${random}`;
  }

  async createOrder(userId: string, data: {
    deliveryType: DeliveryType;
    deliveryAddressId?: string;
    paymentMethod?: PaymentMethod;
    notes?: string;
    pickupTime?: Date;
    scheduledFor?: Date;
    couponCode?: string;
  }) {
    // Validate cart
    const cart = await this.fastify.prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              include: { merchant: true },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new Error('CART_EMPTY');
    }

    // All items must be from same merchant
    const merchantId = cart.items[0].product.merchantId;
    const differentMerchant = cart.items.some(item => item.product.merchantId !== merchantId);
    if (differentMerchant) {
      throw new Error('DIFFERENT_MERCHANT');
    }

    const merchant = await this.fastify.prisma.merchant.findUnique({
      where: { id: merchantId },
    });

    if (!merchant || !merchant.isActive) {
      throw new Error('MERCHANT_NOT_AVAILABLE');
    }
    if (data.scheduledFor) {
      const problem = badSlot(merchant, data.scheduledFor);
      if (problem) throw fail(400, problem);
    } else if (!isOpenNow(merchant)) throw fail(400, 'This store is closed right now');
    const gone = cart.items.find(item => !item.product.isAvailable);
    if (gone) throw fail(400, `${gone.product.name} is no longer available. Remove it from your cart.`);

    // Check minimum order
    const subtotal = cart.items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    if (subtotal < merchant.minOrderAmount) {
      throw new Error('BELOW_MIN_ORDER');
    }

    // Validate delivery address for delivery orders
    let deliveryAddress: Awaited<ReturnType<typeof this.fastify.prisma.address.findFirst>> = null;
    if (data.deliveryType === 'DELIVERY') {
      if (!data.deliveryAddressId) {
        throw new Error('DELIVERY_ADDRESS_REQUIRED');
      }
      deliveryAddress = await this.fastify.prisma.address.findFirst({
        where: { id: data.deliveryAddressId, userId },
      });
      if (!deliveryAddress) {
        throw new Error('ADDRESS_NOT_FOUND');
      }
      // Check if address is within delivery radius
      const distance = calculateDistance(
        merchant.latitude,
        merchant.longitude,
        deliveryAddress.latitude || 0,
        deliveryAddress.longitude || 0
      );
      if (distance > merchant.deliveryRadius) {
        throw new Error('OUTSIDE_DELIVERY_RADIUS');
      }
    }

    if (data.paymentMethod === 'UPI' && !readUpi()) throw fail(400, 'UPI is not available. Choose cash.');

    // Validate pickup time for pickup orders
    if (data.deliveryType === 'PICKUP' && data.pickupTime) {
      const now = new Date();
      if (data.pickupTime < now) {
        throw new Error('INVALID_PICKUP_TIME');
      }
    }

    // Calculate fees
    const deliveryFee = data.deliveryType === 'DELIVERY' ? merchant.deliveryFee : 0;
    const platformFee = Math.round(subtotal * 0.05 * 100) / 100; // 5% platform fee
    const tax = Math.round(subtotal * 0.05 * 100) / 100; // 5% tax
    const beforeDiscount = subtotal + deliveryFee + platformFee + tax;

    // Create order
    const order = await this.fastify.prisma.$transaction(async (tx) => {
      // Emptying the cart first means a repeated checkout finds nothing to order.
      const cleared = await tx.cartItem.deleteMany({ where: { id: { in: cart.items.map(item => item.id) } } });
      if (cleared.count !== cart.items.length) throw fail(409, 'This order was already placed');

      const discount = data.couponCode ? await discountFor(tx, data.couponCode, userId, subtotal) : 0;
      const total = Math.round((beforeDiscount - discount) * 100) / 100;

      const order = await tx.order.create({
        data: {
          orderNumber: this.generateOrderNumber(),
          customerId: userId,
          merchantId,
          deliveryAddressId: deliveryAddress?.id,
          deliveryType: data.deliveryType,
          subtotal,
          deliveryFee,
          platformFee,
          tax,
          total,
          discount,
          couponCode: data.couponCode ? normalise(data.couponCode) : null,
          notes: data.notes,
          paymentMethod: data.paymentMethod,
          paymentStatus: data.paymentMethod === 'CASH' ? 'PENDING' : 'PENDING',
          status: 'PENDING' as OrderStatus,
          scheduledFor: data.scheduledFor ?? null,
          estimatedDeliveryTime: data.scheduledFor ? data.scheduledFor : data.deliveryType === 'DELIVERY'
            ? new Date(Date.now() + merchant.estimatedPrepTime * 60000 + 30 * 60000) // prep + delivery
            : data.pickupTime || new Date(Date.now() + merchant.estimatedPrepTime * 60000),
          items: {
            create: cart.items.map(item => ({
              productId: item.productId,
              name: item.product.name,
              price: item.product.price,
              quantity: item.quantity,
              notes: item.notes,
            })),
          },
          statusHistory: {
            create: {
              status: 'PENDING' as OrderStatus,
              note: data.scheduledFor ? 'Order scheduled for later' : 'Order placed',
            },
          },
        },
        include: {
          items: true,
          statusHistory: true,
        },
      });

      // Reserve stock; items without a stock count are unlimited.
      for (const item of cart.items) {
        if (item.product.stockQuantity === null) continue;
        const taken = await tx.product.updateMany({
          where: { id: item.productId, stockQuantity: { gte: item.quantity } },
          data: { stockQuantity: { decrement: item.quantity } },
        });
        if (!taken.count) throw new Error('INSUFFICIENT_STOCK');
      }

      return order;
    });

    orderChanged(this.fastify, order.id);

    return order;
  }

  private async ownsMerchant(userId: string, merchantId: string) {
    const merchant = await this.fastify.prisma.merchant.findUnique({ where: { userId }, select: { id: true } });
    return merchant?.id === merchantId;
  }

  async getOrderById(orderId: string, userId?: string, userRole?: UserRole) {
    const order = await this.fastify.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: { product: { include: { category: true } } },
        },
        customer: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
        merchant: { select: { id: true, name: true, phone: true, address: true, latitude: true, longitude: true } },
        driver: { select: { id: true, firstName: true, lastName: true, phone: true, driverProfile: { select: { vehicleType: true, vehicleNumber: true } } } },
        deliveryAddress: true,
        payment: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
        review: true,
        driverLocationUpdates: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });

    if (!order) {
      throw new Error('ORDER_NOT_FOUND');
    }

    // Check authorization
    if (userId && userRole) {
      const isCustomer = order.customerId === userId;
      const isMerchant = userRole === 'MERCHANT' && (await this.ownsMerchant(userId, order.merchantId));
      const isDriver = order.driverId === userId && userRole === 'DRIVER';
      const isAdmin = userRole === 'ADMIN';

      if (!isCustomer && !isMerchant && !isDriver && !isAdmin) {
        throw new Error('UNAUTHORIZED');
      }
    }

    return order;
  }

  async getOrders(userId: string, userRole: UserRole, params: {
    status?: OrderStatus;
    page: number;
    limit: number;
    sortBy: string;
    sortOrder: 'asc' | 'desc';
  }) {
    const { status, page, limit, sortBy, sortOrder } = params;
    const pageValue = typeof page === 'number' ? page : Number(page);
    const limitValue = typeof limit === 'number' ? limit : Number(limit);
    const pageNum = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const limitNum = Number.isInteger(limitValue) && limitValue > 0 ? limitValue : 20;
    const sortByField = sortBy || 'createdAt';
    const sortOrderDir = sortOrder || 'desc';

    let where: any = {};

    if (userRole === 'CUSTOMER') {
      where.customerId = userId;
    } else if (userRole === 'MERCHANT') {
      const merchant = await this.fastify.prisma.merchant.findUnique({ where: { userId } });
      if (!merchant) throw new Error('MERCHANT_NOT_FOUND');
      where.merchantId = merchant.id;
    } else if (userRole === 'DRIVER') {
      where.driverId = userId;
    }

    if (status) {
      where.status = status;
    }

    const [orders, total] = await Promise.all([
      this.fastify.prisma.order.findMany({
        where,
        orderBy: { [sortByField]: sortOrderDir },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        include: {
          items: { include: { product: { select: { name: true, imageUrl: true } } } },
          merchant: { select: { id: true, name: true, logoUrl: true } },
          customer: { select: { id: true, firstName: true, lastName: true } },
          driver: { select: { id: true, firstName: true, lastName: true } },
          _count: { select: { items: true } },
          review: { select: { rating: true } },
        },
      }),
      this.fastify.prisma.order.count({ where }),
    ]);

    return {
      data: orders,
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
    };
  }

  async updateOrderStatus(orderId: string, userId: string, userRole: UserRole, data: {
    status: OrderStatus;
    note?: string;
    paidBy?: 'CASH' | 'UPI';
  }) {
    const order = await this.getOrderById(orderId, userId, userRole);

    // Validate status transition
    const validTransitions: Record<OrderStatus, OrderStatus[]> = {
      PENDING: ['CONFIRMED', 'CANCELLED'],
      CONFIRMED: ['PREPARING', 'CANCELLED'],
      PREPARING: ['READY_FOR_PICKUP', 'CANCELLED'],
      READY_FOR_PICKUP: ['DRIVER_ASSIGNED', 'CANCELLED'],
      DRIVER_ASSIGNED: ['PICKED_UP', 'CANCELLED'],
      PICKED_UP: ['IN_TRANSIT', 'CANCELLED'],
      IN_TRANSIT: ['DELIVERED', 'CANCELLED'],
      DELIVERED: ['REFUNDED'],
      CANCELLED: [],
      REFUNDED: [],
    };

    // Collection orders have no rider: the store hands them over directly.
    const allowed = order.deliveryType === 'PICKUP' && order.status === 'READY_FOR_PICKUP'
      ? ['DELIVERED', 'CANCELLED']
      : validTransitions[order.status as OrderStatus] || [];
    if (data.status === 'CANCELLED' && ['CANCELLED', 'DELIVERED', 'REFUNDED'].includes(order.status)) {
      throw fail(400, 'This order can no longer be cancelled');
    }
    if (!allowed.includes(data.status)) {
      throw new Error(`INVALID_STATUS_TRANSITION: Cannot change from ${order.status} to ${data.status}`);
    }

    // Role-based permissions
    if (userRole === 'CUSTOMER') {
      if (data.status !== 'CANCELLED') {
        throw new Error('CUSTOMER_CAN_ONLY_CANCEL');
      }
      if (!['PENDING', 'CONFIRMED'].includes(order.status)) {
        throw new Error('CANNOT_CANCEL_AT_THIS_STAGE');
      }
    }

    if (userRole === 'MERCHANT') {
      const merchantStatuses = ['CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'CANCELLED'];
      const handover = order.deliveryType === 'PICKUP' && data.status === 'DELIVERED';
      if (data.status === 'CANCELLED' && ['PICKED_UP', 'IN_TRANSIT'].includes(order.status)) {
        throw fail(400, 'The rider already has this order');
      }
      if (!handover && !merchantStatuses.includes(data.status)) {
        throw new Error('MERCHANT_INVALID_STATUS');
      }
    }

    if (userRole === 'DRIVER') {
      const driverStatuses = ['PICKED_UP', 'IN_TRANSIT', 'DELIVERED'];
      if (!driverStatuses.includes(data.status)) {
        throw new Error('DRIVER_INVALID_STATUS');
      }
    }

    // Whoever hands over says how the customer actually paid.
    const delivering = data.status === 'DELIVERED';
    if (delivering && order.paymentMethod === 'UPI' && !data.paidBy) throw fail(400, 'Say how the customer paid: UPI or cash');
    if (delivering && data.paidBy === 'UPI' && !readUpi()) throw fail(400, 'UPI is not set up');
    const paidBy = delivering ? data.paidBy ?? order.paymentMethod : undefined;

    const previousStatus = order.status;
    const updatedOrder = await this.fastify.prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        // Matching the old status stops two people moving the same order at once.
        where: { id: orderId, status: previousStatus },
        data: {
          status: data.status,
          paymentStatus: paidBy === 'CASH' || paidBy === 'UPI' ? 'COMPLETED' : undefined,
          paymentMethod: paidBy ?? undefined,
          actualDeliveryTime: data.status === 'DELIVERED' ? new Date() : undefined,
          cancelledAt: data.status === 'CANCELLED' ? new Date() : undefined,
          cancellationReason: data.status === 'CANCELLED' ? data.note : undefined,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          status: data.status,
          note: data.note,
          changedBy: userId,
        },
      });

      if (data.status === 'CANCELLED') {
        for (const item of await tx.orderItem.findMany({ where: { orderId } })) {
          await tx.product.updateMany({
            where: { id: item.productId, stockQuantity: { not: null } },
            data: { stockQuantity: { increment: item.quantity } },
          });
        }
      }

      // If delivered, update loyalty points
      if (data.status === 'DELIVERED') {
        await this.awardLoyaltyPoints(tx, order.customerId, order.total);
      }

      return updated;
    }).catch((error: any) => {
      if (error?.code === 'P2025') throw fail(409, 'This order was just updated. Refresh and try again.');
      throw error;
    });

    orderChanged(this.fastify, orderId);

    return updatedOrder;
  }

  async assignDriver(orderId: string, driverId: string, userId: string, userRole: UserRole) {
    const order = await this.fastify.prisma.order.findUnique({
      where: { id: orderId },
      include: { merchant: true },
    });

    if (!order) {
      throw new Error('ORDER_NOT_FOUND');
    }

    if (userRole !== 'ADMIN' && order.merchant.userId !== userId) {
      throw new Error('UNAUTHORIZED');
    }

    if (order.status !== 'READY_FOR_PICKUP') {
      throw new Error('ORDER_NOT_READY_FOR_PICKUP');
    }
    if (order.deliveryType !== 'DELIVERY') throw fail(400, 'Collection orders do not need a rider');

    const driver = await this.fastify.prisma.driverProfile.findUnique({
      where: { userId: driverId },
    });

    if (!driver || !driver.isOnline || !driver.isAvailable) {
      throw new Error('DRIVER_NOT_AVAILABLE');
    }

    await claimJob(this.fastify.prisma, orderId, driverId, userId).catch((error: any) => {
      if (error?.statusCode === 409) throw fail(400, 'That rider is busy or the job has been taken');
      throw error;
    });
    return this.fastify.prisma.order.findUnique({ where: { id: orderId } });
  }

  async updateDriverLocation(orderId: string, driverId: string, data: {
    latitude: number;
    longitude: number;
    heading?: number;
    speed?: number;
  }) {
    const order = await this.fastify.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order || order.driverId !== driverId) {
      throw new Error('ORDER_NOT_FOUND_OR_NOT_ASSIGNED');
    }

    if (!['DRIVER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(order.status)) {
      throw new Error('INVALID_ORDER_STATUS_FOR_LOCATION_UPDATE');
    }

    const locationUpdate = await this.fastify.prisma.driverLocationUpdate.create({
      data: {
        orderId,
        driverId,
        latitude: data.latitude,
        longitude: data.longitude,
        heading: data.heading,
        speed: data.speed,
      },
    });

    // Keep the rider's own position current too (the admin live map and nearby-job search read it).
    await this.fastify.prisma.driverProfile.updateMany({
      where: { userId: driverId },
      data: { currentLat: data.latitude, currentLng: data.longitude, lastLocationUpdate: new Date() },
    });
    // Tell the customer's tracking page and the admins that the rider moved.
    publish({ type: 'location', orderId }, { users: [order.customerId], roles: ['ADMIN'] });

    // Notify customer via WebSocket
    // this.fastify.io?.to(`order:${orderId}`).emit('driver:location:updated', locationUpdate);

    return locationUpdate;
  }

  async rateOrder(orderId: string, userId: string, data: { rating: number; comment?: string; images?: string[] }) {
    const order = await this.fastify.prisma.order.findUnique({
      where: { id: orderId },
      include: { merchant: true, review: true },
    });

    if (!order) {
      throw new Error('ORDER_NOT_FOUND');
    }

    if (order.customerId !== userId) {
      throw new Error('UNAUTHORIZED');
    }

    if (order.status !== 'DELIVERED') {
      throw new Error('CAN_ONLY_RATE_DELIVERED_ORDERS');
    }

    if (order.review) {
      throw new Error('ALREADY_RATED');
    }

    return this.fastify.prisma.$transaction(async (tx) => {
      const review = await tx.review.create({
        data: {
          orderId,
          customerId: userId,
          merchantId: order.merchantId,
          rating: data.rating,
          comment: data.comment,
          images: JSON.stringify(data.images || []),
        },
      });

      // Update merchant rating
      const reviews = await tx.review.findMany({
        where: { merchantId: order.merchantId },
        select: { rating: true },
      });
      const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;

      await tx.merchant.update({
        where: { id: order.merchantId },
        data: { rating: avgRating, reviewCount: reviews.length },
      });

      return review;
    });
  }

  async cancelOrder(orderId: string, userId: string, userRole: UserRole, reason: string) {
    return this.updateOrderStatus(orderId, userId, userRole, { status: 'CANCELLED' as OrderStatus, note: reason });
  }

  async getOrderTracking(orderId: string, userId: string, userRole: UserRole) {
    const order = await this.getOrderById(orderId, userId, userRole);

    const locationUpdates = await this.fastify.prisma.driverLocationUpdate.findMany({
      where: { orderId },
      orderBy: { createdAt: 'asc' },
    });

    return {
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        deliveryType: order.deliveryType,
        estimatedDeliveryTime: order.estimatedDeliveryTime,
        scheduledFor: order.scheduledFor,
        actualDeliveryTime: order.actualDeliveryTime,
        merchant: order.merchant,
        driver: order.driver,
        deliveryAddress: order.deliveryAddress,
      },
      locationUpdates,
    };
  }

  private async awardLoyaltyPoints(tx: Prisma.TransactionClient, userId: string, amount: number) {
    const points = Math.floor(amount / 10); // 1 point per ₹10

    const account = await tx.loyaltyAccount.upsert({
      where: { userId },
      create: { userId, points, totalEarned: points },
      update: { points: { increment: points }, totalEarned: { increment: points } },
    });

    await tx.loyaltyTransaction.create({
      data: {
        accountId: account.id,
        type: 'EARN',
        points,
        description: `Earned from order`,
      },
    });
  }

  async getOrderStats(userId: string, userRole: UserRole) {
    let where: any = {};

    if (userRole === 'CUSTOMER') {
      where.customerId = userId;
    } else if (userRole === 'MERCHANT') {
      const merchant = await this.fastify.prisma.merchant.findUnique({ where: { userId } });
      if (!merchant) throw new Error('MERCHANT_NOT_FOUND');
      where.merchantId = merchant.id;
    } else if (userRole === 'DRIVER') {
      where.driverId = userId;
    }

    const [total, pending, delivered, cancelled] = await Promise.all([
      this.fastify.prisma.order.count({ where }),
      this.fastify.prisma.order.count({ where: { ...where, status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'DRIVER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'] } } }),
      this.fastify.prisma.order.count({ where: { ...where, status: 'DELIVERED' } }),
      this.fastify.prisma.order.count({ where: { ...where, status: 'CANCELLED' } }),
    ]);

    return { total, pending, delivered, cancelled };
  }
}