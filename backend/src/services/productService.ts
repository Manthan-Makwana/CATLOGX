import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { Collection } from '../models/Collection.js';
import { InventoryMovement } from '../models/InventoryMovement.js';
import { Settings } from '../models/Settings.js';
import {
  buildProductDiscoveryPipeline,
  type ProductDiscoveryQuery,
} from '../aggregations/productAggregations.js';
import { AppError, slugify } from '../utils/errors.js';
import { calculateProductHealthScore, type HealthScoreInput } from '../utils/healthScore.js';
import type { AuthUser } from '../middleware/auth.js';
import { recordAuditLog } from './auditService.js';
import { evaluateProductAlertsOnUpdate } from './alertService.js';

async function assertPublishReadinessGate(candidate: HealthScoreInput): Promise<void> {
  const settings = await Settings.findOne({ key: 'global' }).lean();
  if (!settings?.enforcePublishHealthGate) return;

  const health = calculateProductHealthScore(candidate);
  const minScore = settings.minPublishHealthScore ?? 60;
  const imageCount = (candidate.images ?? []).filter((img) => Boolean(img?.url)).length;

  const failures: string[] = [];
  if (health.score < minScore) {
    failures.push(`Health Score is ${health.score}/100 (minimum required: ${minScore}/100)`);
  }
  if (settings.requireImageToPublish && imageCount === 0) {
    failures.push('At least 1 product image is required before publishing');
  }

  if (failures.length > 0) {
    throw new AppError(
      `Publish Gate blocked: ${failures.join('; ')}`,
      422,
      'PUBLISH_GATE_FAILED',
      {
        score: health.score,
        minPublishHealthScore: minScore,
        missing: health.missing,
      }
    );
  }
}

async function generateUniqueProductSlug(base: string, excludeId?: string): Promise<string> {
  const cleanBase = slugify(base) || 'product';
  let candidate = cleanBase;
  let counter = 1;
  while (true) {
    const existing = await Product.findOne({
      slug: candidate,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
      .select('_id')
      .lean();
    if (!existing) return candidate;
    counter += 1;
    candidate = `${cleanBase}-${counter}`;
  }
}

export async function queryProductsWithAggregation(query: ProductDiscoveryQuery) {
  const page = Math.max(1, Math.floor(query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Math.floor(query.limit ?? 12)));

  const pipeline = buildProductDiscoveryPipeline({ ...query, page, limit });
  const [facetResult] = await Product.aggregate(pipeline);

  const items = facetResult?.items ?? [];
  const total = facetResult?.totalCount?.[0]?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages && total > 0,
      hasPrevPage: page > 1,
    },
    facets: {
      categories: facetResult?.categoryFacets ?? [],
      brands: facetResult?.brandFacets ?? [],
      priceRange: facetResult?.priceRange?.[0] ?? {
        minPrice: 0,
        maxPrice: 0,
        avgPrice: 0,
      },
    },
  };
}

export async function getAdminProductById(id: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid product id', 400, 'INVALID_OBJECT_ID');
  }

  const product = await Product.findById(id)
    .populate('categoryId', 'name slug')
    .populate('subcategoryId', 'name slug')
    .populate('collectionIds', 'name slug')
    .lean();

  if (!product) {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  const healthDetails = calculateProductHealthScore(product);
  return { ...product, healthDetails };
}

