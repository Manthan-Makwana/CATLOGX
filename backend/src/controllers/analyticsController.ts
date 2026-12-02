import type { Request, Response } from 'express';
import {
  getOverviewAnalytics,
  getCategoryAnalytics,
  getInventoryAnalytics,
  getPriceDistributionAnalytics,
  getProductTrendsAnalytics,
  getEngagementAnalytics,
  getSearchInsightsAnalytics,
  getCustomerAnalytics,
} from '../services/analyticsService.js';
import { sendSuccess } from '../utils/http.js';

export async function overviewAnalytics(_req: Request, res: Response): Promise<void> {
  const data = await getOverviewAnalytics();
  sendSuccess(res, { data });
}

export async function categoriesAnalytics(_req: Request, res: Response): Promise<void> {
  const data = await getCategoryAnalytics();
  sendSuccess(res, { data });
}

export async function inventoryAnalytics(_req: Request, res: Response): Promise<void> {
  const data = await getInventoryAnalytics();
  sendSuccess(res, { data });
}

export async function priceDistributionAnalytics(_req: Request, res: Response): Promise<void> {
  const data = await getPriceDistributionAnalytics();
  sendSuccess(res, { data });
}

export async function productTrendsAnalytics(_req: Request, res: Response): Promise<void> {
  const data = await getProductTrendsAnalytics();
  sendSuccess(res, { data });
}

export async function engagementAnalytics(req: Request, res: Response): Promise<void> {
  const days = Math.min(365, Math.max(7, Number(req.query.days ?? 30) || 30));
  const data = await getEngagementAnalytics(days);
  sendSuccess(res, { data });
}

export async function searchInsightsAnalytics(req: Request, res: Response): Promise<void> {
  const days = Math.min(365, Math.max(7, Number(req.query.days ?? 30) || 30));
  const data = await getSearchInsightsAnalytics(days);
  sendSuccess(res, { data });
}

export async function customerAnalytics(req: Request, res: Response): Promise<void> {
  const page = Math.max(1, Number(req.query.page ?? 1) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 15) || 15));
  const data = await getCustomerAnalytics(page, limit);
  sendSuccess(res, { data });
}
