import { Router } from 'express';
import {
  getCollections,
  postCollection,
  patchCollection,
  removeCollection,
} from '../controllers/categoryController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import {
  createCollectionSchema,
  updateCollectionSchema,
} from '../validators/categoryValidator.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(getCollections)
);
router.post(
  '/',
  authorize('admin', 'catalog_manager'),
  validateBody(createCollectionSchema),
  asyncHandler(postCollection)
);
router.patch(
  '/:id',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  validateBody(updateCollectionSchema),
  asyncHandler(patchCollection)
);
router.delete(
  '/:id',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  asyncHandler(removeCollection)
);

export default router;
