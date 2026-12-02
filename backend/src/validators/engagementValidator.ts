import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const createEnquirySchema = z.object({
  customerName: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  customerEmail: z.string().trim().email('Valid email address is required').max(160),
  customerPhone: z.string().trim().max(40).optional().default(''),
  companyName: z.string().trim().max(140).optional().default(''),
  message: z.string().trim().max(2000).optional().default(''),
  source: z
    .enum(['product_detail', 'compare_tray', 'wishlist', 'shortlist'])
    .optional()
    .default('product_detail'),
  items: z
    .array(
      z.object({
        productId: z.string().regex(objectIdRegex, 'Valid productId is required'),
        variantSku: z.string().trim().toUpperCase().max(64).optional(),
        quantity: z.coerce.number().int().min(1).max(100000).default(1),
      })
    )
    .min(1, 'At least one product item is required')
    .max(40),
});

export const updateEnquiryAdminSchema = z.object({
  status: z.enum(['new', 'contacted', 'quoted', 'closed']).optional(),
  staffNotes: z.string().trim().max(2000).optional(),
  quotedTotal: z.coerce.number().min(0).nullable().optional(),
});

export const createAlertSchema = z.object({
  productId: z.string().regex(objectIdRegex, 'Valid productId is required'),
  variantSku: z.string().trim().toUpperCase().max(64).nullable().optional().default(null),
  alertType: z.enum(['back_in_stock', 'price_drop']),
  targetPrice: z.coerce.number().min(0).nullable().optional().default(null),
});

export const upsertReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(140).optional().default(''),
  comment: z.string().trim().min(4, 'Review must be at least 4 characters').max(1500),
});

export const createQuestionSchema = z.object({
  question: z.string().trim().min(5, 'Question must be at least 5 characters').max(600),
});

export const adminReviewUpdateSchema = z.object({
  status: z.enum(['published', 'hidden']),
});

export const adminQuestionUpdateSchema = z.object({
  answer: z.string().trim().max(1500).optional(),
  status: z.enum(['published', 'hidden']).optional(),
});

export const createShortlistSchema = z.object({
  title: z.string().trim().min(2, 'Shortlist title must be at least 2 characters').max(120),
  notes: z.string().trim().max(1000).optional().default(''),
  isPublic: z.boolean().optional().default(true),
  items: z
    .array(
      z.object({
        productId: z.string().regex(objectIdRegex, 'Valid productId is required'),
        variantSku: z.string().trim().toUpperCase().max(64).optional(),
        quantity: z.coerce.number().int().min(1).max(10000).optional().default(1),
        note: z.string().trim().max(240).optional().default(''),
      })
    )
    .min(1, 'Include at least 1 product in the shortlist')
    .max(50),
});

export const updateShortlistSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
  isPublic: z.boolean().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().regex(objectIdRegex, 'Valid productId is required'),
        variantSku: z.string().trim().toUpperCase().max(64).optional(),
        quantity: z.coerce.number().int().min(1).max(10000).optional().default(1),
        note: z.string().trim().max(240).optional().default(''),
      })
    )
    .min(1)
    .max(50)
    .optional(),
});

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((u) => u === '' || u.startsWith('http://') || u.startsWith('https://'), {
    message: 'Evidence URL must start with http:// or https://',
  })
  .optional()
  .default('');

export const createSupportTicketSchema = z.object({
  category: z.enum([
    'quality_defect',
    'delivery_damage',
    'billing_pricing',
    'product_spec',
    'trade_partnership',
    'legal_privacy',
  ]),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional().default('normal'),
  customerName: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  customerEmail: z.string().trim().email('Valid email address is required').max(160),
  customerPhone: z.string().trim().max(40).optional().default(''),
  productSku: z.string().trim().toUpperCase().max(64).optional().default(''),
  productName: z.string().trim().max(200).optional().default(''),
  orderOrBatchRef: z.string().trim().max(100).optional().default(''),
  evidenceUrl: optionalHttpUrlSchema,
  subject: z.string().trim().min(4, 'Subject must be at least 4 characters').max(180),
  description: z.string().trim().min(10, 'Please share at least 10 characters of detail').max(3000),
});

export const trackSupportTicketSchema = z.object({
  ticketNumber: z.string().trim().min(4, 'Ticket ID is required').max(30).toUpperCase(),
  email: z.string().trim().email('Valid email address is required').max(160),
});

export const updateSupportTicketAdminSchema = z.object({
  status: z.enum(['open', 'investigating', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  resolutionReply: z.string().trim().max(2500).optional(),
  staffNotes: z.string().trim().max(2000).optional(),
});
