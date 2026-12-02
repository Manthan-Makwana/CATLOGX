import multer from 'multer';
import { AppError } from '../utils/errors.js';

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const ALLOWED_SPREADSHEET_MIMES = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream',
]);

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB per image
    files: 6,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      cb(
        new AppError(
          `Unsupported image format: ${file.mimetype}. Allowed: JPEG, PNG, WEBP, AVIF.`,
          400,
          'UNSUPPORTED_MEDIA_TYPE'
        )
      );
      return;
    }
    cb(null, true);
  },
});

export const spreadsheetUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const ext = file.originalname.toLowerCase();
    const validExt = ext.endsWith('.csv') || ext.endsWith('.xlsx');
    if (!validExt && !ALLOWED_SPREADSHEET_MIMES.has(file.mimetype)) {
      cb(
        new AppError(
          'Unsupported import file. Please upload a .csv or .xlsx spreadsheet.',
          400,
          'UNSUPPORTED_IMPORT_FILE'
        )
      );
      return;
    }
    cb(null, true);
  },
});
