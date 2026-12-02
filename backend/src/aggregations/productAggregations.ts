import mongoose, { type PipelineStage } from 'mongoose';
import { escapeRegex } from '../utils/errors.js';

export type ProductSortOption =
  | 'newest'
  | 'oldest'
  | 'price_asc'
  | 'price_desc'
  | 'name_asc'
  | 'name_desc'
  | 'popular'
  | 'rating_desc'
  | 'stock_asc'
  | 'health_asc';

export interface ProductDiscoveryQuery {
  isPublic?: boolean;
  search?: string;
  category?: string;
  collection?: string;
  brand?: string;
  availability?: 'in_stock' | 'low_stock' | 'out_of_stock' | 'all';
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  status?: 'draft' | 'published' | 'archived' | 'deleted' | 'all';
  featured?: boolean;
  sort?: ProductSortOption;
  page?: number;
  limit?: number;
}

const SORT_STAGE_MAP: Record<ProductSortOption, Record<string, 1 | -1>> = {
  newest: { publishedAt: -1, createdAt: -1, _id: 1 },
  oldest: { createdAt: 1, _id: 1 },
  price_asc: { sellingPrice: 1, _id: 1 },
  price_desc: { sellingPrice: -1, _id: 1 },
  name_asc: { name: 1, _id: 1 },
  name_desc: { name: -1, _id: 1 },
  popular: { viewCount: -1, enquiryCount: -1, _id: 1 },
  rating_desc: { averageRating: -1, reviewCount: -1, viewCount: -1, _id: 1 },
  stock_asc: { stockQuantity: 1, _id: 1 },
  health_asc: { healthScore: 1, _id: 1 },
};

/**
 * Builds the core MongoDB aggregation pipeline for product discovery, search,
 * category lookup, facet extraction, and server-side pagination.
 *
 * Pipeline stages:
 * 1. $match (base filters: status, featured, brand, price, stock availability)
 * 2. $lookup (categories & collections so search/filters match category name & slug)
 * 3. $addFields (safe calculated fields: discountAmount, discountPercentage, stockStatus)
 * 4. $match (case-insensitive search across name, category, SKU, brand, tags, description; plus category/collection filter)
 * 5. $facet:
 *    - items: $sort (deterministic with _id tie-breaker) -> $skip -> $limit -> $project (strips private fields on public requests)
 *    - totalCount: $count
 *    - categoryFacets: $group by category
 *    - brandFacets: $group by brand
 *    - priceRange: $group min/max/avg sellingPrice
 */
