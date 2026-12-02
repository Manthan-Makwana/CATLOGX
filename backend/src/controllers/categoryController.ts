import type { Request, Response } from 'express';
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listCollections,
  createCollection,
  updateCollection,
  deleteCollection,
} from '../services/categoryService.js';
import { Category } from '../models/Category.js';
import { AppError } from '../utils/errors.js';
import { sendSuccess } from '../utils/http.js';

export async function getCategories(_req: Request, res: Response): Promise<void> {
  const categories = await listCategories(false);
  sendSuccess(res, { data: categories });
}

export async function getCategoryById(req: Request, res: Response): Promise<void> {
  const category = await Category.findById(String(req.params.id)).lean();
  if (!category) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }
  sendSuccess(res, { data: category });
}

export async function postCategory(req: Request, res: Response): Promise<void> {
  const created = await createCategory(req.body, req.user!);
  sendSuccess(res, { statusCode: 201, data: created, message: 'Category created' });
}

export async function patchCategory(req: Request, res: Response): Promise<void> {
  const updated = await updateCategory(String(req.params.id), req.body, req.user!);
  sendSuccess(res, { data: updated, message: 'Category updated' });
}

export async function removeCategory(req: Request, res: Response): Promise<void> {
  const reassignToCategoryId =
    typeof req.body?.reassignToCategoryId === 'string'
      ? req.body.reassignToCategoryId
      : typeof req.query?.reassignToCategoryId === 'string'
        ? req.query.reassignToCategoryId
        : undefined;

  await deleteCategory(String(req.params.id), reassignToCategoryId, req.user!);
  sendSuccess(res, { data: { deleted: true }, message: 'Category deleted' });
}

export async function getCollections(_req: Request, res: Response): Promise<void> {
  const collections = await listCollections(false);
  sendSuccess(res, { data: collections });
}

export async function postCollection(req: Request, res: Response): Promise<void> {
  const created = await createCollection(req.body, req.user!);
  sendSuccess(res, { statusCode: 201, data: created, message: 'Collection created' });
}

export async function patchCollection(req: Request, res: Response): Promise<void> {
  const updated = await updateCollection(String(req.params.id), req.body, req.user!);
  sendSuccess(res, { data: updated, message: 'Collection updated' });
}

export async function removeCollection(req: Request, res: Response): Promise<void> {
  await deleteCollection(String(req.params.id), req.user!);
  sendSuccess(res, { data: { deleted: true }, message: 'Collection deleted' });
}
