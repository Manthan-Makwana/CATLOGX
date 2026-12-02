import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { AuditLog } from '../models/AuditLog.js';
import { Product } from '../models/Product.js';
import { Settings } from '../models/Settings.js';
import { generateSmartInsights } from '../services/insightsService.js';
import {
  AGGREGATION_TEMPLATES,
  runApprovedAggregationTemplate,
} from '../services/analyticsService.js';
import {
  exportReportCsv,
  exportReportXlsx,
  generateImportTemplateXlsx,
  getReportData,
  previewSpreadsheetImport,
  commitImportRows,
  type ExportReportType,
} from '../services/importExportService.js';
import { recordAuditLog } from '../services/auditService.js';
import { sendSuccess } from '../utils/http.js';
import { AppError } from '../utils/errors.js';

export async function getInsights(_req: Request, res: Response): Promise<void> {
  const data = await generateSmartInsights();
  sendSuccess(res, { data });
}

export async function listMediaAssets(req: Request, res: Response): Promise<void> {
  const page = Math.max(1, Number(req.query.page ?? 1) || 1);
  const limit = Math.min(60, Math.max(1, Number(req.query.limit ?? 24) || 24));
  const [items, total] = await Promise.all([
    MediaAsset.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MediaAsset.countDocuments(),
  ]);

  sendSuccess(res, {
    data: items,
    meta: {
      cloudinaryConfigured: isCloudinaryConfigured(),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    },
  });
}

export async function uploadMediaFiles(req: Request, res: Response): Promise<void> {
  if (!isCloudinaryConfigured()) {
    throw new AppError(
      'Cloud media storage is not enabled on this server. Use validated external image URLs instead.',
      503,
      'MEDIA_STORAGE_UNCONFIGURED'
    );
  }

  const files = req.files as Express.Multer.File[] | undefined;
  if (!files || files.length === 0) {
    throw new AppError('No image files provided', 400, 'NO_FILES_UPLOADED');
  }

  const uploadedAssets = [];
  for (const file of files) {
    const uploadResult = await new Promise<{
      secure_url: string;
      public_id: string;
      bytes: number;
      width?: number;
      height?: number;
    }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'catalogx/products', resource_type: 'image' },
        (err, result) => {
          if (err || !result) {
            reject(err ?? new Error('Cloudinary upload failed'));
            return;
          }
          resolve(result);
        }
      );
      stream.end(file.buffer);
    });

    const thumbnailUrl = cloudinary.url(uploadResult.public_id, {
      width: 400,
      height: 400,
      crop: 'fill',
      fetch_format: 'auto',
      quality: 'auto',
      secure: true,
    });

    const asset = await MediaAsset.create({
      url: uploadResult.secure_url,
      thumbnailUrl,
      publicId: uploadResult.public_id,
      provider: 'cloudinary',
      filename: file.originalname,
      mimeType: file.mimetype,
      bytes: uploadResult.bytes,
      width: uploadResult.width,
      height: uploadResult.height,
      alt: file.originalname.replace(/\.[^.]+$/, ''),
      uploadedBy: req.user ? new mongoose.Types.ObjectId(req.user.id) : null,
    });

    uploadedAssets.push(asset);
  }

  await recordAuditLog({
    actor: req.user,
    action: 'MEDIA_UPLOAD',
    entityType: 'MediaAsset',
    summary: `Uploaded ${uploadedAssets.length} image(s) to Cloudinary`,
  });

  sendSuccess(res, {
    statusCode: 201,
    data: uploadedAssets,
    message: `${uploadedAssets.length} media file(s) uploaded`,
  });
}

export async function registerExternalMediaUrl(req: Request, res: Response): Promise<void> {
  const { url, filename, alt } = req.body;
  const derivedName =
    filename || url.split('/').pop()?.split('?')[0] || 'external-image.jpg';

  const asset = await MediaAsset.create({
    url,
    thumbnailUrl: url,
    provider: 'external_url',
    filename: derivedName.slice(0, 200),
    mimeType: 'image/url',
    bytes: 0,
    alt: alt || derivedName,
    uploadedBy: req.user ? new mongoose.Types.ObjectId(req.user.id) : null,
  });

  sendSuccess(res, {
    statusCode: 201,
    data: asset,
    message: 'External image URL registered in Media Library',
  });
}

export async function deleteMediaAsset(req: Request, res: Response): Promise<void> {
  const asset = await MediaAsset.findById(req.params.id);
  if (!asset) {
    throw new AppError('Media asset not found', 404, 'MEDIA_NOT_FOUND');
  }

  if (asset.provider === 'cloudinary' && asset.publicId && isCloudinaryConfigured()) {
    await cloudinary.uploader.destroy(asset.publicId);
  }

  await MediaAsset.deleteOne({ _id: asset._id });
  sendSuccess(res, { data: { deleted: true }, message: 'Media asset deleted' });
}

export async function previewReport(req: Request, res: Response): Promise<void> {
  const rawType = String(req.query.type ?? 'catalog');
  const validTypes: ExportReportType[] = ['catalog', 'inventory', 'completeness', 'pricing'];
  const type: ExportReportType = validTypes.includes(rawType as ExportReportType)
    ? (rawType as ExportReportType)
    : 'catalog';

  const data = await getReportData(type);
  sendSuccess(res, { data });
}

