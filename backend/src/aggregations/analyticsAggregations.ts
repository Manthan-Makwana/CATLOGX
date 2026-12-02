import type { PipelineStage } from 'mongoose';

/**
 * Pipeline 1: Overview Inventory & Status Summary
 * Computes active product counts by status, inventory quantities,
 * inventory cost valuation, potential retail valuation, and stock alert counts.
 */
export function buildOverviewSummaryPipeline(): PipelineStage[] {
  return [
    { $match: { status: { $ne: 'deleted' } } },
    {
      $group: {
        _id: null,
        totalProducts: { $sum: 1 },
        publishedProducts: {
          $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] },
        },
        draftProducts: {
          $sum: { $cond: [{ $eq: ['$status', 'draft'] }, 1, 0] },
        },
        archivedProducts: {
          $sum: { $cond: [{ $eq: ['$status', 'archived'] }, 1, 0] },
        },
        totalUnits: { $sum: '$stockQuantity' },
        inventoryCostValue: {
          $sum: { $multiply: ['$stockQuantity', '$costPrice'] },
        },
        potentialRetailValue: {
          $sum: { $multiply: ['$stockQuantity', '$sellingPrice'] },
        },
        lowStockCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $gt: ['$stockQuantity', 0] },
                  { $lte: ['$stockQuantity', '$lowStockThreshold'] },
                ],
              },
              1,
              0,
            ],
          },
        },
        outOfStockCount: {
          $sum: { $cond: [{ $lte: ['$stockQuantity', 0] }, 1, 0] },
        },
        averageHealthScore: { $avg: '$healthScore' },
        totalViews: { $sum: '$viewCount' },
        totalEnquiries: { $sum: '$enquiryCount' },
      },
    },
    {
      $project: {
        _id: 0,
        totalProducts: 1,
        publishedProducts: 1,
        draftProducts: 1,
        archivedProducts: 1,
        totalUnits: 1,
        inventoryCostValue: { $round: ['$inventoryCostValue', 2] },
        potentialRetailValue: { $round: ['$potentialRetailValue', 2] },
        lowStockCount: 1,
        outOfStockCount: 1,
        averageHealthScore: { $round: [{ $ifNull: ['$averageHealthScore', 0] }, 1] },
        totalViews: 1,
        totalEnquiries: 1,
      },
    },
  ];
}

/**
 * Pipeline 2: Category Performance & Price Statistics
 * Groups products by category, joins category metadata, and calculates
 * product counts, average/min/max prices, stock units, and valuation.
 */
export function buildCategoryBreakdownPipeline(): PipelineStage[] {
  return [
    { $match: { status: { $ne: 'deleted' } } },
    {
      $group: {
        _id: '$categoryId',
        productCount: { $sum: 1 },
        publishedCount: {
          $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] },
        },
        avgPrice: { $avg: '$sellingPrice' },
        minPrice: { $min: '$sellingPrice' },
        maxPrice: { $max: '$sellingPrice' },
        totalStockUnits: { $sum: '$stockQuantity' },
        potentialRetailValue: {
          $sum: { $multiply: ['$stockQuantity', '$sellingPrice'] },
        },
        totalViews: { $sum: '$viewCount' },
        totalEnquiries: { $sum: '$enquiryCount' },
        avgHealthScore: { $avg: '$healthScore' },
      },
    },
    {
      $lookup: {
        from: 'categories',
        localField: '_id',
        foreignField: '_id',
        as: 'category',
      },
    },
    { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        categoryId: '$_id',
        categoryName: { $ifNull: ['$category.name', 'Uncategorized'] },
        categorySlug: { $ifNull: ['$category.slug', 'uncategorized'] },
        productCount: 1,
        publishedCount: 1,
        avgPrice: { $round: [{ $ifNull: ['$avgPrice', 0] }, 2] },
        minPrice: { $round: [{ $ifNull: ['$minPrice', 0] }, 2] },
        maxPrice: { $round: [{ $ifNull: ['$maxPrice', 0] }, 2] },
        totalStockUnits: 1,
        potentialRetailValue: { $round: ['$potentialRetailValue', 2] },
        totalViews: 1,
        totalEnquiries: 1,
        avgHealthScore: { $round: [{ $ifNull: ['$avgHealthScore', 0] }, 1] },
      },
    },
    { $sort: { productCount: -1, categoryName: 1 } },
  ];
}

