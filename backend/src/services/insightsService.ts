import { Product } from '../models/Product.js';
import { getTopRestockDemand } from './alertService.js';

export interface SmartInsight {
  id: string;
  severity: 'critical' | 'warning' | 'info' | 'positive';
  category: string;
  title: string;
  description: string;
  count: number;
  actionLabel: string;
  actionRoute: string;
  affectedProducts: Array<{
    _id: string;
    name: string;
    sku: string;
    metric?: string;
    editRoute: string;
  }>;
}

export async function generateSmartInsights(): Promise<{
  generatedAt: string;
  insights: SmartInsight[];
  summary: {
    criticalCount: number;
    warningCount: number;
    totalActionable: number;
  };
}> {
  const outdatedCutoff = new Date();
  outdatedCutoff.setDate(outdatedCutoff.getDate() - 90);

  const [
    missingImages,
    incompleteDescriptions,
    outOfStock,
    lowStock,
    sellingBelowCost,
    draftProducts,
    lowCompleteness,
    outdatedListings,
    topViewed,
    restockDemand,
  ] = await Promise.all([
    Product.find({
      status: { $ne: 'deleted' },
      $or: [{ images: { $exists: false } }, { images: { $size: 0 } }],
    })
      .select('name sku')
      .limit(10)
      .lean(),
    Product.find({
      status: { $ne: 'deleted' },
      $expr: {
        $or: [
          { $lt: [{ $strLenCP: { $ifNull: ['$shortDescription', ''] } }, 20] },
          { $lt: [{ $strLenCP: { $ifNull: ['$detailedDescription', ''] } }, 50] },
        ],
      },
    })
      .select('name sku')
      .limit(10)
      .lean(),
    Product.find({
      status: { $ne: 'deleted' },
      stockQuantity: { $lte: 0 },
    })
      .select('name sku stockQuantity')
      .limit(10)
      .lean(),
    Product.find({
      status: { $ne: 'deleted' },
      $expr: {
        $and: [
          { $gt: ['$stockQuantity', 0] },
          { $lte: ['$stockQuantity', '$lowStockThreshold'] },
        ],
      },
    })
      .select('name sku stockQuantity lowStockThreshold')
      .limit(10)
      .lean(),
    Product.find({
      status: { $ne: 'deleted' },
      $expr: { $lt: ['$sellingPrice', '$costPrice'] },
    })
      .select('name sku sellingPrice costPrice')
      .limit(10)
      .lean(),
    Product.find({ status: 'draft' }).select('name sku').limit(10).lean(),
    Product.find({
      status: { $ne: 'deleted' },
      healthScore: { $lt: 65 },
    })
      .select('name sku healthScore')
      .sort({ healthScore: 1 })
      .limit(10)
      .lean(),
    Product.find({
      status: 'published',
      updatedAt: { $lt: outdatedCutoff },
    })
      .select('name sku updatedAt')
      .limit(10)
      .lean(),
    Product.find({
      status: 'published',
      viewCount: { $gt: 0 },
    })
      .select('name sku viewCount enquiryCount')
      .sort({ viewCount: -1 })
      .limit(5)
      .lean(),
    getTopRestockDemand(5),
  ]);

  const insights: SmartInsight[] = [];

  if (sellingBelowCost.length > 0) {
    insights.push({
      id: 'selling-below-cost',
      severity: 'critical',
      category: 'Pricing Risk',
      title: `${sellingBelowCost.length} product(s) priced below cost`,
      description:
        'Selling price is currently lower than configured cost price, resulting in negative gross margin.',
      count: sellingBelowCost.length,
      actionLabel: 'Open Pricing Studio',
      actionRoute: '/admin/pricing',
      affectedProducts: sellingBelowCost.map((p) => ({
        _id: p._id.toString(),
        name: p.name,
        sku: p.sku,
        metric: `Sell ${p.sellingPrice} vs Cost ${p.costPrice}`,
        editRoute: `/admin/products/${p._id.toString()}/edit`,
      })),
    });
  }

  if (outOfStock.length > 0) {
    insights.push({
      id: 'out-of-stock',
      severity: 'critical',
      category: 'Inventory',
      title: `${outOfStock.length} product(s) are out of stock`,
      description: 'Zero available units remaining. Replenish stock or archive discontinued SKUs.',
      count: outOfStock.length,
      actionLabel: 'Manage Inventory',
      actionRoute: '/admin/inventory?filter=out_of_stock',
      affectedProducts: outOfStock.map((p) => ({
        _id: p._id.toString(),
        name: p.name,
        sku: p.sku,
        metric: '0 units',
        editRoute: `/admin/products/${p._id.toString()}/edit`,
      })),
    });
  }

  if (lowStock.length > 0) {
    insights.push({
      id: 'low-stock',
      severity: 'warning',
      category: 'Inventory',
      title: `${lowStock.length} product(s) below low-stock threshold`,
      description: 'Inventory is approaching depletion based on each SKU threshold.',
      count: lowStock.length,
      actionLabel: 'View Low Stock',
      actionRoute: '/admin/inventory?filter=low_stock',
      affectedProducts: lowStock.map((p) => ({
        _id: p._id.toString(),
        name: p.name,
        sku: p.sku,
        metric: `${p.stockQuantity} / ${p.lowStockThreshold} min`,
        editRoute: `/admin/products/${p._id.toString()}/edit`,
      })),
    });
  }

  if (missingImages.length > 0) {
    insights.push({
      id: 'missing-images',
      severity: 'warning',
      category: 'Catalog Quality',
      title: `${missingImages.length} product(s) missing imagery`,
      description: 'Products without images reduce catalog quality and lose 20 health score points.',
      count: missingImages.length,
      actionLabel: 'Open Media Library',
      actionRoute: '/admin/media',
      affectedProducts: missingImages.map((p) => ({
        _id: p._id.toString(),
        name: p.name,
        sku: p.sku,
        metric: '0 images',
        editRoute: `/admin/products/${p._id.toString()}/edit`,
      })),
    });
  }

  if (incompleteDescriptions.length > 0) {
    insights.push({
      id: 'incomplete-descriptions',
      severity: 'warning',
      category: 'Catalog Quality',
      title: `${incompleteDescriptions.length} product(s) need fuller descriptions`,
      description: 'Short or missing descriptions leave customers without product specifications.',
      count: incompleteDescriptions.length,
      actionLabel: 'Review Products',
      actionRoute: '/admin/products',
      affectedProducts: incompleteDescriptions.map((p) => ({
        _id: p._id.toString(),
        name: p.name,
        sku: p.sku,
        editRoute: `/admin/products/${p._id.toString()}/edit`,
      })),
    });
  }

  if (lowCompleteness.length > 0) {
    insights.push({
      id: 'low-health-score',
      severity: 'warning',
      category: 'Health Score',
      title: `${lowCompleteness.length} product(s) score below 65/100`,
      description: 'Complete missing SEO, specifications, or media fields to raise catalog readiness.',
      count: lowCompleteness.length,
      actionLabel: 'Sort by Health',
      actionRoute: '/admin/products?sort=health_asc',
      affectedProducts: lowCompleteness.map((p) => ({
        _id: p._id.toString(),
        name: p.name,
        sku: p.sku,
        metric: `Score ${p.healthScore}/100`,
        editRoute: `/admin/products/${p._id.toString()}/edit`,
      })),
    });
  }

  if (draftProducts.length > 0) {
    insights.push({
      id: 'draft-products',
      severity: 'info',
      category: 'Workflow',
      title: `${draftProducts.length} draft product(s) awaiting publication`,
      description: 'Draft entries are hidden from the public catalog until reviewed and published.',
      count: draftProducts.length,
      actionLabel: 'View Drafts',
      actionRoute: '/admin/products?status=draft',
      affectedProducts: draftProducts.map((p) => ({
        _id: p._id.toString(),
        name: p.name,
        sku: p.sku,
        editRoute: `/admin/products/${p._id.toString()}/edit`,
      })),
    });
  }

  if (outdatedListings.length > 0) {
    insights.push({
      id: 'outdated-listings',
      severity: 'info',
      category: 'Freshness',
      title: `${outdatedListings.length} published product(s) unchanged for 90+ days`,
      description: 'Verify current pricing, stock, and imagery for older catalog entries.',
      count: outdatedListings.length,
      actionLabel: 'Review Catalog',
      actionRoute: '/admin/products?sort=oldest',
      affectedProducts: outdatedListings.map((p) => ({
        _id: p._id.toString(),
        name: p.name,
        sku: p.sku,
        editRoute: `/admin/products/${p._id.toString()}/edit`,
      })),
    });
  }

  if (restockDemand.length > 0) {
    insights.push({
      id: 'restock-demand',
      severity: 'warning',
      category: 'Restock Demand',
      title: `${restockDemand.length} SKU(s) have active customer Back-in-Stock alerts`,
      description: 'Signed-in buyers are waiting for replenishment notifications on these products.',
      count: restockDemand.length,
      actionLabel: 'Restock in Inventory',
      actionRoute: '/admin/inventory?filter=out_of_stock',
      affectedProducts: restockDemand.map(
        (p: { _id: { toString(): string }; name: string; sku: string; subscriberCount: number }) => ({
          _id: p._id.toString(),
          name: p.name,
          sku: p.sku,
          metric: `${p.subscriberCount} waiting buyer(s)`,
          editRoute: `/admin/products/${p._id.toString()}/edit`,
        })
      ),
    });
  }

  if (topViewed.length > 0) {
    insights.push({
      id: 'frequently-viewed',
      severity: 'positive',
      category: 'Engagement',
      title: `Top ${topViewed.length} most-viewed published products`,
      description: 'Products generating the highest real visitor interest in the public catalog.',
      count: topViewed.length,
      actionLabel: 'Open Analytics',
      actionRoute: '/admin/analytics',
      affectedProducts: topViewed.map((p) => ({
        _id: p._id.toString(),
        name: p.name,
        sku: p.sku,
        metric: `${p.viewCount} views · ${p.enquiryCount} enquiries`,
        editRoute: `/admin/products/${p._id.toString()}/edit`,
      })),
    });
  }

  const criticalCount = insights.filter((i) => i.severity === 'critical').length;
  const warningCount = insights.filter((i) => i.severity === 'warning').length;

  return {
    generatedAt: new Date().toISOString(),
    insights,
    summary: {
      criticalCount,
      warningCount,
      totalActionable: insights.filter((i) => i.severity !== 'positive').length,
    },
  };
}
