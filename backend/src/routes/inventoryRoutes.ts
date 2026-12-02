import { Router } from 'express';
import {
  listInventory,
  createInventoryAdjustment,
  listInventoryHistory,
} from '../controllers/inventoryController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { inventoryAdjustmentSchema } from '../validators/operationsValidator.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(listInventory)
);
router.post(
  '/adjustments',
  authorize('admin', 'inventory_manager'),
  validateBody(inventoryAdjustmentSchema),
  asyncHandler(createInventoryAdjustment)
);
router.get(
  '/history',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(listInventoryHistory)
);

export default router;
