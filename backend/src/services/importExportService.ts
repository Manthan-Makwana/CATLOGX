import ExcelJS from 'exceljs';
import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { AppError, slugify } from '../utils/errors.js';
import type { AuthUser } from '../middleware/auth.js';
import { recordAuditLog } from './auditService.js';

export type ExportReportType = 'catalog' | 'inventory' | 'completeness' | 'pricing';

function csvEscape(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function getReportData(type: ExportReportType) {
  const products = await Product.find({ status: { $ne: 'deleted' } })
    .populate('categoryId', 'name slug')
    .sort({ createdAt: -1 })
    .lean();

  if (type === 'inventory') {
    return {
      columns: [
        'SKU',
        'Name',
        'Category',
        'Status',
        'Stock Quantity',
        'Low Stock Threshold',
        'Cost Price',
        'Selling Price',
        'Cost Valuation',
        'Potential Retail Valuation',
      ],
      rows: products.map((p) => {
        const catName = (p.categoryId as { name?: string })?.name ?? 'Uncategorized';
        return {
          SKU: p.sku,
          Name: p.name,
          Category: catName,
          Status: p.status,
          'Stock Quantity': p.stockQuantity,
          'Low Stock Threshold': p.lowStockThreshold,
          'Cost Price': p.costPrice,
          'Selling Price': p.sellingPrice,
          'Cost Valuation': Math.round(p.stockQuantity * p.costPrice * 100) / 100,
          'Potential Retail Valuation': Math.round(p.stockQuantity * p.sellingPrice * 100) / 100,
        };
      }),
    };
  }

  if (type === 'completeness') {
    return {
      columns: ['SKU', 'Name', 'Category', 'Status', 'Health Score', 'Images Count', 'Specs Count'],
      rows: products.map((p) => ({
        SKU: p.sku,
        Name: p.name,
        Category: (p.categoryId as { name?: string })?.name ?? 'Uncategorized',
        Status: p.status,
        'Health Score': p.healthScore,
        'Images Count': p.images?.length ?? 0,
        'Specs Count': p.specifications?.length ?? 0,
      })),
    };
  }

  if (type === 'pricing') {
    return {
      columns: [
        'SKU',
        'Name',
        'Currency',
        'Cost Price',
        'MRP',
        'Selling Price',
        'Gross Profit',
        'Gross Margin (%)',
        'Tax Rate (%)',
      ],
      rows: products.map((p) => {
        const profit = Math.round((p.sellingPrice - p.costPrice) * 100) / 100;
        const margin =
          p.sellingPrice > 0
            ? Math.round(((p.sellingPrice - p.costPrice) / p.sellingPrice) * 10000) / 100
            : 0;
        return {
          SKU: p.sku,
          Name: p.name,
          Currency: p.currency,
          'Cost Price': p.costPrice,
          MRP: p.mrp,
          'Selling Price': p.sellingPrice,
          'Gross Profit': profit,
          'Gross Margin (%)': margin,
          'Tax Rate (%)': p.taxRate,
        };
      }),
    };
  }

  return {
    columns: [
      'SKU',
      'Name',
      'Slug',
      'Brand',
      'Category',
      'Status',
      'Selling Price',
      'MRP',
      'Cost Price',
      'Stock Quantity',
      'Health Score',
      'Views',
      'Enquiries',
    ],
    rows: products.map((p) => ({
      SKU: p.sku,
      Name: p.name,
      Slug: p.slug,
      Brand: p.brand,
      Category: (p.categoryId as { name?: string })?.name ?? 'Uncategorized',
      Status: p.status,
      'Selling Price': p.sellingPrice,
      MRP: p.mrp,
      'Cost Price': p.costPrice,
      'Stock Quantity': p.stockQuantity,
      'Health Score': p.healthScore,
      Views: p.viewCount,
      Enquiries: p.enquiryCount,
    })),
  };
}

export async function exportReportCsv(type: ExportReportType): Promise<string> {
  const { columns, rows } = await getReportData(type);
  const header = columns.map(csvEscape).join(',');
  const lines = rows.map((row) =>
    columns.map((col) => csvEscape((row as Record<string, unknown>)[col])).join(',')
  );
  return [header, ...lines].join('\n');
}

export async function exportReportXlsx(type: ExportReportType): Promise<Buffer> {
  const { columns, rows } = await getReportData(type);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(`CatalogX ${type}`);
  sheet.columns = columns.map((col) => ({
    header: col,
    key: col,
    width: Math.max(16, col.length + 4),
  }));
  for (const row of rows) {
    sheet.addRow(row);
  }
  sheet.getRow(1).font = { bold: true };
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export async function generateImportTemplateXlsx(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('CatalogX Import Template');
  const headers = [
    'name',
    'sku',
    'brand',
    'categorySlug',
    'costPrice',
    'mrp',
    'sellingPrice',
    'stockQuantity',
    'lowStockThreshold',
    'shortDescription',
    'status',
    'imageUrl',
  ];
  sheet.columns = headers.map((h) => ({ header: h, key: h, width: 20 }));
  sheet.addRow({
    name: 'Architectural Task Lamp',
    sku: 'CX-DEMO-901',
    brand: 'CatalogX Studio',
    categorySlug: 'lighting',
    costPrice: 3200,
    mrp: 6500,
    sellingPrice: 5400,
    stockQuantity: 18,
    lowStockThreshold: 5,
    shortDescription: 'Precision machined anodized aluminum studio task lamp.',
    status: 'draft',
    imageUrl: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80',
  });
  sheet.getRow(1).font = { bold: true };
  const buf = await workbook.xlsx.writeBuffer();
  return Buffer.from(buf);
}

export interface ParsedImportRow {
  rowNumber: number;
  name: string;
  sku: string;
  brand: string;
  categorySlug: string;
  costPrice: number;
  mrp: number;
  sellingPrice: number;
  stockQuantity: number;
  lowStockThreshold: number;
  shortDescription: string;
  status: 'draft' | 'published' | 'archived';
  imageUrl?: string;
  valid: boolean;
  errors: string[];
  categoryId?: string;
}

function parseCsvLines(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const splitRow = (line: string): string[] => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const headers = splitRow(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = splitRow(line);
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = vals[idx] ?? '';
    });
    return record;
  });
}