export async function getPublicProductBySlug(slug: string) {
  const product = await Product.findOne({
    slug: slug.toLowerCase(),
    status: 'published',
  })
    .select('-costPrice -barcode -lowStockThreshold -createdBy -updatedBy -__v')
    .populate('categoryId', 'name slug')
    .populate('subcategoryId', 'name slug')
    .populate('collectionIds', 'name slug')
    .lean();

  if (!product) {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  const relatedProducts = await Product.find({
    _id: { $ne: product._id },
    categoryId: (product.categoryId as { _id: mongoose.Types.ObjectId })?._id ?? product.categoryId,
    status: 'published',
  })
    .select(
      'name slug sku brand sellingPrice mrp currency images stockQuantity isFeatured averageRating reviewCount categoryId'
    )
    .populate('categoryId', 'name slug')
    .sort({ isFeatured: -1, viewCount: -1 })
    .limit(4)
    .lean();

  return { product, relatedProducts };
}

export async function createProduct(payload: Record<string, any>, actor: AuthUser) {
  const category = await Category.findById(payload.categoryId).lean();
  if (!category) {
    throw new AppError('Assigned category does not exist', 400, 'INVALID_CATEGORY');
  }

  if (payload.subcategoryId) {
    const sub = await Category.findById(payload.subcategoryId).lean();
    if (!sub) {
      throw new AppError('Assigned subcategory does not exist', 400, 'INVALID_SUBCATEGORY');
    }
  }

  if (Array.isArray(payload.collectionIds) && payload.collectionIds.length > 0) {
    const validCols = await Collection.countDocuments({
      _id: { $in: payload.collectionIds },
    });
    if (validCols !== payload.collectionIds.length) {
      throw new AppError('One or more collection IDs are invalid', 400, 'INVALID_COLLECTION');
    }
  }

  const normalizedSku = String(payload.sku).trim().toUpperCase();
  const duplicateSku = await Product.findOne({ sku: normalizedSku }).select('_id').lean();
  if (duplicateSku) {
    throw new AppError(`SKU "${normalizedSku}" already exists`, 409, 'DUPLICATE_SKU');
  }

  const slug = await generateUniqueProductSlug(payload.slug || payload.name);

  if (payload.status === 'published') {
    await assertPublishReadinessGate(payload);
  }

  const product = await Product.create({
    ...payload,
    sku: normalizedSku,
    slug,
    createdBy: new mongoose.Types.ObjectId(actor.id),
    updatedBy: new mongoose.Types.ObjectId(actor.id),
  });

  if (product.stockQuantity > 0) {
    await InventoryMovement.create({
      productId: product._id,
      type: 'initial',
      quantityDelta: product.stockQuantity,
      previousStock: 0,
      newStock: product.stockQuantity,
      reason: 'initial_setup',
      notes: 'Initial stock on product creation',
      actorId: new mongoose.Types.ObjectId(actor.id),
    });
  }

  await recordAuditLog({
    actor,
    action: 'PRODUCT_CREATE',
    entityType: 'Product',
    entityId: product._id.toString(),
    summary: `Created product "${product.name}" (SKU: ${product.sku})`,
    after: {
      name: product.name,
      sku: product.sku,
      status: product.status,
      sellingPrice: product.sellingPrice,
      stockQuantity: product.stockQuantity,
    },
  });

  return product;
}

export async function updateProduct(
  id: string,
  payload: Record<string, any>,
  actor: AuthUser
) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid product id', 400, 'INVALID_OBJECT_ID');
  }

  const existing = await Product.findById(id);
  if (!existing || existing.status === 'deleted') {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  if (payload.categoryId) {
    const cat = await Category.findById(payload.categoryId).lean();
    if (!cat) {
      throw new AppError('Assigned category does not exist', 400, 'INVALID_CATEGORY');
    }
  }

  if (payload.sku && payload.sku.toUpperCase() !== existing.sku) {
    const dup = await Product.findOne({
      sku: payload.sku.toUpperCase(),
      _id: { $ne: existing._id },
    })
      .select('_id')
      .lean();
    if (dup) {
      throw new AppError(`SKU "${payload.sku.toUpperCase()}" already exists`, 409, 'DUPLICATE_SKU');
    }
  }

  const nextMrp = payload.mrp !== undefined ? payload.mrp : existing.mrp;
  const nextSelling =
    payload.sellingPrice !== undefined ? payload.sellingPrice : existing.sellingPrice;
  if (nextMrp < nextSelling) {
    throw new AppError('MRP must be greater than or equal to Selling Price', 422, 'INVALID_PRICING');
  }

  const beforeSnapshot = {
    name: existing.name,
    sku: existing.sku,
    costPrice: existing.costPrice,
    mrp: existing.mrp,
    sellingPrice: existing.sellingPrice,
    status: existing.status,
    stockQuantity: existing.stockQuantity,
  };

  if (payload.slug && payload.slug !== existing.slug) {
    payload.slug = await generateUniqueProductSlug(payload.slug, id);
  }

  const stockChanged =
    typeof payload.stockQuantity === 'number' &&
    payload.stockQuantity !== existing.stockQuantity &&
    existing.stockManagementMode === 'product';
  const previousStock = existing.stockQuantity;

  Object.assign(existing, payload);
  if (existing.status === 'published') {
    await assertPublishReadinessGate(existing);
  }
  existing.updatedBy = new mongoose.Types.ObjectId(actor.id);
  await existing.save();

  if (stockChanged) {
    await InventoryMovement.create({
      productId: existing._id,
      type: 'set',
      quantityDelta: existing.stockQuantity - previousStock,
      previousStock,
      newStock: existing.stockQuantity,
      reason: 'audit_correction',
      notes: 'Stock updated during product edit',
      actorId: new mongoose.Types.ObjectId(actor.id),
    });
  }

  const priceChanged =
    beforeSnapshot.sellingPrice !== existing.sellingPrice ||
    beforeSnapshot.costPrice !== existing.costPrice ||
    beforeSnapshot.mrp !== existing.mrp;

  await recordAuditLog({
    actor,
    action: priceChanged ? 'PRICE_UPDATE' : 'PRODUCT_UPDATE',
    entityType: 'Product',
    entityId: existing._id.toString(),
    summary: `Updated product "${existing.name}" (SKU: ${existing.sku})`,
    before: beforeSnapshot,
    after: {
      name: existing.name,
      sku: existing.sku,
      costPrice: existing.costPrice,
      mrp: existing.mrp,
      sellingPrice: existing.sellingPrice,
      status: existing.status,
      stockQuantity: existing.stockQuantity,
    },
  });

  await evaluateProductAlertsOnUpdate(existing, {
    previousStock,
    previousSellingPrice: beforeSnapshot.sellingPrice,
  });

  return existing;
}

