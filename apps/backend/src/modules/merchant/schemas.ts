import { z } from 'zod';

// CUID regex pattern (c + 24 alphanumeric chars)
// Seeded rows use readable ids (e.g. prod-chicken-65), so ids are not restricted to CUIDs.
const cuidSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'Invalid id');

// A picture is an https link or an uploaded photo; empty removes it.
const imageLink = z.string().max(2000).regex(/^(https:\/\/\S+|\/api\/v1\/uploads\/[a-f0-9]{32}\.jpg)$/, 'Use a picture link that starts with https://');
const changedImage = z.union([imageLink, z.literal('').transform(() => null)]).optional();

// z.coerce.boolean() would read the string "false" as true.
const queryBoolean = z.enum(['true', 'false']).transform(v => v === 'true').optional();

export const createMerchantSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required').max(100),
    description: z.string().max(1000).optional(),
    phone: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number'),
    email: z.string().email('Invalid email address'),
    address: z.string().min(1, 'Address is required').max(200),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    cuisineTypes: z.array(z.string()).min(1, 'At least one cuisine type is required'),
    deliveryRadius: z.number().min(0.5).max(50).default(5),
    minOrderAmount: z.number().min(0).default(0),
    deliveryFee: z.number().min(0).default(0),
    estimatedPrepTime: z.number().min(5).max(120).default(30),
    opensAt: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
    closesAt: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
    schedule: z.array(z.object({
      dayOfWeek: z.number().min(0).max(6),
      opensAt: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/),
      closesAt: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/),
      isClosed: z.boolean().default(false),
    })).optional(),
  }),
});

export const updateMerchantSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(1000).optional(),
    phone: z.string().regex(/^\+?[1-9]\d{1,14}$/).optional(),
    email: z.string().email().optional(),
    address: z.string().min(1).max(200).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    cuisineTypes: z.array(z.string()).optional(),
    deliveryRadius: z.number().min(0.5).max(50).optional(),
    minOrderAmount: z.number().min(0).optional(),
    deliveryFee: z.number().min(0).optional(),
    estimatedPrepTime: z.number().min(5).max(120).optional(),
    opensAt: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
    closesAt: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
    coverImageUrl: changedImage,
    isOpen: z.boolean().optional(),
  }),
});

export const createCategorySchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required').max(50),
    description: z.string().max(500).optional(),
    imageUrl: z.string().url().optional(),
    displayOrder: z.number().int().min(0).default(0),
  }),
});

export const updateCategorySchema = z.object({
  body: z.object({
    name: z.string().min(1).max(50).optional(),
    description: z.string().max(500).optional(),
    imageUrl: z.string().url().optional(),
    displayOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  }),
  params: z.object({
    categoryId: cuidSchema,
  }),
});

export const createProductSchema = z.object({
  body: z.object({
    categoryId: cuidSchema.optional(),
    name: z.string().min(1, 'Name is required').max(100),
    description: z.string().max(1000).optional(),
    imageUrl: imageLink.optional(),
    price: z.number().positive('Price must be positive'),
    originalPrice: z.number().positive().optional(),
    isVegetarian: z.boolean().default(false),
    isVegan: z.boolean().default(false),
    isGlutenFree: z.boolean().default(false),
    isSpicy: z.boolean().default(false),
    allergens: z.array(z.string()).default([]),
    calories: z.number().int().positive().optional(),
    prepTime: z.number().int().min(1).max(60).default(10),
    stockQuantity: z.number().int().min(0).optional(),
  }),
});

export const updateProductSchema = z.object({
  body: z.object({
    categoryId: cuidSchema.optional().nullable(),
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(1000).optional(),
    imageUrl: changedImage,
    moreImages: z.array(imageLink).max(4).optional(),
    price: z.number().positive().optional(),
    originalPrice: z.number().positive().optional().nullable(),
    isVegetarian: z.boolean().optional(),
    isVegan: z.boolean().optional(),
    isGlutenFree: z.boolean().optional(),
    isSpicy: z.boolean().optional(),
    allergens: z.array(z.string()).optional(),
    calories: z.number().int().positive().optional().nullable(),
    prepTime: z.number().int().min(1).max(60).optional(),
    isAvailable: z.boolean().optional(),
    stockQuantity: z.number().int().min(0).optional().nullable(),
    displayOrder: z.number().int().min(0).optional(),
  }),
  params: z.object({
    productId: cuidSchema,
  }),
});

export const merchantIdParamSchema = z.object({
  params: z.object({
    id: cuidSchema,
  }),
});

export const merchantQuerySchema = z.object({
  query: z.object({
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    radius: z.coerce.number().min(0.5).max(50).default(5),
    cuisine: z.string().optional(),
    search: z.string().optional(),
    isOpen: queryBoolean,
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    sortBy: z.enum(['rating', 'deliveryFee', 'estimatedPrepTime', 'distance']).default('rating'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

export const productQuerySchema = z.object({
  query: z.object({
    categoryId: cuidSchema.optional(),
    search: z.string().optional(),
    isVegetarian: queryBoolean,
    isVegan: queryBoolean,
    isGlutenFree: queryBoolean,
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    sortBy: z.enum(['name', 'price', 'displayOrder']).default('displayOrder'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  }),
  params: z.object({
    merchantId: cuidSchema,
  }),
});

export type CreateMerchantInput = z.infer<typeof createMerchantSchema>['body'];
export type UpdateMerchantInput = z.infer<typeof updateMerchantSchema>['body'];
export type CreateCategoryInput = z.infer<typeof createCategorySchema>['body'];
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>['body'];
export type CreateProductInput = z.infer<typeof createProductSchema>['body'];
export type UpdateProductInput = z.infer<typeof updateProductSchema>['body'];
export type MerchantQueryInput = z.infer<typeof merchantQuerySchema>['query'];
export type ProductQueryInput = z.infer<typeof productQuerySchema>['query'];