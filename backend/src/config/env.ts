import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MONGODB_URI: z.string().optional().default(''),
  JWT_SECRET: z.string().optional().default(''),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  APP_PUBLIC_URL: z.string().default('http://localhost:5173'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  allowedOrigins: parsed.data.CLIENT_URL.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

export function assertProductionEnv(): void {
  if (env.NODE_ENV === 'test') return;

  if (!env.MONGODB_URI) {
    throw new Error(
      'MONGODB_URI is required. Set your MongoDB Atlas connection string in backend/.env before starting the server.'
    );
  }
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 16) {
    throw new Error(
      'JWT_SECRET is required (minimum 16 characters). Configure JWT_SECRET in backend/.env.'
    );
  }
}
