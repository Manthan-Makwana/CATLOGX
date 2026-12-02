import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(100),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(500).optional().default(''),
  imageUrl: z.string().trim().url().optional().or(z.literal('')).default(''),
  parentId: z.string().regex(objectIdRegex).nullable().optional().default(null),
  isActive: z.boolean().optional().default(true),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
});

export const updateCategorySchema = createCategorySchema.partial();

export const deleteCategorySchema = z.object({
  reassignToCategoryId: z.string().regex(objectIdRegex).optional(),
});

export const createCollectionSchema = z.object({
  name: z.string().trim().min(2, 'Collection name is required').max(120),
  slug: z.string().trim().max(140).optional(),
  description: z.string().trim().max(1000).optional().default(''),
  coverImage: z.string().trim().url().optional().or(z.literal('')).default(''),
  type: z.enum(['featured', 'seasonal', 'editorial', 'standard']).optional().default('standard'),
  isFeatured: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(true),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
  productOrder: z.array(z.string().regex(objectIdRegex)).optional().default([]),
});

export const updateCollectionSchema = createCollectionSchema.partial();
