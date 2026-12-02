import { z } from 'zod';

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'User ID must be at least 3 characters')
  .max(30, 'User ID cannot exceed 30 characters')
  .regex(
    /^[a-z0-9._-]+$/,
    'User ID may only contain lowercase letters, numbers, dots, underscores, and hyphens'
  );

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().optional(),
    identifier: z.string().trim().toLowerCase().optional(),
    password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  })
  .refine((data) => Boolean(data.identifier || data.email), {
    message: 'Email or User ID is required',
    path: ['identifier'],
  });

export const registerCustomerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  username: usernameSchema,
  email: z.string().email('Valid email address is required').trim().toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    username: usernameSchema.optional(),
    email: z.string().email('Valid email address is required').trim().toLowerCase().optional(),
    phone: z.string().trim().max(30).optional(),
    bio: z.string().trim().max(300).optional(),
    currentPassword: z.string().min(6).max(128).optional(),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128).optional(),
  })
  .refine(
    (data) => {
      if (data.newPassword && !data.currentPassword) return false;
      return true;
    },
    {
      message: 'Current password is required to set a new password',
      path: ['currentPassword'],
    }
  );

export const deleteOwnAccountSchema = z.object({
  password: z.string().min(6, 'Confirm your current password to delete your account').max(128),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  username: usernameSchema.optional(),
  email: z.string().email().trim().toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  role: z.enum(['admin', 'catalog_manager', 'inventory_manager', 'viewer']),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  username: usernameSchema.optional(),
  role: z.enum(['admin', 'catalog_manager', 'inventory_manager', 'viewer', 'customer']).optional(),
  isActive: z.boolean().optional(),
});

const objectIdString = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid product ObjectId');

export const updatePreferencesSchema = z.object({
  wishlistProductIds: z.array(objectIdString).max(40).optional(),
  compareProductIds: z.array(objectIdString).max(4).optional(),
  recentlyViewedIds: z.array(objectIdString).max(8).optional(),
});
