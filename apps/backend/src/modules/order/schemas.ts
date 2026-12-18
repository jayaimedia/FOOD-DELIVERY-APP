import { z } from 'zod';

// Seeded rows use readable ids (e.g. prod-chicken-65), so ids are not restricted to CUIDs.
const cuidSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'Invalid id');

export const createOrderSchema = z.object({
  body: z.object({
    deliveryType: z.enum(['DELIVERY', 'PICKUP']).default('DELIVERY'),
    deliveryAddressId: cuidSchema.optional(),
    paymentMethod: z.enum(['CARD', 'CASH', 'WALLET', 'UPI']).optional(),
    notes: z.string().max(1000).optional(),
    pickupTime: z.string().datetime().optional(),
    scheduledFor: z.string().datetime().optional(),
    couponCode: z.string().trim().min(3).max(20).optional(),
  }),
});

export const updateOrderStatusSchema = z.object({
  body: z.object({
    paidBy: z.enum(['CASH', 'UPI']).optional(),
    status: z.enum([
      'PENDING',
      'CONFIRMED',
      'PREPARING',
      'READY_FOR_PICKUP',
      'DRIVER_ASSIGNED',
      'PICKED_UP',
      'IN_TRANSIT',
      'DELIVERED',
      'CANCELLED',
      'REFUNDED',
    ]),
    note: z.string().max(500).optional(),
  }),
  params: z.object({
    id: cuidSchema,
  }),
});

export const assignDriverSchema = z.object({
  body: z.object({
    driverId: cuidSchema,
  }),
  params: z.object({
    id: cuidSchema,
  }),
});

export const updateDriverLocationSchema = z.object({
  body: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    heading: z.number().min(0).max(360).optional(),
    speed: z.number().min(0).optional(),
  }),
  params: z.object({
    id: cuidSchema,
  }),
});

export const orderIdParamSchema = z.object({
  params: z.object({
    id: cuidSchema,
  }),
});

export const orderQuerySchema = z.object({
  query: z.object({
    status: z.enum([
      'PENDING',
      'CONFIRMED',
      'PREPARING',
      'READY_FOR_PICKUP',
      'DRIVER_ASSIGNED',
      'PICKED_UP',
      'IN_TRANSIT',
      'DELIVERED',
      'CANCELLED',
      'REFUNDED',
    ]).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    sortBy: z.enum(['createdAt', 'total', 'status']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

export const rateOrderSchema = z.object({
  body: z.object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().max(1000).optional(),
    images: z.array(z.string().url()).max(5).default([]),
  }),
  params: z.object({
    id: cuidSchema,
  }),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>['body'];
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>['body'];
export type AssignDriverInput = z.infer<typeof assignDriverSchema>['body'];
export type UpdateDriverLocationInput = z.infer<typeof updateDriverLocationSchema>['body'];
export type OrderQueryInput = z.infer<typeof orderQuerySchema>['query'];
export type RateOrderInput = z.infer<typeof rateOrderSchema>['body'];