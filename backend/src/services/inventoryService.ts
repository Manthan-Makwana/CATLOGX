import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import {
  InventoryMovement,
  type InventoryAdjustmentReason,
} from '../models/InventoryMovement.js';
import { AppError } from '../utils/errors.js';
import type { AuthUser } from '../middleware/auth.js';
import { recordAuditLog } from './auditService.js';
import { evaluateProductAlertsOnUpdate } from './alertService.js';

export interface AdjustInventoryInput {
  productId: string;
  variantSku?: string | null;
  type: 'increase' | 'decrease' | 'set';
  quantity: number;
  reason: InventoryAdjustmentReason;
  notes?: string;
}

export async function adjustInventoryAtomic(
  input: AdjustInventoryInput,
  actor: AuthUser
) {
  const { productId, variantSku, type, quantity, reason, notes } = input;

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new AppError('Invalid productId', 400, 'INVALID_OBJECT_ID');
  }

  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new AppError('Quantity must be a non-negative integer', 400, 'INVALID_QUANTITY');
  }

  if ((type === 'increase' || type === 'decrease') && quantity === 0) {
    throw new AppError('Adjustment quantity must be greater than zero', 400, 'INVALID_QUANTITY');
  }

  const product = await Product.findById(productId);
  if (!product || product.status === 'deleted') {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  // Variant-level atomic adjustment when variantSku is specified
  if (variantSku) {
    const normalizedSku = variantSku.toUpperCase();
    const variantIndex = product.variants.findIndex((v) => v.sku === normalizedSku);
    if (variantIndex === -1) {
      throw new AppError(`Variant SKU ${normalizedSku} not found on product`, 404, 'VARIANT_NOT_FOUND');
    }

    const previousStock = product.variants[variantIndex].stockQuantity;
    let newVariantStock = previousStock;

    if (type === 'increase') newVariantStock = previousStock + quantity;
    if (type === 'decrease') {
      if (previousStock < quantity) {
        throw new AppError(
          `Insufficient variant stock (${previousStock} available, requested decrease ${quantity})`,
          409,
          'INSUFFICIENT_STOCK'
        );
      }
      newVariantStock = previousStock - quantity;
    }
    if (type === 'set') newVariantStock = quantity;

    const filter: Record<string, unknown> = {
      _id: product._id,
      status: { $ne: 'deleted' },
      variants: {
        $elemMatch: {
          sku: normalizedSku,
          ...(type === 'decrease' ? { stockQuantity: { $gte: quantity } } : {}),
        },
      },
    };

    const updated = await Product.findOneAndUpdate(
      filter,
      {
        $set: {
          'variants.$.stockQuantity': newVariantStock,
          updatedBy: new mongoose.Types.ObjectId(actor.id),
        },
      },
      { new: true }
    );

    if (!updated) {
      throw new AppError(
        'Stock adjustment failed due to concurrent modification or insufficient stock',
        409,
        'CONCURRENT_STOCK_CONFLICT'
      );
    }

    // Re-sync total stockQuantity if product is in variant mode
    if (updated.stockManagementMode === 'variant') {
      await updated.save();
    }

    const movement = await InventoryMovement.create({
      productId: product._id,
      variantSku: normalizedSku,
      type,
      quantityDelta: newVariantStock - previousStock,
      previousStock,
      newStock: newVariantStock,
      reason,
      notes: notes ?? '',
      actorId: new mongoose.Types.ObjectId(actor.id),
    });

    await recordAuditLog({
      actor,
      action: 'INVENTORY_ADJUST',
      entityType: 'Product',
      entityId: product._id.toString(),
      summary: `Adjusted variant ${normalizedSku} stock (${previousStock} -> ${newVariantStock}) [${reason}]`,
      before: { variantSku: normalizedSku, stockQuantity: previousStock },
      after: { variantSku: normalizedSku, stockQuantity: newVariantStock },
    });

    await evaluateProductAlertsOnUpdate(updated, {
      previousStock: product.stockQuantity,
      variantSku: normalizedSku,
      previousVariantStock: previousStock,
    });

    return { product: updated, movement };
  }

  // Product-level atomic adjustment
  if (product.stockManagementMode === 'variant' && product.variants.length > 0) {
    throw new AppError(
      'This product tracks inventory at the variant level. Specify a variantSku to adjust stock without double counting.',
      400,
      'VARIANT_SKU_REQUIRED'
    );
  }

  const previousStock = product.stockQuantity;
  let newStock = previousStock;
  if (type === 'increase') newStock = previousStock + quantity;
  if (type === 'decrease') {
    if (previousStock < quantity) {
      throw new AppError(
        `Insufficient stock (${previousStock} available, requested decrease ${quantity})`,
        409,
        'INSUFFICIENT_STOCK'
      );
    }
    newStock = previousStock - quantity;
  }
  if (type === 'set') newStock = quantity;

  const atomicQuery: Record<string, unknown> = {
    _id: product._id,
    status: { $ne: 'deleted' },
    ...(type === 'decrease' ? { stockQuantity: { $gte: quantity } } : {}),
  };

  const atomicUpdate =
    type === 'set'
      ? {
          $set: {
            stockQuantity: newStock,
            updatedBy: new mongoose.Types.ObjectId(actor.id),
          },
        }
      : {
          $inc: { stockQuantity: type === 'increase' ? quantity : -quantity },
          $set: { updatedBy: new mongoose.Types.ObjectId(actor.id) },
        };

  const updated = await Product.findOneAndUpdate(atomicQuery, atomicUpdate, {
    new: true,
    runValidators: true,
  });

  if (!updated) {
    throw new AppError(
      'Stock adjustment rejected: insufficient stock or concurrent modification',
      409,
      'CONCURRENT_STOCK_CONFLICT'
    );
  }

  // Persist recalculated healthScore via save()
  await updated.save();

  const movement = await InventoryMovement.create({
    productId: product._id,
    variantSku: null,
    type,
    quantityDelta: updated.stockQuantity - previousStock,
    previousStock,
    newStock: updated.stockQuantity,
    reason,
    notes: notes ?? '',
    actorId: new mongoose.Types.ObjectId(actor.id),
  });

  await recordAuditLog({
    actor,
    action: 'INVENTORY_ADJUST',
    entityType: 'Product',
    entityId: product._id.toString(),
    summary: `Adjusted "${product.name}" stock (${previousStock} -> ${updated.stockQuantity}) [${reason}]`,
    before: { stockQuantity: previousStock },
    after: { stockQuantity: updated.stockQuantity },
  });

  await evaluateProductAlertsOnUpdate(updated, {
    previousStock,
  });

  return { product: updated, movement };
}

