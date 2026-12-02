import mongoose from 'mongoose';
import { Category } from '../models/Category.js';
import { Collection } from '../models/Collection.js';
import { Product } from '../models/Product.js';
import { AppError, slugify } from '../utils/errors.js';
import type { AuthUser } from '../middleware/auth.js';
import { recordAuditLog } from './auditService.js';

async function generateUniqueCategorySlug(base: string, excludeId?: string): Promise<string> {
  let candidate = slugify(base) || 'category';
  let suffix = 1;
  while (true) {
    const existing = await Category.findOne({
      slug: candidate,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    }).lean();
    if (!existing) return candidate;
    suffix += 1;
    candidate = `${slugify(base)}-${suffix}`;
  }
}

async function generateUniqueCollectionSlug(base: string, excludeId?: string): Promise<string> {
  let candidate = slugify(base) || 'collection';
  let suffix = 1;
  while (true) {
    const existing = await Collection.findOne({
      slug: candidate,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    }).lean();
    if (!existing) return candidate;
    suffix += 1;
    candidate = `${slugify(base)}-${suffix}`;
  }
}

async function assertNoCircularParent(
  categoryId: string,
  proposedParentId: string | null
): Promise<void> {
  if (!proposedParentId) return;
  if (categoryId === proposedParentId) {
    throw new AppError('A category cannot be its own parent', 400, 'CIRCULAR_CATEGORY');
  }

  let currentParentId: string | null = proposedParentId;
  const visited = new Set<string>([categoryId]);

  while (currentParentId) {
    if (visited.has(currentParentId)) {
      throw new AppError(
        'Circular category hierarchy detected',
        400,
        'CIRCULAR_CATEGORY'
      );
    }
    visited.add(currentParentId);
    const parentDoc: { parentId: mongoose.Types.ObjectId | null } | null =
      await Category.findById(currentParentId).select('parentId').lean();
    if (!parentDoc) {
      throw new AppError('Parent category not found', 404, 'PARENT_CATEGORY_NOT_FOUND');
    }
    currentParentId = parentDoc.parentId ? parentDoc.parentId.toString() : null;
  }
}

export async function listCategories(publicOnly = false) {
  const matchFilter = publicOnly ? { isActive: true } : {};
  const productMatch = publicOnly
    ? { status: 'published' }
    : { status: { $ne: 'deleted' } };

  const categories = await Category.aggregate([
    { $match: matchFilter },
    {
      $lookup: {
        from: 'products',
        let: { catId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  {
                    $or: [
                      { $eq: ['$categoryId', '$$catId'] },
                      { $eq: ['$subcategoryId', '$$catId'] },
                    ],
                  },
                  ...(publicOnly
                    ? [{ $eq: ['$status', 'published'] }]
                    : [{ $ne: ['$status', 'deleted'] }]),
                ],
              },
            },
          },
          { $count: 'count' },
        ],
        as: 'productStats',
      },
    },
    {
      $addFields: {
        productCount: {
          $ifNull: [{ $arrayElemAt: ['$productStats.count', 0] }, 0],
        },
      },
    },
    { $project: { productStats: 0, __v: 0 } },
    { $sort: { displayOrder: 1, name: 1 } },
  ]);

  // Keep reference to productMatch cleanly used via aggregation
  void productMatch;
  return categories;
}

export async function createCategory(
  payload: {
    name: string;
    slug?: string;
    description?: string;
    imageUrl?: string;
    parentId?: string | null;
    isActive?: boolean;
    displayOrder?: number;
  },
  actor: AuthUser
) {
  if (payload.parentId) {
    const parent = await Category.findById(payload.parentId);
    if (!parent) {
      throw new AppError('Parent category not found', 404, 'CATEGORY_NOT_FOUND');
    }
  }

  const slug = await generateUniqueCategorySlug(payload.slug || payload.name);
  const category = await Category.create({
    ...payload,
    slug,
    parentId: payload.parentId || null,
  });

  await recordAuditLog({
    actor,
    action: 'CATEGORY_CREATE',
    entityType: 'Category',
    entityId: category._id.toString(),
    summary: `Created category "${category.name}"`,
    after: category.toJSON(),
  });

  return category;
}

export async function updateCategory(
  id: string,
  payload: {
    name?: string;
    slug?: string;
    description?: string;
    imageUrl?: string;
    parentId?: string | null;
    isActive?: boolean;
    displayOrder?: number;
  },
  actor: AuthUser
) {
  const existing = await Category.findById(id);
  if (!existing) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }

  if (payload.parentId !== undefined) {
    await assertNoCircularParent(id, payload.parentId);
  }

  const before = existing.toJSON();
  if (payload.slug || (payload.name && payload.name !== existing.name && !payload.slug)) {
    existing.slug = await generateUniqueCategorySlug(
      payload.slug || payload.name || existing.name,
      id
    );
  }

  if (payload.name !== undefined) existing.name = payload.name;
  if (payload.description !== undefined) existing.description = payload.description;
  if (payload.imageUrl !== undefined) existing.imageUrl = payload.imageUrl;
  if (payload.parentId !== undefined) {
    existing.parentId = payload.parentId ? new mongoose.Types.ObjectId(payload.parentId) : null;
  }
  if (payload.isActive !== undefined) existing.isActive = payload.isActive;
  if (payload.displayOrder !== undefined) existing.displayOrder = payload.displayOrder;

  await existing.save();

  await recordAuditLog({
    actor,
    action: 'CATEGORY_UPDATE',
    entityType: 'Category',
    entityId: id,
    summary: `Updated category "${existing.name}"`,
    before,
    after: existing.toJSON(),
  });

  return existing;
}