export async function exportReport(req: Request, res: Response): Promise<void> {
  const rawType = String(req.query.type ?? 'catalog');
  const format = String(req.query.format ?? 'csv').toLowerCase();
  const validTypes: ExportReportType[] = ['catalog', 'inventory', 'completeness', 'pricing'];
  const type: ExportReportType = validTypes.includes(rawType as ExportReportType)
    ? (rawType as ExportReportType)
    : 'catalog';

  if (format === 'xlsx') {
    const buffer = await exportReportXlsx(type);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="catalogx-${type}-report.xlsx"`
    );
    res.send(buffer);
    return;
  }

  const csv = await exportReportCsv(type);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="catalogx-${type}-report.csv"`);
  res.send(csv);
}

export async function downloadImportTemplate(_req: Request, res: Response): Promise<void> {
  const buffer = await generateImportTemplateXlsx();
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="catalogx-import-template.xlsx"'
  );
  res.send(buffer);
}

export async function importPreview(req: Request, res: Response): Promise<void> {
  const file = req.file;
  if (!file) {
    throw new AppError('Upload a CSV or XLSX file for preview', 400, 'FILE_REQUIRED');
  }
  const preview = await previewSpreadsheetImport(file.buffer, file.originalname);
  sendSuccess(res, { data: preview });
}

export async function importCommit(req: Request, res: Response): Promise<void> {
  const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
  if (rows.length === 0) {
    throw new AppError('No validated rows supplied to commit', 400, 'EMPTY_IMPORT');
  }
  const result = await commitImportRows(rows, req.user!);
  sendSuccess(res, {
    statusCode: 201,
    data: result,
    message: `Imported ${result.succeeded.length} products`,
  });
}

export async function listAuditLogs(req: Request, res: Response): Promise<void> {
  const page = Math.max(1, Number(req.query.page ?? 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25) || 25));
  const action = typeof req.query.action === 'string' && req.query.action ? req.query.action : null;

  const filter = action ? { action } : {};
  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  sendSuccess(res, {
    data: items,
    meta: {
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    },
  });
}

export async function listRecoveryProducts(req: Request, res: Response): Promise<void> {
  const page = Math.max(1, Number(req.query.page ?? 1) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20) || 20));
  const [items, total] = await Promise.all([
    Product.find({ status: 'deleted' })
      .populate('categoryId', 'name slug')
      .sort({ deletedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments({ status: 'deleted' }),
  ]);

  sendSuccess(res, {
    data: items,
    meta: {
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    },
  });
}

export async function getSettings(_req: Request, res: Response): Promise<void> {
  const existing = await Settings.findOne({ key: 'global' }).lean();
  const settings = existing ?? (await Settings.create({ key: 'global' })).toJSON();
  sendSuccess(res, { data: settings });
}

export async function updateSettings(req: Request, res: Response): Promise<void> {
  let settings = await Settings.findOne({ key: 'global' });
  if (!settings) {
    settings = await Settings.create({ key: 'global' });
  }
  const before = settings.toJSON();
  Object.assign(settings, req.body);
  await settings.save();

  await recordAuditLog({
    actor: req.user,
    action: 'SETTINGS_UPDATE',
    entityType: 'Settings',
    entityId: settings._id.toString(),
    summary: 'Updated application business settings',
    before,
    after: settings.toJSON(),
  });

  sendSuccess(res, { data: settings, message: 'Settings saved' });
}

export async function listAggregationTemplates(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, { data: AGGREGATION_TEMPLATES });
}

export async function executeAggregationTemplate(req: Request, res: Response): Promise<void> {
  const templateId = String(req.body?.templateId ?? '');
  const params = typeof req.body?.params === 'object' && req.body.params ? req.body.params : {};
  const explain = Boolean(req.body?.explain);
  const result = await runApprovedAggregationTemplate(templateId, params, explain);
  sendSuccess(res, { data: result });
}

const ROLLBACK_ALLOWED_FIELDS = new Set([
  'name',
  'costPrice',
  'mrp',
  'sellingPrice',
  'status',
  'stockQuantity',
]);

export async function rollbackAuditEntry(req: Request, res: Response): Promise<void> {
  const log = await AuditLog.findById(String(req.params.id)).lean();
  if (!log) {
    throw new AppError('Audit log entry not found', 404, 'AUDIT_LOG_NOT_FOUND');
  }
  if (log.entityType !== 'Product' || !log.entityId || !log.before) {
    throw new AppError(
      'This audit entry does not contain a restorable Product snapshot',
      400,
      'ROLLBACK_UNSUPPORTED'
    );
  }

  const product = await Product.findById(log.entityId);
  if (!product) {
    throw new AppError('Target product no longer exists', 404, 'PRODUCT_NOT_FOUND');
  }

  const beforeSnapshot: Record<string, unknown> = {};
  const restoredFields: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(log.before)) {
    if (ROLLBACK_ALLOWED_FIELDS.has(key)) {
      beforeSnapshot[key] = (product as unknown as Record<string, unknown>)[key];
      (product as unknown as Record<string, unknown>)[key] = val;
      restoredFields[key] = val;
    }
  }

  if (Object.keys(restoredFields).length === 0) {
    throw new AppError('No rollbackable fields found in snapshot', 400, 'ROLLBACK_EMPTY');
  }

  if (req.user) {
    product.updatedBy = new mongoose.Types.ObjectId(req.user.id);
  }
  await product.save();

  await recordAuditLog({
    actor: req.user,
    action: 'PRODUCT_ROLLBACK',
    entityType: 'Product',
    entityId: product._id.toString(),
    summary: `Rolled back "${product.name}" to snapshot from audit entry ${log._id.toString()}`,
    before: beforeSnapshot,
    after: restoredFields,
  });

  sendSuccess(res, {
    data: product,
    message: 'Product rolled back to selected snapshot',
  });
}