/**
 * Pipeline 3: Stock Availability Distribution & Valuation Breakdown
 */
export function buildInventoryDistributionPipeline(): PipelineStage[] {
  return [
    { $match: { status: { $ne: 'deleted' } } },
    {
      $addFields: {
        stockBucket: {
          $cond: [
            { $lte: ['$stockQuantity', 0] },
            'Out of Stock',
            {
              $cond: [
                { $lte: ['$stockQuantity', '$lowStockThreshold'] },
                'Low Stock',
                'Healthy Stock',
              ],
            },
          ],
        },
      },
    },
    {
      $group: {
        _id: '$stockBucket',
        productCount: { $sum: 1 },
        totalUnits: { $sum: '$stockQuantity' },
        costValuation: {
          $sum: { $multiply: ['$stockQuantity', '$costPrice'] },
        },
        retailValuation: {
          $sum: { $multiply: ['$stockQuantity', '$sellingPrice'] },
        },
      },
    },
    {
      $project: {
        _id: 0,
        status: '$_id',
        productCount: 1,
        totalUnits: 1,
        costValuation: { $round: ['$costValuation', 2] },
        retailValuation: { $round: ['$retailValuation', 2] },
      },
    },
    { $sort: { productCount: -1 } },
  ];
}

/**
 * Pipeline 4: Price Range Distribution Buckets
 */
export function buildPriceDistributionPipeline(): PipelineStage[] {
  return [
    { $match: { status: { $ne: 'deleted' } } },
    {
      $addFields: {
        priceBand: {
          $switch: {
            branches: [
              { case: { $lt: ['$sellingPrice', 1000] }, then: 'Under 1,000' },
              { case: { $lt: ['$sellingPrice', 5000] }, then: '1,000 - 4,999' },
              { case: { $lt: ['$sellingPrice', 15000] }, then: '5,000 - 14,999' },
              { case: { $lt: ['$sellingPrice', 50000] }, then: '15,000 - 49,999' },
            ],
            default: '50,000+',
          },
        },
        bandOrder: {
          $switch: {
            branches: [
              { case: { $lt: ['$sellingPrice', 1000] }, then: 1 },
              { case: { $lt: ['$sellingPrice', 5000] }, then: 2 },
              { case: { $lt: ['$sellingPrice', 15000] }, then: 3 },
              { case: { $lt: ['$sellingPrice', 50000] }, then: 4 },
            ],
            default: 5,
          },
        },
      },
    },
    {
      $group: {
        _id: '$priceBand',
        order: { $first: '$bandOrder' },
        count: { $sum: 1 },
        avgMargin: {
          $avg: {
            $cond: [
              { $gt: ['$sellingPrice', 0] },
              {
                $multiply: [
                  { $divide: [{ $subtract: ['$sellingPrice', '$costPrice'] }, '$sellingPrice'] },
                  100,
                ],
              },
              0,
            ],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        band: '$_id',
        order: 1,
        count: 1,
        avgMargin: { $round: ['$avgMargin', 1] },
      },
    },
    { $sort: { order: 1 } },
  ];
}

/**
 * Pipeline 5: Monthly Product Creation Trends
 */
export function buildProductCreationTrendPipeline(): PipelineStage[] {
  return [
    { $match: { status: { $ne: 'deleted' } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
        createdCount: { $sum: 1 },
        publishedCount: {
          $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] },
        },
      },
    },
    {
      $project: {
        _id: 0,
        month: '$_id',
        createdCount: 1,
        publishedCount: 1,
      },
    },
    { $sort: { month: 1 } },
  ];
}

