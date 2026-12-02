export interface HealthCheckItem {
  key: string;
  label: string;
  points: number;
  maxPoints: number;
  passed: boolean;
  hint?: string;
  actionSection: 'basic' | 'category' | 'pricing' | 'media' | 'seo';
}

export interface HealthScoreResult {
  score: number;
  maxScore: number;
  breakdown: HealthCheckItem[];
  missing: HealthCheckItem[];
}

export interface HealthScoreInput {
  name?: string;
  sku?: string;
  shortDescription?: string;
  detailedDescription?: string;
  images?: Array<{ url?: string; isCover?: boolean }>;
  categoryId?: unknown;
  costPrice?: number;
  mrp?: number;
  sellingPrice?: number;
  stockQuantity?: number;
  lowStockThreshold?: number;
  specifications?: Array<{ key?: string; value?: string }>;
  seoTitle?: string;
  seoDescription?: string;
}

export function calculateProductHealthScore(product: HealthScoreInput): HealthScoreResult {
  const hasNameAndSku =
    Boolean(product.name && product.name.trim().length >= 3) &&
    Boolean(product.sku && product.sku.trim().length >= 3);

  const shortLen = product.shortDescription?.trim().length ?? 0;
  const detailLen = product.detailedDescription?.trim().length ?? 0;
  let descriptionPoints = 0;
  if (shortLen >= 20 && detailLen >= 50) {
    descriptionPoints = 15;
  } else if (shortLen >= 10 || detailLen >= 25) {
    descriptionPoints = 7;
  }

  const validImages = (product.images ?? []).filter((img) => Boolean(img.url));
  const imagePoints = validImages.length >= 2 ? 20 : validImages.length === 1 ? 12 : 0;

  const hasCategory = Boolean(product.categoryId);

  const selling = Number(product.sellingPrice ?? 0);
  const mrp = Number(product.mrp ?? 0);
  const cost = Number(product.costPrice ?? 0);
  const hasValidPricing = selling > 0 && mrp >= selling && selling >= cost;
  const pricingPoints = hasValidPricing ? 15 : selling > 0 ? 8 : 0;

  const hasInventory =
    typeof product.stockQuantity === 'number' &&
    product.stockQuantity >= 0 &&
    typeof product.lowStockThreshold === 'number' &&
    product.lowStockThreshold > 0;

  const validSpecs = (product.specifications ?? []).filter(
    (spec) => Boolean(spec.key?.trim()) && Boolean(spec.value?.trim())
  );
  const specPoints = validSpecs.length >= 2 ? 10 : validSpecs.length === 1 ? 5 : 0;

  const seoTitleLen = product.seoTitle?.trim().length ?? 0;
  const seoDescLen = product.seoDescription?.trim().length ?? 0;
  const seoPoints =
    seoTitleLen >= 10 && seoDescLen >= 30 ? 10 : seoTitleLen > 0 || seoDescLen > 0 ? 5 : 0;

  const breakdown: HealthCheckItem[] = [
    {
      key: 'identity',
      label: 'Valid product name and SKU',
      points: hasNameAndSku ? 10 : 0,
      maxPoints: 10,
      passed: hasNameAndSku,
      hint: hasNameAndSku ? undefined : 'Add a descriptive product name (3+ chars) and unique SKU.',
      actionSection: 'basic',
    },
    {
      key: 'description',
      label: 'Complete product description',
      points: descriptionPoints,
      maxPoints: 15,
      passed: descriptionPoints === 15,
      hint:
        descriptionPoints === 15
          ? undefined
          : 'Provide a short summary (20+ chars) and detailed description (50+ chars).',
      actionSection: 'basic',
    },
    {
      key: 'images',
      label: 'Product imagery',
      points: imagePoints,
      maxPoints: 20,
      passed: imagePoints === 20,
      hint:
        imagePoints === 20
          ? undefined
          : 'Upload or link at least 2 high-resolution product images.',
      actionSection: 'media',
    },
    {
      key: 'category',
      label: 'Category assigned',
      points: hasCategory ? 10 : 0,
      maxPoints: 10,
      passed: hasCategory,
      hint: hasCategory ? undefined : 'Assign a primary category for catalog discovery.',
      actionSection: 'category',
    },
    {
      key: 'pricing',
      label: 'Valid pricing structure',
      points: pricingPoints,
      maxPoints: 15,
      passed: pricingPoints === 15,
      hint:
        pricingPoints === 15
          ? undefined
          : 'Ensure Selling Price > 0, MRP >= Selling Price, and Selling Price >= Cost Price.',
      actionSection: 'pricing',
    },
    {
      key: 'inventory',
      label: 'Inventory & threshold configured',
      points: hasInventory ? 10 : 0,
      maxPoints: 10,
      passed: hasInventory,
      hint: hasInventory ? undefined : 'Set stock quantity and a low-stock alert threshold (> 0).',
      actionSection: 'pricing',
    },
    {
      key: 'specifications',
      label: 'Technical specifications',
      points: specPoints,
      maxPoints: 10,
      passed: specPoints === 10,
      hint: specPoints === 10 ? undefined : 'Add at least 2 key-value product specifications.',
      actionSection: 'category',
    },
    {
      key: 'seo',
      label: 'SEO metadata',
      points: seoPoints,
      maxPoints: 10,
      passed: seoPoints === 10,
      hint: seoPoints === 10 ? undefined : 'Set SEO title (10+ chars) and meta description (30+ chars).',
      actionSection: 'seo',
    },
  ];

  const score = breakdown.reduce((sum, item) => sum + item.points, 0);
  const missing = breakdown.filter((item) => !item.passed);

  return {
    score,
    maxScore: 100,
    breakdown,
    missing,
  };
}
