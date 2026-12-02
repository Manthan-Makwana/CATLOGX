import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const inventoryAdjustmentSchema = z.object({
  productId: z.string().regex(objectIdRegex, 'Valid productId is required'),
  variantSku: z.string().trim().toUpperCase().nullable().optional().default(null),
  type: z.enum(['increase', 'decrease', 'set']),
  quantity: z.coerce.number().int('Quantity must be an integer').min(0, 'Quantity cannot be negative'),
  reason: z.enum([
    'restock',
    'sale',
    'damaged',
    'returned',
    'audit_correction',
    'initial_setup',
    'bulk_update',
  ]),
  notes: z.string().trim().max(400).optional().default(''),
});

export const mediaUrlSchema = z.object({
  url: z
    .string()
    .trim()
    .url('Valid URL is required')
    .refine((u) => u.startsWith('http://') || u.startsWith('https://'), {
      message: 'URL must use http or https',
    }),
  filename: z.string().trim().min(1).max(200).optional(),
  alt: z.string().trim().max(200).optional().default(''),
});

export const publicEventSchema = z.object({
  productId: z.string().regex(objectIdRegex, 'Valid productId is required'),
  eventType: z.enum(['view', 'enquiry_click', 'share', 'qr_scan']),
  variantSku: z.string().trim().max(64).optional(),
  source: z.string().trim().max(60).optional(),
});

export const settingsUpdateSchema = z.object({
  businessName: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().max(160).optional(),
  whatsappNumber: z.string().trim().min(6).max(30).optional(),
  supportEmail: z.string().email().trim().max(120).optional(),
  address: z.string().trim().max(300).optional(),
  currency: z.string().trim().toUpperCase().max(5).optional(),
  defaultLowStockThreshold: z.coerce.number().int().min(0).max(1000).optional(),
  businessLogoUrl: z.string().trim().url().optional().or(z.literal('')),
  catalogueFooterNote: z.string().trim().max(300).optional(),
  enablePublicEnquiry: z.boolean().optional(),
  enforcePublishHealthGate: z.boolean().optional(),
  minPublishHealthScore: z.coerce.number().int().min(0).max(100).optional(),
  requireImageToPublish: z.boolean().optional(),
});