/**
 * Pipeline 6: Product Completeness / Health Score Distribution
 */
export function buildCompletenessReportPipeline(): PipelineStage[] {
  return [
    { $match: { status: { $ne: 'deleted' } } },
    {
      $addFields: {
        healthBand: {
          $switch: {
            branches: [
              { case: { $gte: ['$healthScore', 85] }, then: 'Excellent (85-100)' },
              { case: { $gte: ['$healthScore', 60] }, then: 'Good (60-84)' },
              { case: { $gte: ['$healthScore', 40] }, then: 'Needs Work (40-59)' },
            ],
            default: 'Critical (<40)',
          },
        },
      },
    },
    {
      $group: {
        _id: '$healthBand',
        count: { $sum: 1 },
        avgScore: { $avg: '$healthScore' },
      },
    },
    {
      $project: {
        _id: 0,
        band: '$_id',
        count: 1,
        avgScore: { $round: ['$avgScore', 1] },
      },
    },
    { $sort: { avgScore: -1 } },
  ];
}

/**
 * Pipeline 7: Top Viewed & Most Engaged Products
 */
export function buildTopEngagedProductsPipeline(limit = 10): PipelineStage[] {
  return [
    { $match: { status: { $ne: 'deleted' } } },
    { $sort: { viewCount: -1, enquiryCount: -1, _id: 1 } },
    { $limit: limit },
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
      $project: {
        _id: 1,
        name: 1,
        slug: 1,
        sku: 1,
        categoryName: { $ifNull: ['$category.name', 'Uncategorized'] },
        sellingPrice: 1,
        stockQuantity: 1,
        viewCount: 1,
        enquiryCount: 1,
        healthScore: 1,
      },
    },
  ];
}

/**
 * Pipeline 8: Daily Event Engagement Timeline from ProductEvent collection
 */
export function buildEventTimelinePipeline(days = 30): PipelineStage[] {
  const since = new Date();
  since.setDate(since.getDate() - days);

  return [
    { $match: { createdAt: { $gte: since } } },
    {
      $group: {
        _id: {
          date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          eventType: '$eventType',
        },
        count: { $sum: 1 },
      },
    },
    {
      $group: {
        _id: '$_id.date',
        views: {
          $sum: { $cond: [{ $eq: ['$_id.eventType', 'view'] }, '$count', 0] },
        },
        enquiries: {
          $sum: { $cond: [{ $eq: ['$_id.eventType', 'enquiry_click'] }, '$count', 0] },
        },
        shares: {
          $sum: { $cond: [{ $eq: ['$_id.eventType', 'share'] }, '$count', 0] },
        },
        qrScans: {
          $sum: { $cond: [{ $eq: ['$_id.eventType', 'qr_scan'] }, '$count', 0] },
        },
      },
    },
    {
      $project: {
        _id: 0,
        date: '$_id',
        views: 1,
        enquiries: 1,
        shares: 1,
        qrScans: 1,
      },
    },
    { $sort: { date: 1 } },
  ];
}

/**
 * Pipeline 9: Search Demand & Zero-Result Catalog Gaps
 */
