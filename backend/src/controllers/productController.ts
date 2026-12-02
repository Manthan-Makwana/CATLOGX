import type { Request, Response } from 'express';
import {
  queryProductsWithAggregation,
  getAdminProductById,
  createProduct,
  updateProduct,
  softDeleteProduct,
  restoreProduct,
  permanentDeleteProduct,
  duplicateProduct,
  updateProductStatus,
  bulkUpdateProducts,
} from '../services/productService.js';
import { sendSuccess } from '../utils/http.js';
import type { ProductDiscoveryQuery } from '../aggregations/productAggregations.js';

export async function listAdminProducts(req: Request, res: Response): Promise<void> {
  const q = (req as Request & { validatedQuery: ProductDiscoveryQuery }).validatedQuery;
  const result = await queryProductsWithAggregation({ ...q, isPublic: false });
  sendSuccess(res, {
    data: result.items,
    meta: { pagination: result.pagination, facets: result.facets },
  });
}

export async function getProduct(req: Request, res: Response): Promise<void> {
  const product = await getAdminProductById(String(req.params.id));
  sendSuccess(res, { data: product });
}

export async function createNewProduct(req: Request, res: Response): Promise<void> {
  const created = await createProduct(req.body, req.user!);
  sendSuccess(res, { statusCode: 201, data: created, message: 'Product created' });
}

export async function updateExistingProduct(req: Request, res: Response): Promise<void> {
  const updated = await updateProduct(String(req.params.id), req.body, req.user!);
  sendSuccess(res, { data: updated, message: 'Product updated' });
}

export async function deleteProduct(req: Request, res: Response): Promise<void> {
  const deleted = await softDeleteProduct(String(req.params.id), req.user!);
  sendSuccess(res, { data: deleted, message: 'Product moved to Recovery Centre' });
}

export async function restoreDeletedProduct(req: Request, res: Response): Promise<void> {
  const restored = await restoreProduct(String(req.params.id), req.user!);
  sendSuccess(res, { data: restored, message: 'Product restored as draft' });
}

export async function permanentlyRemoveProduct(req: Request, res: Response): Promise<void> {
  await permanentDeleteProduct(String(req.params.id), req.user!);
  sendSuccess(res, { data: { deleted: true }, message: 'Product permanently deleted' });
}

export async function duplicateExistingProduct(req: Request, res: Response): Promise<void> {
  const copy = await duplicateProduct(String(req.params.id), req.user!);
  sendSuccess(res, { statusCode: 201, data: copy, message: 'Product duplicated' });
}

export async function patchProductStatus(req: Request, res: Response): Promise<void> {
  const updated = await updateProductStatus(String(req.params.id), req.body.status, req.user!);
  sendSuccess(res, { data: updated, message: 'Status updated' });
}

export async function bulkProductsAction(req: Request, res: Response): Promise<void> {
  const result = await bulkUpdateProducts(req.body, req.user!);
  sendSuccess(res, { data: result, message: 'Bulk action completed' });
}