export function buildProductDiscoveryPipeline(
  query: ProductDiscoveryQuery
): PipelineStage[] {
  const isPublic = Boolean(query.isPublic);
  const page = Math.max(1, Math.floor(query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Math.floor(query.limit ?? 12)));
  const skip = (page - 1) * limit;
  const sortStage = SORT_STAGE_MAP[query.sort ?? 'newest'] ?? SORT_STAGE_MAP.newest;

  const baseMatch: Record<string, unknown> = {};

  if (isPublic) {
    baseMatch.status = 'published';
  } else if (query.status && query.status !== 'all') {
    baseMatch.status = query.status;
  } else {
    baseMatch.status = { $ne: 'deleted' };
  }

  if (typeof query.featured === 'boolean') {
    baseMatch.isFeatured = query.featured;
  }

  if (query.brand) {
    baseMatch.brand = {
      $regex: `^${escapeRegex(query.brand.trim())}$`,
      $options: 'i',
    };
  }

  if (typeof query.minPrice === 'number' || typeof query.maxPrice === 'number') {
    const priceFilter: Record<string, number> = {};
    if (typeof query.minPrice === 'number') priceFilter.$gte = query.minPrice;
    if (typeof query.maxPrice === 'number') priceFilter.$lte = query.maxPrice;
    baseMatch.sellingPrice = priceFilter;
  }

  if (typeof query.minRating === 'number' && query.minRating > 0) {
    baseMatch.averageRating = { $gte: query.minRating };
  }

  if (query.availability && query.availability !== 'all') {
    if (query.availability === 'out_of_stock') {
      baseMatch.stockQuantity = { $lte: 0 };
    } else if (query.availability === 'low_stock') {
      baseMatch.$expr = {
        $and: [
          { $gt: ['$stockQuantity', 0] },
          { $lte: ['$stockQuantity', '$lowStockThreshold'] },
        ],
      };
    } else if (query.availability === 'in_stock') {
      baseMatch.stockQuantity = { $gt: 0 };
    }
  }

  const postLookupMatch: Record<string, unknown>[] = [];

  if (query.category) {
    const catTerm = query.category.trim();
    if (mongoose.Types.ObjectId.isValid(catTerm)) {
      const catObjectId = new mongoose.Types.ObjectId(catTerm);
      postLookupMatch.push({
        $or: [{ categoryId: catObjectId }, { subcategoryId: catObjectId }],
      });
    } else {
      const escapedCat = escapeRegex(catTerm);
      postLookupMatch.push({
        $or: [
          { 'category.slug': catTerm.toLowerCase() },
          { 'category.name': { $regex: escapedCat, $options: 'i' } },
          { 'subcategory.slug': catTerm.toLowerCase() },
          { 'subcategory.name': { $regex: escapedCat, $options: 'i' } },
        ],
      });
    }
  }

  if (query.collection) {
    const colTerm = query.collection.trim();
    if (mongoose.Types.ObjectId.isValid(colTerm)) {
      postLookupMatch.push({
        collectionIds: new mongoose.Types.ObjectId(colTerm),
      });
    } else {
      postLookupMatch.push({
        'collections.slug': colTerm.toLowerCase(),
      });
    }
  }

  if (query.search && query.search.trim().length > 0) {
    const escapedSearch = escapeRegex(query.search.trim());
    const regex = { $regex: escapedSearch, $options: 'i' };
    postLookupMatch.push({
      $or: [
        { name: regex },
        { sku: regex },
        { brand: regex },
        { tags: regex },
        { shortDescription: regex },
        { 'category.name': regex },
        { 'category.slug': regex },
        { 'subcategory.name': regex },
      ],
    });
  }

  const itemProjection: Record<string, unknown> = {
    _id: 1,
    name: 1,
    slug: 1,
    sku: 1,
    barcode: isPublic ? 0 : 1,
    brand: 1,
    categoryId: 1,
    subcategoryId: 1,
    collectionIds: 1,
    category: {
      _id: '$category._id',
      name: '$category.name',
      slug: '$category.slug',
    },
    subcategory: {
      $cond: [
        { $ifNull: ['$subcategory._id', false] },
        {
          _id: '$subcategory._id',
          name: '$subcategory.name',
          slug: '$subcategory.slug',
        },
        null,
      ],
    },
    collections: {
      $map: {
        input: '$collections',
        as: 'col',
        in: { _id: '$$col._id', name: '$$col.name', slug: '$$col.slug' },
      },
    },
    shortDescription: 1,
    detailedDescription: 1,
    mrp: 1,
    sellingPrice: 1,
    currency: 1,
    taxRate: 1,
    stockManagementMode: 1,
    stockQuantity: 1,
    lowStockThreshold: isPublic ? 0 : 1,
    stockStatus: 1,
    discountAmount: 1,
    discountPercentage: 1,
    specifications: 1,
    images: 1,
    variants: 1,
    tags: 1,
    seoTitle: 1,
    seoDescription: 1,
    status: 1,
    isFeatured: 1,
    publishedAt: 1,
    viewCount: 1,
    enquiryCount: 1,
    averageRating: 1,
    reviewCount: 1,
    createdAt: 1,
    updatedAt: 1,
  };

  if (isPublic) {
    delete itemProjection.barcode;
    delete itemProjection.lowStockThreshold;
  } else {
    itemProjection.costPrice = 1;
    itemProjection.healthScore = 1;
    itemProjection.grossMargin = 1;
  }

  const pipeline: PipelineStage[] = [
    { $match: baseMatch },
    {
      $lookup: {
        from: 'categories',
        localField: 'categoryId',
        foreignField: '_id',
        as: 'category',
      },
    },
    {
      $unwind: {
        path: '$category',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $lookup: {
        from: 'categories',
        localField: 'subcategoryId',
        foreignField: '_id',
        as: 'subcategory',
      },
    },
    {
      $unwind: {
        path: '$subcategory',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $lookup: {
        from: 'collections',
        localField: 'collectionIds',
        foreignField: '_id',
        as: 'collections',
      },
    },
    {
      $addFields: {
        discountAmount: {
          $max: [0, { $subtract: ['$mrp', '$sellingPrice'] }],
        },
        discountPercentage: {
          $cond: [
            { $gt: ['$mrp', 0] },
            {
              $round: [
                {
                  $multiply: [
                    { $divide: [{ $max: [0, { $subtract: ['$mrp', '$sellingPrice'] }] }, '$mrp'] },
                    100,
                  ],
                },
                1,
              ],
            },
            0,
          ],
        },
        stockStatus: {
          $cond: [
            { $lte: ['$stockQuantity', 0] },
            'out_of_stock',
            {
              $cond: [
                { $lte: ['$stockQuantity', '$lowStockThreshold'] },
                'low_stock',
                'in_stock',
              ],
            },
          ],
        },
        grossMargin: {
          $cond: [
            { $gt: ['$sellingPrice', 0] },
            {
              $round: [
                {
                  $multiply: [
                    { $divide: [{ $subtract: ['$sellingPrice', '$costPrice'] }, '$sellingPrice'] },
                    100,
                  ],
                },
                2,
              ],
            },
            0,
          ],
        },
      },
    },
  ];

  if (postLookupMatch.length > 0) {
    pipeline.push({
      $match: postLookupMatch.length === 1 ? postLookupMatch[0] : { $and: postLookupMatch },
    });
  }

  pipeline.push({
    $facet: {
      items: [
        { $sort: sortStage },
        { $skip: skip },
        { $limit: limit },
        { $project: itemProjection },
      ],
      totalCount: [{ $count: 'count' }],
      categoryFacets: [
        {
          $group: {
            _id: '$category._id',
            name: { $first: '$category.name' },
            slug: { $first: '$category.slug' },
            count: { $sum: 1 },
          },
        },
        { $match: { _id: { $ne: null } } },
        { $sort: { count: -1, name: 1 } },
      ],
      brandFacets: [
        {
          $group: {
            _id: '$brand',
            count: { $sum: 1 },
          },
        },
        { $match: { _id: { $nin: [null, ''] } } },
        { $sort: { count: -1, _id: 1 } },
      ],
      priceRange: [
        {
          $group: {
            _id: null,
            minPrice: { $min: '$sellingPrice' },
            maxPrice: { $max: '$sellingPrice' },
            avgPrice: { $avg: '$sellingPrice' },
          },
        },
      ],
    },
  });

  return pipeline;
}
