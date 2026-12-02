import { Router } from 'express';
import {
  getCategories,
  getCategoryById,
  postCategory,
  patchCategory,
  removeCategory,
} from '../controllers/categoryController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import {
  createCategorySchema,
  updateCategorySchema,
} from '../validators/categoryValidator.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(getCategories)
);
router.get(
  '/:id',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  validateObjectIdParam('id'),
  asyncHandler(getCategoryById)
);
router.post(
  '/',
  authorize('admin', 'catalog_manager'),
  validateBody(createCategorySchema),
  asyncHandler(postCategory)
);
router.patch(
  '/:id',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  validateBody(updateCategorySchema),
  asyncHandler(patchCategory)
);
router.delete(
  '/:id',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  asyncHandler(removeCategory)
);

export default router;