export async function softDeleteProduct(id: string, actor: AuthUser) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid product id', 400, 'INVALID_OBJECT_ID');
  }

  const existing = await Product.findById(id);
  if (!existing || existing.status === 'deleted') {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  const prevStatus = existing.status;
  existing.status = 'deleted';
  existing.deletedAt = new Date();
  existing.updatedBy = new mongoose.Types.ObjectId(actor.id);
  await existing.save();

  await recordAuditLog({
    actor,
    action: 'PRODUCT_DELETE',
    entityType: 'Product',
    entityId: existing._id.toString(),
    summary: `Moved "${existing.name}" (SKU: ${existing.sku}) to Recovery Centre`,
    before: { status: prevStatus },
    after: { status: 'deleted' },
  });

  return existing;
}

export async function restoreProduct(id: string, actor: AuthUser) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid product id', 400, 'INVALID_OBJECT_ID');
  }

  const existing = await Product.findById(id);
  if (!existing || existing.status !== 'deleted') {
    throw new AppError('Deleted product not found in Recovery Centre', 404, 'PRODUCT_NOT_FOUND');
  }

  existing.status = 'draft';
  existing.deletedAt = null;
  existing.updatedBy = new mongoose.Types.ObjectId(actor.id);
  await existing.save();

  await recordAuditLog({
    actor,
    action: 'PRODUCT_RESTORE',
    entityType: 'Product',
    entityId: existing._id.toString(),
    summary: `Restored "${existing.name}" (SKU: ${existing.sku}) as draft`,
    before: { status: 'deleted' },
    after: { status: 'draft' },
  });

  return existing;
}

export async function permanentDeleteProduct(id: string, actor: AuthUser) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid product id', 400, 'INVALID_OBJECT_ID');
  }

  const existing = await Product.findById(id);
  if (!existing) {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  await Product.deleteOne({ _id: existing._id });

  await recordAuditLog({
    actor,
    action: 'PRODUCT_PERMANENT_DELETE',
    entityType: 'Product',
    entityId: id,
    summary: `Permanently deleted "${existing.name}" (SKU: ${existing.sku})`,
    before: { name: existing.name, sku: existing.sku },
  });
}

export async function duplicateProduct(id: string, actor: AuthUser) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid product id', 400, 'INVALID_OBJECT_ID');
  }

  const source = await Product.findById(id).lean();
  if (!source || source.status === 'deleted') {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  const copyName = `${source.name} (Copy)`;
  const slug = await generateUniqueProductSlug(`${source.slug}-copy`);
  let skuSuffix = 1;
  let copySku = `${source.sku}-COPY`;
  while (await Product.exists({ sku: copySku })) {
    skuSuffix += 1;
    copySku = `${source.sku}-COPY-${skuSuffix}`;
  }

  const copyVariants = (source.variants ?? []).map((v, idx) => ({
    ...v,
    sku: `${copySku}-V${idx + 1}`,
  }));

  const duplicated = await Product.create({
    name: copyName,
    slug,
    sku: copySku,
    barcode: '',
    brand: source.brand,
    categoryId: source.categoryId,
    subcategoryId: source.subcategoryId,
    collectionIds: source.collectionIds,
    shortDescription: source.shortDescription,
    detailedDescription: source.detailedDescription,
    costPrice: source.costPrice,
    mrp: source.mrp,
    sellingPrice: source.sellingPrice,
    currency: source.currency,
    taxRate: source.taxRate,
    stockManagementMode: source.stockManagementMode,
    stockQuantity: 0,
    lowStockThreshold: source.lowStockThreshold,
    specifications: source.specifications,
    images: source.images,
    variants: copyVariants.map((v) => ({ ...v, stockQuantity: 0 })),
    tags: source.tags,
    seoTitle: source.seoTitle,
    seoDescription: source.seoDescription,
    status: 'draft',
    isFeatured: false,
    createdBy: new mongoose.Types.ObjectId(actor.id),
    updatedBy: new mongoose.Types.ObjectId(actor.id),
  });

  await recordAuditLog({
    actor,
    action: 'PRODUCT_DUPLICATE',
    entityType: 'Product',
    entityId: duplicated._id.toString(),
    summary: `Duplicated "${source.name}" into "${duplicated.name}" (SKU: ${duplicated.sku})`,
  });

  return duplicated;
}