export async function getInventoryOverview(query: {
  page?: number;
  limit?: number;
  filter?: 'all' | 'low_stock' | 'out_of_stock';
  search?: string;
}) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const skip = (page - 1) * limit;

  const match: Record<string, unknown> = { status: { $ne: 'deleted' } };
  if (query.filter === 'out_of_stock') {
    match.stockQuantity = { $lte: 0 };
  } else if (query.filter === 'low_stock') {
    match.$expr = {
      $and: [
        { $gt: ['$stockQuantity', 0] },
        { $lte: ['$stockQuantity', '$lowStockThreshold'] },
      ],
    };
  }
  if (query.search?.trim()) {
    const q = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    match.$or = [
      { name: { $regex: q, $options: 'i' } },
      { sku: { $regex: q, $options: 'i' } },
    ];
  }

  const [result] = await Product.aggregate([
    { $match: match },
    {
      $lookup: {
        from: 'categories',
        localField: 'categoryId',
        foreignField: '_id',
        as: 'category',
      },
    },
    { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
    {
      $facet: {
        items: [
          { $sort: { stockQuantity: 1, _id: 1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              _id: 1,
              name: 1,
              sku: 1,
              slug: 1,
              categoryName: { $ifNull: ['$category.name', 'Uncategorized'] },
              stockManagementMode: 1,
              stockQuantity: 1,
              lowStockThreshold: 1,
              costPrice: 1,
              sellingPrice: 1,
              variants: 1,
              status: 1,
              stockValueCost: { $multiply: ['$stockQuantity', '$costPrice'] },
              stockValueRetail: { $multiply: ['$stockQuantity', '$sellingPrice'] },
            },
          },
        ],
        totalCount: [{ $count: 'count' }],
      },
    },
  ]);

  const total = result?.totalCount?.[0]?.count ?? 0;
  return {
    items: result?.items ?? [],
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
}

export async function getInventoryHistory(page = 1, limit = 25, productId?: string) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  const filter: Record<string, unknown> = {};
  if (productId && mongoose.Types.ObjectId.isValid(productId)) {
    filter.productId = new mongoose.Types.ObjectId(productId);
  }

  const [items, total] = await Promise.all([
    InventoryMovement.find(filter)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .populate('productId', 'name sku slug')
      .populate('actorId', 'name email role')
      .lean(),
    InventoryMovement.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 1,
      hasNextPage: safePage * safeLimit < total,
      hasPrevPage: safePage > 1,
    },
  };
}
