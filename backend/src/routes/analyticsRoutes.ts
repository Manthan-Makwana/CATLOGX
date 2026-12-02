import { Router } from 'express';
import {
  overviewAnalytics,
  categoriesAnalytics,
  inventoryAnalytics,
  priceDistributionAnalytics,
  productTrendsAnalytics,
  engagementAnalytics,
  searchInsightsAnalytics,
  customerAnalytics,
} from '../controllers/analyticsController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(authenticate);
router.use(authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'));

router.get('/overview', asyncHandler(overviewAnalytics));
router.get('/categories', asyncHandler(categoriesAnalytics));
router.get('/inventory', asyncHandler(inventoryAnalytics));
router.get('/price-distribution', asyncHandler(priceDistributionAnalytics));
router.get('/product-trends', asyncHandler(productTrendsAnalytics));
router.get('/engagement', asyncHandler(engagementAnalytics));
router.get('/search-insights', asyncHandler(searchInsightsAnalytics));
router.get('/customers', asyncHandler(customerAnalytics));

export default router;
