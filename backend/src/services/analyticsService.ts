import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { ProductEvent } from '../models/ProductEvent.js';
import { SearchLog } from '../models/SearchLog.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import {
  buildOverviewSummaryPipeline,
  buildCategoryBreakdownPipeline,
  buildInventoryDistributionPipeline,
  buildPriceDistributionPipeline,
  buildProductCreationTrendPipeline,
  buildCompletenessReportPipeline,
  buildTopEngagedProductsPipeline,
  buildEventTimelinePipeline,
  buildSearchInsightsPipeline,
  buildCustomerSummaryPipeline,
  buildCustomerMonthlyTrendsPipeline,
  buildAuthActivityTimelinePipeline,
} from '../aggregations/analyticsAggregations.js';
import { buildProductDiscoveryPipeline } from '../aggregations/productAggregations.js';
import { AppError } from '../utils/errors.js';

export async function getOverviewAnalytics() {
  const [summaryRows, categoryCount, topProducts, customerRows] = await Promise.all([
    Product.aggregate(buildOverviewSummaryPipeline()),
    Category.countDocuments({ isActive: true }),
    Product.aggregate(buildTopEngagedProductsPipeline(5)),
    User.aggregate(buildCustomerSummaryPipeline()),
  ]);

  const summary = summaryRows[0] ?? {
    totalProducts: 0,
    publishedProducts: 0,
    draftProducts: 0,
    archivedProducts: 0,
    totalUnits: 0,
    inventoryCostValue: 0,
    potentialRetailValue: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    averageHealthScore: 0,
    totalViews: 0,
    totalEnquiries: 0,
  };

  const customerSummary = customerRows[0] ?? {
    totalRegistered: 0,
    activeAccounts: 0,
    loggedInLast7Days: 0,
    loggedInLast30Days: 0,
    newLast30Days: 0,
    totalWishlistedItems: 0,
    totalComparedItems: 0,
  };

  return {
    ...summary,
    categoryCount,
    topProducts,
    customerSummary,
  };
}

export async function getCategoryAnalytics() {
  return Product.aggregate(buildCategoryBreakdownPipeline());
}

export async function getInventoryAnalytics() {
  const [distribution, lowStockItems] = await Promise.all([
    Product.aggregate(buildInventoryDistributionPipeline()),
    Product.find({
      status: { $ne: 'deleted' },
      $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] },
    })
      .select('name sku slug stockQuantity lowStockThreshold sellingPrice costPrice status')
      .sort({ stockQuantity: 1 })
      .limit(15)
      .lean(),
  ]);

  return { distribution, lowStockItems };
}

export async function getPriceDistributionAnalytics() {
  return Product.aggregate(buildPriceDistributionPipeline());
}

export async function getProductTrendsAnalytics() {
  const [creationTrends, completenessBands] = await Promise.all([
    Product.aggregate(buildProductCreationTrendPipeline()),
    Product.aggregate(buildCompletenessReportPipeline()),
  ]);
  return { creationTrends, completenessBands };
}

export async function getEngagementAnalytics(days = 30) {
  const [timeline, topEngaged] = await Promise.all([
    ProductEvent.aggregate(buildEventTimelinePipeline(days)),
    Product.aggregate(buildTopEngagedProductsPipeline(10)),
  ]);
  return { timeline, topEngaged };
}

export async function getSearchInsightsAnalytics(days = 30) {
  const [facet] = await SearchLog.aggregate(buildSearchInsightsPipeline(days));
  return {
    topSearches: facet?.topSearches ?? [],
    zeroResultSearches: facet?.zeroResultSearches ?? [],
    totalSearchEvents: facet?.totalSearchEvents?.[0]?.count ?? 0,
  };
}