export function buildSearchInsightsPipeline(days = 30): PipelineStage[] {
  const since = new Date();
  since.setDate(since.getDate() - days);

  return [
    { $match: { createdAt: { $gte: since } } },
    {
      $facet: {
        topSearches: [
          {
            $group: {
              _id: '$normalizedTerm',
              term: { $first: '$term' },
              searchCount: { $sum: 1 },
              avgResults: { $avg: '$resultsCount' },
              lastSearchedAt: { $max: '$createdAt' },
            },
          },
          { $sort: { searchCount: -1, lastSearchedAt: -1 } },
          { $limit: 15 },
          {
            $project: {
              _id: 0,
              term: 1,
              normalizedTerm: '$_id',
              searchCount: 1,
              avgResults: { $round: ['$avgResults', 1] },
              lastSearchedAt: 1,
            },
          },
        ],
        zeroResultSearches: [
          { $match: { resultsCount: 0 } },
          {
            $group: {
              _id: '$normalizedTerm',
              term: { $first: '$term' },
              missCount: { $sum: 1 },
              lastSearchedAt: { $max: '$createdAt' },
            },
          },
          { $sort: { missCount: -1, lastSearchedAt: -1 } },
          { $limit: 15 },
          {
            $project: {
              _id: 0,
              term: 1,
              normalizedTerm: '$_id',
              missCount: 1,
              lastSearchedAt: 1,
            },
          },
        ],
        totalSearchEvents: [{ $count: 'count' }],
      },
    },
  ];
}

/**
 * Pipeline 10: Registered Customer Summary (MongoDB $group on User)
 */
export function buildCustomerSummaryPipeline(): PipelineStage[] {
  const now = Date.now();
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

  return [
    { $match: { role: 'customer' } },
    {
      $group: {
        _id: null,
        totalRegistered: { $sum: 1 },
        activeAccounts: { $sum: { $cond: ['$isActive', 1, 0] } },
        loggedInLast7Days: {
          $sum: {
            $cond: [
              { $and: [{ $ne: ['$lastLoginAt', null] }, { $gte: ['$lastLoginAt', sevenDaysAgo] }] },
              1,
              0,
            ],
          },
        },
        loggedInLast30Days: {
          $sum: {
            $cond: [
              { $and: [{ $ne: ['$lastLoginAt', null] }, { $gte: ['$lastLoginAt', thirtyDaysAgo] }] },
              1,
              0,
            ],
          },
        },
        newLast30Days: {
          $sum: { $cond: [{ $gte: ['$createdAt', thirtyDaysAgo] }, 1, 0] },
        },
        totalWishlistedItems: {
          $sum: { $size: { $ifNull: ['$wishlistProductIds', []] } },
        },
        totalComparedItems: {
          $sum: { $size: { $ifNull: ['$compareProductIds', []] } },
        },
      },
    },
    { $project: { _id: 0 } },
  ];
}

/**
 * Pipeline 11: Monthly Customer Registration Velocity
 */
export function buildCustomerMonthlyTrendsPipeline(): PipelineStage[] {
  return [
    { $match: { role: 'customer' } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
        registrations: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        month: '$_id',
        registrations: 1,
      },
    },
    { $sort: { month: 1 } },
  ];
}

/**
 * Pipeline 12: Daily Auth & Account Activity Timeline from AuditLog
 */
export function buildAuthActivityTimelinePipeline(days = 30): PipelineStage[] {
  const since = new Date();
  since.setDate(since.getDate() - days);

  return [
    {
      $match: {
        createdAt: { $gte: since },
        action: { $in: ['USER_REGISTER', 'AUTH_LOGIN', 'ACCOUNT_DELETE'] },
      },
    },
    {
      $group: {
        _id: {
          date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          action: '$action',
        },
        count: { $sum: 1 },
      },
    },
    {
      $group: {
        _id: '$_id.date',
        registrations: {
          $sum: { $cond: [{ $eq: ['$_id.action', 'USER_REGISTER'] }, '$count', 0] },
        },
        logins: {
          $sum: { $cond: [{ $eq: ['$_id.action', 'AUTH_LOGIN'] }, '$count', 0] },
        },
        deletions: {
          $sum: { $cond: [{ $eq: ['$_id.action', 'ACCOUNT_DELETE'] }, '$count', 0] },
        },
      },
    },
    {
      $project: {
        _id: 0,
        date: '$_id',
        registrations: 1,
        logins: 1,
        deletions: 1,
      },
    },
    { $sort: { date: 1 } },
  ];
}