async function parseSpreadsheetBuffer(
  buffer: Buffer,
  filename: string
): Promise<Array<Record<string, unknown>>> {
  if (filename.toLowerCase().endsWith('.csv')) {
    return parseCsvLines(buffer.toString('utf8'));
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    throw new AppError('Uploaded spreadsheet contains no worksheets', 400, 'EMPTY_WORKBOOK');
  }

  const headers: string[] = [];
  const rows: Array<Record<string, unknown>> = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      row.eachCell((cell, colNumber) => {
        headers[colNumber] = String(cell.value ?? '').trim();
      });
    } else {
      const record: Record<string, unknown> = {};
      headers.forEach((h, colNumber) => {
        if (h) {
          const val = row.getCell(colNumber).value;
          record[h] = val && typeof val === 'object' && 'text' in val ? val.text : val ?? '';
        }
      });
      rows.push(record);
    }
  });
  return rows;
}

export async function previewSpreadsheetImport(buffer: Buffer, filename: string) {
  const rawRows = await parseSpreadsheetBuffer(buffer, filename);
  if (rawRows.length === 0) {
    throw new AppError('Spreadsheet contains no data rows', 400, 'EMPTY_IMPORT');
  }
  if (rawRows.length > 200) {
    throw new AppError('Maximum 200 rows per import batch', 400, 'IMPORT_LIMIT_EXCEEDED');
  }

  const categories = await Category.find().lean();
  const catMap = new Map(categories.map((c) => [c.slug.toLowerCase(), c._id.toString()]));
  const catNameMap = new Map(categories.map((c) => [c.name.toLowerCase(), c._id.toString()]));

  const existingSkus = new Set(
    (await Product.find().select('sku').lean()).map((p) => p.sku.toUpperCase())
  );
  const seenInFile = new Set<string>();

  const parsedRows: ParsedImportRow[] = rawRows.map((raw, index) => {
    const errors: string[] = [];
    const name = String(raw.name ?? '').trim();
    const sku = String(raw.sku ?? '').trim().toUpperCase();
    const brand = String(raw.brand ?? 'CatalogX Studio').trim();
    const categorySlug = String(raw.categorySlug ?? raw.category ?? '').trim().toLowerCase();
    const costPrice = Number(raw.costPrice ?? 0);
    const mrp = Number(raw.mrp ?? 0);
    const sellingPrice = Number(raw.sellingPrice ?? 0);
    const stockQuantity = Number(raw.stockQuantity ?? 0);
    const lowStockThreshold = Number(raw.lowStockThreshold ?? 5);
    const shortDescription = String(raw.shortDescription ?? '').trim();
    const statusRaw = String(raw.status ?? 'draft').trim().toLowerCase();
    const imageUrl = String(raw.imageUrl ?? '').trim();

    if (name.length < 2) errors.push('Name must be at least 2 characters');
    if (sku.length < 2) errors.push('SKU is required');
    if (existingSkus.has(sku)) errors.push(`SKU "${sku}" already exists in database`);
    if (seenInFile.has(sku)) errors.push(`Duplicate SKU "${sku}" within import file`);
    seenInFile.add(sku);

    const categoryId = catMap.get(categorySlug) || catNameMap.get(categorySlug);
    if (!categoryId) errors.push(`Category "${categorySlug}" not found`);

    if (Number.isNaN(costPrice) || costPrice < 0) errors.push('Invalid costPrice');
    if (Number.isNaN(mrp) || mrp < 0) errors.push('Invalid mrp');
    if (Number.isNaN(sellingPrice) || sellingPrice < 0) errors.push('Invalid sellingPrice');
    if (mrp < sellingPrice) errors.push('MRP cannot be less than sellingPrice');
    if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
      errors.push('stockQuantity must be a non-negative integer');
    }

    const status =
      statusRaw === 'published' || statusRaw === 'archived' || statusRaw === 'draft'
        ? statusRaw
        : 'draft';

    if (imageUrl && !imageUrl.startsWith('http://') && !imageUrl.startsWith('https://')) {
      errors.push('imageUrl must start with http:// or https://');
    }

    return {
      rowNumber: index + 2,
      name,
      sku,
      brand,
      categorySlug,
      costPrice,
      mrp,
      sellingPrice,
      stockQuantity,
      lowStockThreshold: Number.isInteger(lowStockThreshold) && lowStockThreshold >= 0 ? lowStockThreshold : 5,
      shortDescription,
      status,
      imageUrl: imageUrl || undefined,
      valid: errors.length === 0,
      errors,
      categoryId,
    };
  });

  return {
    totalRows: parsedRows.length,
    validCount: parsedRows.filter((r) => r.valid).length,
    errorCount: parsedRows.filter((r) => !r.valid).length,
    rows: parsedRows,
  };
}