export async function getCustomerAnalytics(page = 1, limit = 15) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));

  const [summaryRows, monthlyRegistrations, authTimeline, memberList, total] =
    await Promise.all([
      User.aggregate(buildCustomerSummaryPipeline()),
      User.aggregate(buildCustomerMonthlyTrendsPipeline()),
      AuditLog.aggregate(buildAuthActivityTimelinePipeline(30)),
      User.aggregate([
        { $match: { role: 'customer' } },
        { $sort: { lastLoginAt: -1, createdAt: -1 } },
        { $skip: (safePage - 1) * safeLimit },
        { $limit: safeLimit },
        {
          $project: {
            _id: 1,
            name: 1,
            username: 1,
            email: 1,
            isActive: 1,
            lastLoginAt: 1,
            createdAt: 1,
            wishlistCount: { $size: { $ifNull: ['$wishlistProductIds', []] } },
            compareCount: { $size: { $ifNull: ['$compareProductIds', []] } },
          },
        },
      ]),
      User.countDocuments({ role: 'customer' }),
    ]);

  return {
    summary: summaryRows[0] ?? {
      totalRegistered: 0,
      activeAccounts: 0,
      loggedInLast7Days: 0,
      loggedInLast30Days: 0,
      newLast30Days: 0,
      totalWishlistedItems: 0,
      totalComparedItems: 0,
    },
    monthlyRegistrations,
    authTimeline,
    members: memberList,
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

export interface AggregationTemplateMeta {
  id: string;
  name: string;
  description: string;
  collection: 'products' | 'productevents';
}

export const AGGREGATION_TEMPLATES: AggregationTemplateMeta[] = [
  {
    id: 'product_discovery_facet',
    name: 'Product Discovery + Faceted Search',
    description:
      'Joins categories & collections, computes discount & stock status, and uses $facet for server-side pagination + facet counts.',
    collection: 'products',
  },
  {
    id: 'overview_valuation',
    name: 'Catalog Overview & Inventory Valuation',
    description:
      'Computes status counts, total units, cost valuation, and potential retail valuation in a single $group pass.',
    collection: 'products',
  },
  {
    id: 'category_performance',
    name: 'Category Price & Stock Statistics',
    description:
      'Groups products by category, runs $lookup on categories, and calculates avg/min/max prices and stock valuation.',
    collection: 'products',
  },
  {
    id: 'inventory_distribution',
    name: 'Stock Availability Distribution',
    description:
      'Classifies every product into Healthy Stock, Low Stock, or Out of Stock via $cond and aggregates cost/retail value.',
    collection: 'products',
  },
  {
    id: 'price_bands',
    name: 'Price Band & Gross Margin Distribution',
    description:
      'Buckets products into INR price ranges with $switch and computes average gross margin per band.',
    collection: 'products',
  },
  {
    id: 'monthly_trends',
    name: 'Monthly Creation & Publication Trends',
    description:
      'Uses $dateToString to group catalog growth and publication velocity by YYYY-MM.',
    collection: 'products',
  },
  {
    id: 'completeness_report',
    name: 'Product Health Score Bands',
    description:
      'Aggregates catalog quality distribution across Excellent, Good, Needs Work, and Critical health bands.',
    collection: 'products',
  },
  {
    id: 'engagement_timeline',
    name: 'Daily Product Engagement Timeline',
    description:
      'Aggregates real ProductEvent views, WhatsApp enquiry clicks, shares, and QR scans over the past 30 days.',
    collection: 'productevents',
  },
];

export async function runApprovedAggregationTemplate(
  templateId: string,
  params: { search?: string; category?: string; page?: number; limit?: number },
  explain = false
) {
  const meta = AGGREGATION_TEMPLATES.find((t) => t.id === templateId);
  if (!meta) {
    throw new AppError('Unknown aggregation template id', 400, 'UNKNOWN_TEMPLATE');
  }

  let pipeline;
  if (templateId === 'product_discovery_facet') {
    pipeline = buildProductDiscoveryPipeline({
      isPublic: false,
      search: params.search,
      category: params.category,
      page: params.page ?? 1,
      limit: Math.min(20, params.limit ?? 5),
    });
  } else if (templateId === 'overview_valuation') {
    pipeline = buildOverviewSummaryPipeline();
  } else if (templateId === 'category_performance') {
    pipeline = buildCategoryBreakdownPipeline();
  } else if (templateId === 'inventory_distribution') {
    pipeline = buildInventoryDistributionPipeline();
  } else if (templateId === 'price_bands') {
    pipeline = buildPriceDistributionPipeline();
  } else if (templateId === 'monthly_trends') {
    pipeline = buildProductCreationTrendPipeline();
  } else if (templateId === 'completeness_report') {
    pipeline = buildCompletenessReportPipeline();
  } else {
    pipeline = buildEventTimelinePipeline(30);
  }

  const targetModel = meta.collection === 'productevents' ? ProductEvent : Product;
  const start = performance.now();
  const result = await targetModel.aggregate(pipeline);
  const executionTimeMs = Math.round((performance.now() - start) * 100) / 100;

  let explainSummary: Record<string, unknown> | null = null;
  if (explain) {
    try {
      const rawExplain = (await targetModel
        .aggregate(pipeline)
        .explain('executionStats')) as Record<string, any>;
      const firstStage = Array.isArray(rawExplain?.stages) ? rawExplain.stages[0] : null;
      const execStats =
        rawExplain?.executionStats ||
        firstStage?.$cursor?.executionStats ||
        null;
      explainSummary = {
        executionTimeMillis: execStats?.executionTimeMillis ?? executionTimeMs,
        totalDocsExamined: execStats?.totalDocsExamined ?? null,
        totalKeysExamined: execStats?.totalKeysExamined ?? null,
        nReturned: execStats?.nReturned ?? null,
        winningPlanStage:
          execStats?.executionStages?.stage ||
          firstStage?.$cursor?.queryPlanner?.winningPlan?.stage ||
          'AGGREGATION_PIPELINE',
        raw: rawExplain,
      };
    } catch {
      explainSummary = {
        executionTimeMillis: executionTimeMs,
        note: 'Detailed explain executionStats unavailable on current MongoDB topology',
      };
    }
  }

  return {
    template: meta,
    pipeline,
    executionTimeMs,
    resultCount: Array.isArray(result) ? result.length : 0,
    result,
    ...(explain ? { explain: explainSummary } : {}),
  };
}
