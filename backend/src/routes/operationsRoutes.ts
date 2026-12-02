import { Router } from 'express';
import {
  getInsights,
  listMediaAssets,
  uploadMediaFiles,
  registerExternalMediaUrl,
  deleteMediaAsset,
  previewReport,
  exportReport,
  listAuditLogs,
  rollbackAuditEntry,
  listRecoveryProducts,
  getSettings,
  updateSettings,
  listAggregationTemplates,
  executeAggregationTemplate,
} from '../controllers/operationsController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import { mediaUrlSchema, settingsUpdateSchema } from '../validators/operationsValidator.js';
import { imageUpload } from '../middleware/upload.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(authenticate);

// Smart Insights
router.get(
  '/insights',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(getInsights)
);

// Media Library
router.get(
  '/media',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(listMediaAssets)
);
router.post(
  '/media/upload',
  authorize('admin', 'catalog_manager'),
  imageUpload.array('files', 6),
  asyncHandler(uploadMediaFiles)
);
router.post(
  '/media/url',
  authorize('admin', 'catalog_manager'),
  validateBody(mediaUrlSchema),
  asyncHandler(registerExternalMediaUrl)
);
router.delete(
  '/media/:id',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  asyncHandler(deleteMediaAsset)
);

// Reports
router.get(
  '/reports/preview',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(previewReport)
);
router.get(
  '/reports/export',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(exportReport)
);

// Audit Logs & Recovery
router.get(
  '/audit-logs',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(listAuditLogs)
);
router.post(
  '/audit-logs/:id/rollback',
  authorize('admin'),
  validateObjectIdParam('id'),
  asyncHandler(rollbackAuditEntry)
);
router.get(
  '/recovery',
  authorize('admin', 'catalog_manager'),
  asyncHandler(listRecoveryProducts)
);

// Settings
router.get(
  '/settings',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(getSettings)
);
router.patch(
  '/settings',
  authorize('admin'),
  validateBody(settingsUpdateSchema),
  asyncHandler(updateSettings)
);

// Developer Centre Aggregation Explorer (Admin only)
router.get(
  '/developer/aggregations',
  authorize('admin'),
  asyncHandler(listAggregationTemplates)
);
router.post(
  '/developer/aggregations/run',
  authorize('admin'),
  asyncHandler(executeAggregationTemplate)
);

export default router;