export async function commitImportRows(rows: ParsedImportRow[], actor: AuthUser) {
  const succeeded: Array<{ sku: string; name: string; id: string }> = [];
  const failed: Array<{ sku: string; rowNumber: number; error: string }> = [];

  for (const row of rows) {
    if (!row.valid || !row.categoryId) {
      failed.push({
        sku: row.sku,
        rowNumber: row.rowNumber,
        error: row.errors.join('; ') || 'Validation failed',
      });
      continue;
    }

    try {
      const exists = await Product.exists({ sku: row.sku.toUpperCase() });
      if (exists) {
        failed.push({
          sku: row.sku,
          rowNumber: row.rowNumber,
          error: `Duplicate SKU "${row.sku}" skipped (never silently overwrites)`,
        });
        continue;
      }

      const baseSlug = slugify(row.name) || 'product';
      let slug = baseSlug;
      let counter = 1;
      while (await Product.exists({ slug })) {
        counter += 1;
        slug = `${baseSlug}-${counter}`;
      }

      const created = await Product.create({
        name: row.name,
        slug,
        sku: row.sku.toUpperCase(),
        brand: row.brand || 'CatalogX Studio',
        categoryId: new mongoose.Types.ObjectId(row.categoryId),
        costPrice: row.costPrice,
        mrp: row.mrp,
        sellingPrice: row.sellingPrice,
        stockQuantity: row.stockQuantity,
        lowStockThreshold: row.lowStockThreshold,
        shortDescription: row.shortDescription,
        status: row.status,
        images: row.imageUrl
          ? [{ url: row.imageUrl, isCover: true, order: 0, alt: row.name }]
          : [],
        createdBy: new mongoose.Types.ObjectId(actor.id),
        updatedBy: new mongoose.Types.ObjectId(actor.id),
      });

      succeeded.push({
        sku: created.sku,
        name: created.name,
        id: created._id.toString(),
      });
    } catch (err) {
      failed.push({
        sku: row.sku,
        rowNumber: row.rowNumber,
        error: err instanceof Error ? err.message : 'Insert failed',
      });
    }
  }

  await recordAuditLog({
    actor,
    action: 'PRODUCT_BULK_IMPORT',
    entityType: 'Product',
    summary: `Imported ${succeeded.length} product(s); ${failed.length} failed/skipped`,
    after: { succeededCount: succeeded.length, failedCount: failed.length },
  });

  return { succeeded, failed };
}
