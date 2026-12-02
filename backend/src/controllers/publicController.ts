import crypto from 'crypto';
import type { Request, Response } from 'express';
import {
  queryProductsWithAggregation,
  getPublicProductBySlug,
} from '../services/productService.js';
import { listCategories, listCollections } from '../services/categoryService.js';
import { Collection } from '../models/Collection.js';
import { Product } from '../models/Product.js';
import { ProductEvent } from '../models/ProductEvent.js';
import { SearchLog } from '../models/SearchLog.js';
import { Settings } from '../models/Settings.js';
import { sendSuccess } from '../utils/http.js';
import { AppError } from '../utils/errors.js';
import type { ProductDiscoveryQuery } from '../aggregations/productAggregations.js';

export async function getPublicProducts(req: Request, res: Response): Promise<void> {
  const q = (req as Request & { validatedQuery: ProductDiscoveryQuery }).validatedQuery;
  const result = await queryProductsWithAggregation({ ...q, isPublic: true });

  const rawSearch = q.search?.trim();
  if (rawSearch && rawSearch.length >= 2 && (q.page ?? 1) === 1) {
    const rawIdentity = `${req.ip ?? 'unknown'}|${req.headers['user-agent'] ?? 'ua'}`;
    const sessionHash = crypto
      .createHash('sha256')
      .update(rawIdentity)
      .digest('hex')
      .slice(0, 24);
    const normalizedTerm = rawSearch.toLowerCase();
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);

    void SearchLog.exists({
      normalizedTerm,
      sessionHash,
      createdAt: { $gte: fiveMinAgo },
    })
      .then((exists) => {
        if (!exists) {
          return SearchLog.create({
            term: rawSearch,
            normalizedTerm,
            categorySlug: q.category?.trim().toLowerCase() ?? '',
            resultsCount: result.pagination.total,
            sessionHash,
          });
        }
        return null;
      })
      .catch(() => {});
  }

  sendSuccess(res, {
    data: result.items,
    meta: { pagination: result.pagination, facets: result.facets },
  });
}

export async function getPublicProductDetail(req: Request, res: Response): Promise<void> {
  const result = await getPublicProductBySlug(String(req.params.slug));
  sendSuccess(res, { data: result });
}

export async function getPublicCategories(_req: Request, res: Response): Promise<void> {
  const categories = await listCategories(true);
  sendSuccess(res, { data: categories });
}

export async function getPublicCollections(_req: Request, res: Response): Promise<void> {
  const collections = await listCollections(true);
  sendSuccess(res, { data: collections });
}

export async function getPublicCollectionBySlug(req: Request, res: Response): Promise<void> {
  const collection = await Collection.findOne({
    slug: String(req.params.slug).toLowerCase(),
    isPublished: true,
  }).lean();

  if (!collection) {
    throw new AppError('Collection not found', 404, 'COLLECTION_NOT_FOUND');
  }

  const productsResult = await queryProductsWithAggregation({
    isPublic: true,
    collection: collection.slug,
    page: Number(req.query.page ?? 1) || 1,
    limit: Math.min(48, Number(req.query.limit ?? 12) || 12),
    sort: 'newest',
  });

  sendSuccess(res, {
    data: {
      collection,
      products: productsResult.items,
    },
    meta: { pagination: productsResult.pagination },
  });
}

export async function getPublicSettings(_req: Request, res: Response): Promise<void> {
  const existing = await Settings.findOne({ key: 'global' }).lean();
  const settings = existing ?? (await Settings.create({ key: 'global' })).toJSON();
  sendSuccess(res, {
    data: {
      businessName: settings.businessName,
      tagline: settings.tagline,
      whatsappNumber: settings.whatsappNumber,
      supportEmail: settings.supportEmail,
      address: settings.address,
      currency: settings.currency,
      businessLogoUrl: settings.businessLogoUrl,
      catalogueFooterNote: settings.catalogueFooterNote,
      enablePublicEnquiry: settings.enablePublicEnquiry,
    },
  });
}

export async function trackPublicEvent(req: Request, res: Response): Promise<void> {
  const { productId, eventType, variantSku, source } = req.body;
  const product = await Product.findOne({ _id: productId, status: 'published' })
    .select('_id')
    .lean();

  if (!product) {
    throw new AppError('Published product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  const rawIdentity = `${req.ip ?? 'unknown'}|${req.headers['user-agent'] ?? 'ua'}`;
  const sessionHash = crypto.createHash('sha256').update(rawIdentity).digest('hex').slice(0, 24);

  // Deduplicate identical views/scans from same visitor session within 15 minutes
  const windowMinutes = eventType === 'enquiry_click' ? 1 : 15;
  const recentCutoff = new Date(Date.now() - windowMinutes * 60 * 1000);

  const duplicate = await ProductEvent.exists({
    productId: product._id,
    eventType,
    sessionHash,
    createdAt: { $gte: recentCutoff },
  });

  if (duplicate) {
    sendSuccess(res, {
      statusCode: 200,
      data: { recorded: false, deduplicated: true },
    });
    return;
  }

  await ProductEvent.create({
    productId: product._id,
    eventType,
    sessionHash,
    variantSku,
    source,
  });

  if (eventType === 'view') {
    await Product.updateOne({ _id: product._id }, { $inc: { viewCount: 1 } });
  } else if (eventType === 'enquiry_click') {
    await Product.updateOne({ _id: product._id }, { $inc: { enquiryCount: 1 } });
  }

  sendSuccess(res, {
    statusCode: 201,
    data: { recorded: true, deduplicated: false },
  });
}