export async function deleteCategory(
  id: string,
  reassignToCategoryId: string | undefined,
  actor: AuthUser
) {
  const category = await Category.findById(id);
  if (!category) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }

  const childCount = await Category.countDocuments({ parentId: category._id });
  if (childCount > 0) {
    throw new AppError(
      'Cannot delete a category that has subcategories. Reassign or remove subcategories first.',
      409,
      'CATEGORY_HAS_CHILDREN'
    );
  }

  const linkedProductsCount = await Product.countDocuments({
    $or: [{ categoryId: category._id }, { subcategoryId: category._id }],
    status: { $ne: 'deleted' },
  });

  if (linkedProductsCount > 0) {
    if (!reassignToCategoryId) {
      throw new AppError(
        `Category contains ${linkedProductsCount} active product(s). Provide reassignToCategoryId to move products safely before deletion.`,
        409,
        'CATEGORY_HAS_PRODUCTS',
        { linkedProductsCount }
      );
    }
    if (reassignToCategoryId === id) {
      throw new AppError('Cannot reassign products to the same category being deleted', 400);
    }
    const targetCat = await Category.findById(reassignToCategoryId);
    if (!targetCat) {
      throw new AppError('Reassignment target category not found', 404, 'CATEGORY_NOT_FOUND');
    }

    await Product.updateMany(
      { categoryId: category._id },
      { $set: { categoryId: targetCat._id } }
    );
    await Product.updateMany(
      { subcategoryId: category._id },
      { $set: { subcategoryId: null } }
    );
  }

  await Category.deleteOne({ _id: category._id });

  await recordAuditLog({
    actor,
    action: 'CATEGORY_DELETE',
    entityType: 'Category',
    entityId: id,
    summary: `Deleted category "${category.name}"`,
    before: category.toJSON(),
  });
}

export async function listCollections(publicOnly = false) {
  const matchStage = publicOnly ? { isPublished: true } : {};

  return Collection.aggregate([
    { $match: matchStage },
    {
      $lookup: {
        from: 'products',
        let: { colId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $in: ['$$colId', '$collectionIds'] },
                  ...(publicOnly
                    ? [{ $eq: ['$status', 'published'] }]
                    : [{ $ne: ['$status', 'deleted'] }]),
                ],
              },
            },
          },
          { $count: 'count' },
        ],
        as: 'productStats',
      },
    },
    {
      $addFields: {
        productCount: {
          $ifNull: [{ $arrayElemAt: ['$productStats.count', 0] }, 0],
        },
      },
    },
    { $project: { productStats: 0, __v: 0 } },
    { $sort: { displayOrder: 1, createdAt: -1 } },
  ]);
}

export async function createCollection(
  payload: {
    name: string;
    slug?: string;
    description?: string;
    coverImage?: string;
    type?: 'featured' | 'seasonal' | 'editorial' | 'standard';
    isFeatured?: boolean;
    isPublished?: boolean;
    displayOrder?: number;
    productOrder?: string[];
  },
  actor: AuthUser
) {
  const slug = await generateUniqueCollectionSlug(payload.slug || payload.name);
  const collection = await Collection.create({
    ...payload,
    slug,
  });

  await recordAuditLog({
    actor,
    action: 'COLLECTION_CREATE',
    entityType: 'Collection',
    entityId: collection._id.toString(),
    summary: `Created collection "${collection.name}"`,
    after: collection.toJSON(),
  });

  return collection;
}

export async function updateCollection(
  id: string,
  payload: Record<string, unknown>,
  actor: AuthUser
) {
  const existing = await Collection.findById(id);
  if (!existing) {
    throw new AppError('Collection not found', 404, 'COLLECTION_NOT_FOUND');
  }

  const before = existing.toJSON();
  if (typeof payload.slug === 'string' && payload.slug !== existing.slug) {
    payload.slug = await generateUniqueCollectionSlug(payload.slug, id);
  }

  Object.assign(existing, payload);
  await existing.save();

  await recordAuditLog({
    actor,
    action: 'COLLECTION_UPDATE',
    entityType: 'Collection',
    entityId: id,
    summary: `Updated collection "${existing.name}"`,
    before,
    after: existing.toJSON(),
  });

  return existing;
}

export async function deleteCollection(id: string, actor: AuthUser) {
  const existing = await Collection.findById(id);
  if (!existing) {
    throw new AppError('Collection not found', 404, 'COLLECTION_NOT_FOUND');
  }

  await Product.updateMany(
    { collectionIds: existing._id },
    { $pull: { collectionIds: existing._id } }
  );
  await Collection.deleteOne({ _id: existing._id });

  await recordAuditLog({
    actor,
    action: 'COLLECTION_DELETE',
    entityType: 'Collection',
    entityId: id,
    summary: `Deleted collection "${existing.name}"`,
    before: existing.toJSON(),
  });
}
