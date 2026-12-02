import { Router } from 'express';
import {
  listAdminProducts,
  getProduct,
  createNewProduct,
  updateExistingProduct,
  deleteProduct,
  restoreDeletedProduct,
  permanentlyRemoveProduct,
  duplicateExistingProduct,
  patchProductStatus,
  bulkProductsAction,
} from '../controllers/productController.js';
import {
  downloadImportTemplate,
  importPreview,
  importCommit,
} from '../controllers/operationsController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  validateBody,
  validateQuery,
  validateObjectIdParam,
} from '../middleware/validate.js';
import {
  createProductSchema,
  updateProductSchema,
  productQuerySchema,
  productStatusSchema,
  bulkProductActionSchema,
} from '../validators/productValidator.js';
import { spreadsheetUpload } from '../middleware/upload.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();

router.use(authenticate);

// Static routes MUST be registered before /:id
router.post(
  '/bulk',
  authorize('admin', 'catalog_manager'),
  validateBody(bulkProductActionSchema),
  asyncHandler(bulkProductsAction)
);
router.get(
  '/import/template',
  authorize('admin', 'catalog_manager'),
  asyncHandler(downloadImportTemplate)
);
router.post(
  '/import/preview',
  authorize('admin', 'catalog_manager'),
  spreadsheetUpload.single('file'),
  asyncHandler(importPreview)
);
router.post(
  '/import/commit',
  authorize('admin', 'catalog_manager'),
  asyncHandler(importCommit)
);

router.get(
  '/',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  validateQuery(productQuerySchema),
  asyncHandler(listAdminProducts)
);
router.post(
  '/',
  authorize('admin', 'catalog_manager'),
  validateBody(createProductSchema),
  asyncHandler(createNewProduct)
);

router.get(
  '/:id',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  validateObjectIdParam('id'),
  asyncHandler(getProduct)
);
router.put(
  '/:id',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  validateBody(updateProductSchema),
  asyncHandler(updateExistingProduct)
);
router.patch(
  '/:id',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  validateBody(updateProductSchema),
  asyncHandler(updateExistingProduct)
);
router.delete(
  '/:id',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  asyncHandler(deleteProduct)
);
router.delete(
  '/:id/permanent',
  authorize('admin'),
  validateObjectIdParam('id'),
  asyncHandler(permanentlyRemoveProduct)
);
router.post(
  '/:id/duplicate',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  asyncHandler(duplicateExistingProduct)
);
router.post(
  '/:id/restore',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  asyncHandler(restoreDeletedProduct)
);
router.patch(
  '/:id/status',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  validateBody(productStatusSchema),
  asyncHandler(patchProductStatus)
);

export default router;
