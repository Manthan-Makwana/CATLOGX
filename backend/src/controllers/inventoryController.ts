import type { Request, Response } from 'express';
import {
  adjustInventoryAtomic,
  getInventoryOverview,
  getInventoryHistory,
} from '../services/inventoryService.js';
import { sendSuccess } from '../utils/http.js';

export async function listInventory(req: Request, res: Response): Promise<void> {
  const page = Number(req.query.page ?? 1) || 1;
  const limit = Number(req.query.limit ?? 20) || 20;
  const filterParam = req.query.filter;
  const filter =
    filterParam === 'low_stock' || filterParam === 'out_of_stock' ? filterParam : 'all';
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;

  const result = await getInventoryOverview({ page, limit, filter, search });
  sendSuccess(res, { data: result.items, meta: { pagination: result.pagination } });
}

export async function createInventoryAdjustment(req: Request, res: Response): Promise<void> {
  const result = await adjustInventoryAtomic(req.body, req.user!);
  sendSuccess(res, {
    statusCode: 201,
    data: result,
    message: 'Inventory adjusted successfully',
  });
}

export async function listInventoryHistory(req: Request, res: Response): Promise<void> {
  const page = Number(req.query.page ?? 1) || 1;
  const limit = Number(req.query.limit ?? 25) || 25;
  const productId = typeof req.query.productId === 'string' ? req.query.productId : undefined;
  const result = await getInventoryHistory(page, limit, productId);
  sendSuccess(res, { data: result.items, meta: { pagination: result.pagination } });
}