export async function updateProductStatus(
  id: string,
  status: 'draft' | 'published' | 'archived',
  actor: AuthUser
) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid product id', 400, 'INVALID_OBJECT_ID');
  }

  const existing = await Product.findById(id);
  if (!existing || existing.status === 'deleted') {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  const prevStatus = existing.status;
  if (status === 'published') {
    await assertPublishReadinessGate(existing);
  }
  existing.status = status;
  if (status === 'published' && !existing.publishedAt) {
    existing.publishedAt = new Date();
  }
  existing.updatedBy = new mongoose.Types.ObjectId(actor.id);
  await existing.save();

  await recordAuditLog({
    actor,
    action: 'PRODUCT_STATUS_CHANGE',
    entityType: 'Product',
    entityId: existing._id.toString(),
    summary: `Changed "${existing.name}" status (${prevStatus} -> ${status})`,
    before: { status: prevStatus },
    after: { status },
  });

  return existing;
}

export async function bulkUpdateProducts(
  input: {
    productIds: string[];
    action:
      | 'publish'
      | 'draft'
      | 'archive'
      | 'delete'
      | 'restore'
      | 'assign_category'
      | 'adjust_price_percent';
    categoryId?: string;
    pricePercentDelta?: number;
  },
  actor: AuthUser
) {
  const objectIds = input.productIds.map((id) => new mongoose.Types.ObjectId(id));
  const actorObjId = new mongoose.Types.ObjectId(actor.id);
  let modifiedCount = 0;

  if (input.action === 'publish') {
    const targets = await Product.find({
      _id: { $in: objectIds },
      status: { $ne: 'deleted' },
    });
    for (const prod of targets) {
      await assertPublishReadinessGate(prod);
    }
  }

  if (input.action === 'publish' || input.action === 'draft' || input.action === 'archive') {
    const res = await Product.updateMany(
      { _id: { $in: objectIds }, status: { $ne: 'deleted' } },
      {
        $set: {
          status: input.action === 'publish' ? 'published' : input.action,
          ...(input.action === 'publish' ? { publishedAt: new Date() } : {}),
          updatedBy: actorObjId,
        },
      }
    );
    modifiedCount = res.modifiedCount;
  } else if (input.action === 'delete') {
    const res = await Product.updateMany(
      { _id: { $in: objectIds }, status: { $ne: 'deleted' } },
      { $set: { status: 'deleted', deletedAt: new Date(), updatedBy: actorObjId } }
    );
    modifiedCount = res.modifiedCount;
  } else if (input.action === 'restore') {
    const res = await Product.updateMany(
      { _id: { $in: objectIds }, status: 'deleted' },
      { $set: { status: 'draft', deletedAt: null, updatedBy: actorObjId } }
    );
    modifiedCount = res.modifiedCount;
  } else if (input.action === 'assign_category') {
    if (!input.categoryId) {
      throw new AppError('categoryId is required for assign_category', 400, 'CATEGORY_REQUIRED');
    }
    const categoryExists = await Category.exists({ _id: input.categoryId });
    if (!categoryExists) {
      throw new AppError('Target category not found', 404, 'CATEGORY_NOT_FOUND');
    }
    const res = await Product.updateMany(
      { _id: { $in: objectIds }, status: { $ne: 'deleted' } },
      {
        $set: {
          categoryId: new mongoose.Types.ObjectId(input.categoryId),
          subcategoryId: null,
          updatedBy: actorObjId,
        },
      }
    );
    modifiedCount = res.modifiedCount;
  } else if (input.action === 'adjust_price_percent') {
    if (typeof input.pricePercentDelta !== 'number') {
      throw new AppError('pricePercentDelta is required', 400, 'PERCENT_REQUIRED');
    }
    const multiplier = 1 + input.pricePercentDelta / 100;
    const products = await Product.find({
      _id: { $in: objectIds },
      status: { $ne: 'deleted' },
    });
    for (const prod of products) {
      const prevPrice = prod.sellingPrice;
      const nextSelling = Math.max(0, Math.round(prod.sellingPrice * multiplier * 100) / 100);
      prod.sellingPrice = nextSelling;
      if (prod.mrp < nextSelling) {
        prod.mrp = nextSelling;
      }
      prod.updatedBy = actorObjId;
      await prod.save();
      await evaluateProductAlertsOnUpdate(prod, { previousSellingPrice: prevPrice });
      modifiedCount += 1;
    }
  }

  await recordAuditLog({
    actor,
    action: 'PRODUCT_BULK',
    entityType: 'Product',
    summary: `Bulk action "${input.action}" applied to ${modifiedCount} product(s)`,
    after: { action: input.action, requestedCount: input.productIds.length, modifiedCount },
  });

  return { modifiedCount };
}
