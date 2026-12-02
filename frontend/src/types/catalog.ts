export type UserRole =
  | 'admin'
  | 'catalog_manager'
  | 'inventory_manager'
  | 'viewer'
  | 'customer';

export interface AuthUser {
  _id: string;
  id?: string;
  name: string;
  username?: string;
  email: string;
  phone?: string;
  bio?: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt?: string | null;
}

export interface CategoryItem {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId: string | null;
  isActive: boolean;
  displayOrder: number;
  productCount?: number;
}

export interface CollectionItem {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  coverImage?: string;
  type: 'featured' | 'seasonal' | 'editorial' | 'standard';
  isFeatured: boolean;
  isPublished: boolean;
  displayOrder: number;
  productOrder?: string[];
  productCount?: number;
}

export interface ProductSpecification {
  key: string;
  value: string;
  unit?: string;
}

export interface ProductImage {
  url: string;
  publicId?: string;
  alt?: string;
  isCover: boolean;
  order: number;
}

export interface ProductVariant {
  sku: string;
  name: string;
  attributes: Record<string, string>;
  price: number;
  stockQuantity: number;
  imageUrl?: string;
  isActive: boolean;
}

export type ProductStatus = 'draft' | 'published' | 'archived' | 'deleted';

export interface ProductItem {
  _id: string;
  name: string;
  slug: string;
  sku: string;
  barcode?: string;
  brand: string;
  categoryId: string | { _id: string; name: string; slug: string };
  subcategoryId?: string | { _id: string; name: string; slug: string } | null;
  category?: { _id: string; name: string; slug: string };
  subcategory?: { _id: string; name: string; slug: string } | null;
  collectionIds?: string[];
  collections?: Array<{ _id: string; name: string; slug: string }>;
  shortDescription: string;
  detailedDescription: string;
  costPrice?: number;
  mrp: number;
  sellingPrice: number;
  currency: string;
  taxRate: number;
  stockManagementMode: 'product' | 'variant';
  stockQuantity: number;
  lowStockThreshold?: number;
  stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock';
  discountAmount?: number;
  discountPercentage?: number;
  grossMargin?: number;
  specifications: ProductSpecification[];
  images: ProductImage[];
  variants: ProductVariant[];
  tags: string[];
  seoTitle?: string;
  seoDescription?: string;
  status: ProductStatus;
  isFeatured: boolean;
  publishedAt?: string | null;
  deletedAt?: string | null;
  viewCount: number;
  enquiryCount: number;
  averageRating?: number;
  reviewCount?: number;
  healthScore?: number;
  healthDetails?: {
    score: number;
    maxScore: number;
    breakdown: Array<{
      key: string;
      label: string;
      points: number;
      maxPoints: number;
      passed: boolean;
      hint?: string;
      actionSection: string;
    }>;
    missing: Array<{
      key: string;
      label: string;
      hint?: string;
      actionSection: string;
    }>;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ProductFacets {
  categories: Array<{ _id: string; name: string; slug: string; count: number }>;
  brands: Array<{ _id: string; count: number }>;
  priceRange: { minPrice: number; maxPrice: number; avgPrice: number };
}

export interface BusinessSettings {
  businessName: string;
  tagline: string;
  whatsappNumber: string;
  supportEmail: string;
  address: string;
  currency: string;
  defaultLowStockThreshold?: number;
  businessLogoUrl: string;
  catalogueFooterNote: string;
  enablePublicEnquiry: boolean;
  enforcePublishHealthGate?: boolean;
  minPublishHealthScore?: number;
  requireImageToPublish?: boolean;
}
