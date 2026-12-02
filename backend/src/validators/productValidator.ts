import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

const imageUrlSchema = z
  .string()
  .trim()
  .url('Must be a valid http/https image URL')
  .refine((u) => u.startsWith('http://') || u.startsWith('https://'), {
    message: 'Image URL must use http or https protocol',
  });

const specificationSchema = z.object({
  key: z.string().trim().min(1, 'Specification key required').max(80),
  value: z.string().trim().min(1, 'Specification value required').max(240),
  unit: z.string().trim().max(40).optional(),
});

const productImageSchema = z.object({
  url: imageUrlSchema,
  publicId: z.string().trim().max(200).optional(),
  alt: z.string().trim().max(200).optional(),
  isCover: z.boolean().optional().default(false),
  order: z.coerce.number().int().min(0).optional().default(0),
});

const productVariantSchema = z.object({
  sku: z.string().trim().min(2).max(64).toUpperCase(),
  name: z.string().trim().min(1).max(120),
  attributes: z.record(z.string().trim().max(60)).optional().default({}),
  price: z.coerce.number().min(0),
  stockQuantity: z.coerce.number().int().min(0),
  imageUrl: imageUrlSchema.optional().or(z.literal('')),
  isActive: z.boolean().optional().default(true),
});

export const createProductSchema = z
  .object({
    name: z.string().trim().min(2, 'Product name must be at least 2 characters').max(180),
    slug: z.string().trim().max(200).optional(),
    sku: z
      .string()
      .trim()
      .min(2, 'SKU must be at least 2 characters')
      .max(64)
      .toUpperCase(),
    barcode: z.string().trim().max(64).optional().default(''),
    brand: z.string().trim().min(1).max(100).optional().default('CatalogX Studio'),
    categoryId: z.string().regex(objectIdRegex, 'Valid categoryId is required'),
    subcategoryId: z
      .string()
      .regex(objectIdRegex, 'Invalid subcategoryId')
      .nullable()
      .optional()
      .default(null),
    collectionIds: z
      .array(z.string().regex(objectIdRegex, 'Invalid collectionId'))
      .optional()
      .default([]),
    shortDescription: z.string().trim().max(400).optional().default(''),
    detailedDescription: z.string().trim().max(8000).optional().default(''),
    costPrice: z.coerce.number().min(0, 'Cost price cannot be negative').default(0),
    mrp: z.coerce.number().min(0, 'MRP cannot be negative'),
    sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative'),
    currency: z.string().trim().toUpperCase().max(5).optional().default('INR'),
    taxRate: z.coerce.number().min(0).max(100).optional().default(0),
    stockManagementMode: z.enum(['product', 'variant']).optional().default('product'),
    stockQuantity: z.coerce.number().int('Stock must be an integer').min(0, 'Stock cannot be negative').default(0),
    lowStockThreshold: z.coerce.number().int().min(0).default(5),
    specifications: z.array(specificationSchema).optional().default([]),
    images: z.array(productImageSchema).optional().default([]),
    variants: z.array(productVariantSchema).optional().default([]),
    tags: z.array(z.string().trim().min(1).max(50)).max(30).optional().default([]),
    seoTitle: z.string().trim().max(160).optional().default(''),
    seoDescription: z.string().trim().max(320).optional().default(''),
    status: z.enum(['draft', 'published', 'archived']).optional().default('draft'),
    isFeatured: z.boolean().optional().default(false),
  })
  .refine((data) => data.mrp >= data.sellingPrice, {
    message: 'MRP must be greater than or equal to Selling Price',
    path: ['mrp'],
  })
  .refine(
    (data) => {
      const skus = data.variants.map((v) => v.sku.toUpperCase());
      return new Set(skus).size === skus.length;
    },
    {
      message: 'Duplicate variant SKUs are not allowed within the same product',
      path: ['variants'],
    }
  );

export const updateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(180).optional(),
    slug: z.string().trim().max(200).optional(),
    sku: z.string().trim().min(2).max(64).toUpperCase().optional(),
    barcode: z.string().trim().max(64).optional(),
    brand: z.string().trim().min(1).max(100).optional(),
    categoryId: z.string().regex(objectIdRegex, 'Invalid categoryId').optional(),
    subcategoryId: z.string().regex(objectIdRegex, 'Invalid subcategoryId').nullable().optional(),
    collectionIds: z.array(z.string().regex(objectIdRegex, 'Invalid collectionId')).optional(),
    shortDescription: z.string().trim().max(400).optional(),
    detailedDescription: z.string().trim().max(8000).optional(),
    costPrice: z.coerce.number().min(0, 'Cost price cannot be negative').optional(),
    mrp: z.coerce.number().min(0, 'MRP cannot be negative').optional(),
    sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative').optional(),
    currency: z.string().trim().toUpperCase().max(5).optional(),
    taxRate: z.coerce.number().min(0).max(100).optional(),
    stockManagementMode: z.enum(['product', 'variant']).optional(),
    stockQuantity: z.coerce.number().int().min(0, 'Stock cannot be negative').optional(),
    lowStockThreshold: z.coerce.number().int().min(0).optional(),
    specifications: z.array(specificationSchema).optional(),
    images: z.array(productImageSchema).optional(),
    variants: z.array(productVariantSchema).optional(),
    tags: z.array(z.string().trim().min(1).max(50)).max(30).optional(),
    seoTitle: z.string().trim().max(160).optional(),
    seoDescription: z.string().trim().max(320).optional(),
    status: z.enum(['draft', 'published', 'archived']).optional(),
    isFeatured: z.boolean().optional(),
  })
  .refine(
    (data) => {
      if (data.mrp !== undefined && data.sellingPrice !== undefined) {
        return data.mrp >= data.sellingPrice;
      }
      return true;
    },
    {
      message: 'MRP must be greater than or equal to Selling Price',
      path: ['mrp'],
    }
  )
  .refine(
    (data) => {
      if (!data.variants) return true;
      const skus = data.variants.map((v) => v.sku.toUpperCase());
      return new Set(skus).size === skus.length;
    },
    {
      message: 'Duplicate variant SKUs are not allowed within the same product',
      path: ['variants'],
    }
  );

export const productStatusSchema = z.object({
  status: z.enum(['draft', 'published', 'archived']),
});

export const bulkProductActionSchema = z.object({
  productIds: z.array(z.string().regex(objectIdRegex)).min(1).max(100),
  action: z.enum([
    'publish',
    'draft',
    'archive',
    'delete',
    'restore',
    'assign_category',
    'adjust_price_percent',
  ]),
  categoryId: z.string().regex(objectIdRegex).optional(),
  pricePercentDelta: z.coerce.number().min(-90).max(500).optional(),
});

export const productQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(100).optional(),
  collection: z.string().trim().max(100).optional(),
  brand: z.string().trim().max(100).optional(),
  availability: z.enum(['in_stock', 'low_stock', 'out_of_stock', 'all']).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  status: z.enum(['draft', 'published', 'archived', 'deleted', 'all']).optional(),
  featured: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  sort: z
    .enum([
      'newest',
      'oldest',
      'price_asc',
      'price_desc',
      'name_asc',
      'name_desc',
      'popular',
      'rating_desc',
      'stock_asc',
      'health_asc',
    ])
    .optional()
    .default('newest'),
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(12),
});
