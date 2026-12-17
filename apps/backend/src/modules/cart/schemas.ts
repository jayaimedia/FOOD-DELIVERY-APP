import { z } from 'zod';

// Seeded rows use readable ids (e.g. prod-chicken-65), so ids are not restricted to CUIDs.
const cuidSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'Invalid id');

export const addToCartSchema = z.object({
  body: z.object({
    productId: cuidSchema,
    quantity: z.number().int().min(1).max(99).default(1),
    notes: z.string().max(500).optional(),
  }),
});

export const updateCartItemSchema = z.object({
  body: z.object({
    quantity: z.number().int().min(0).max(99),
    notes: z.string().max(500).optional(),
  }),
  params: z.object({
    itemId: cuidSchema,
  }),
});

export const cartItemIdParamSchema = z.object({
  params: z.object({
    itemId: cuidSchema,
  }),
});

export const clearCartSchema = z.object({
  body: z.object({
    merchantId: cuidSchema.optional(),
  }).nullish(),
});

export type AddToCartInput = z.infer<typeof addToCartSchema>['body'];
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>['body'];
export type ClearCartInput = z.infer<typeof clearCartSchema>['body'];