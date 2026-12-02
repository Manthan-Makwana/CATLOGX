import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { calculateProductHealthScore } from '../utils/healthScore.js';

export type ProductStatus = 'draft' | 'published' | 'archived' | 'deleted';
export type StockManagementMode = 'product' | 'variant';

export interface IProductSpecification {
  key: string;
  value: string;
  unit?: string;
}

export interface IProductImage {
  url: string;
  publicId?: string;
  alt?: string;
  isCover: boolean;
  order: number;
}

export interface IProductVariant {
  sku: string;
  name: string;
  attributes: {
    size?: string;
    color?: string;
    material?: string;
    [key: string]: string | undefined;
  };
  price: number;
  stockQuantity: number;
  imageUrl?: string;
  isActive: boolean;
}

export interface IProduct extends Document {
  name: string;
  slug: string;
  sku: string;
  barcode?: string;
  brand: string;
  categoryId: Types.ObjectId;
  subcategoryId: Types.ObjectId | null;
  collectionIds: Types.ObjectId[];
  shortDescription: string;
  detailedDescription: string;
  costPrice: number;
  mrp: number;
  sellingPrice: number;
  currency: string;
  taxRate: number;
  stockManagementMode: StockManagementMode;
  stockQuantity: number;
  lowStockThreshold: number;
  specifications: IProductSpecification[];
  images: IProductImage[];
  variants: IProductVariant[];
  tags: string[];
  seoTitle?: string;
  seoDescription?: string;
  status: ProductStatus;
  isFeatured: boolean;
  publishedAt: Date | null;
  deletedAt: Date | null;
  viewCount: number;
  enquiryCount: number;
  averageRating: number;
  reviewCount: number;
  healthScore: number;
  createdBy?: Types.ObjectId | null;
  updatedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const specificationSchema = new Schema<IProductSpecification>(
  {
    key: { type: String, required: true, trim: true, maxlength: 80 },
    value: { type: String, required: true, trim: true, maxlength: 240 },
    unit: { type: String, trim: true, maxlength: 40 },
  },
  { _id: false }
);

const productImageSchema = new Schema<IProductImage>(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, trim: true },
    alt: { type: String, trim: true, maxlength: 200 },
    isCover: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const productVariantSchema = new Schema<IProductVariant>(
  {
    sku: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    attributes: {
      type: Map,
      of: String,
      default: {},
    },
    price: { type: Number, required: true, min: 0 },
    stockQuantity: { type: Number, required: true, min: 0, default: 0 },
    imageUrl: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { _id: false }
);

const productSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 180 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    sku: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    barcode: { type: String, trim: true, maxlength: 64, default: '' },
    brand: { type: String, trim: true, maxlength: 100, default: 'CatalogX Studio', index: true },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    subcategoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
      index: true,
    },
    collectionIds: [{ type: Schema.Types.ObjectId, ref: 'Collection', index: true }],
    shortDescription: { type: String, trim: true, maxlength: 400, default: '' },
    detailedDescription: { type: String, trim: true, maxlength: 8000, default: '' },
    costPrice: { type: Number, required: true, min: 0, default: 0 },
    mrp: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR', uppercase: true, maxlength: 5 },
    taxRate: { type: Number, min: 0, max: 100, default: 0 },
    stockManagementMode: {
      type: String,
      enum: ['product', 'variant'],
      default: 'product',
    },
    stockQuantity: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'stockQuantity must be an integer',
      },
    },
    lowStockThreshold: {
      type: Number,
      required: true,
      min: 0,
      default: 5,
      validate: {
        validator: Number.isInteger,
        message: 'lowStockThreshold must be an integer',
      },
    },
    specifications: { type: [specificationSchema], default: [] },
    images: { type: [productImageSchema], default: [] },
    variants: { type: [productVariantSchema], default: [] },
    tags: { type: [String], default: [] },
    seoTitle: { type: String, trim: true, maxlength: 160, default: '' },
    seoDescription: { type: String, trim: true, maxlength: 320, default: '' },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived', 'deleted'],
      default: 'draft',
      index: true,
    },
    isFeatured: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
    viewCount: { type: Number, min: 0, default: 0 },
    enquiryCount: { type: Number, min: 0, default: 0 },
    averageRating: { type: Number, min: 0, max: 5, default: 0 },
    reviewCount: { type: Number, min: 0, default: 0 },
    healthScore: { type: Number, min: 0, max: 100, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

productSchema.index({ status: 1, publishedAt: -1, _id: 1 });
productSchema.index({ categoryId: 1, status: 1, sellingPrice: 1 });
productSchema.index({ createdAt: -1, _id: 1 });
productSchema.index({ name: 'text', brand: 'text', tags: 'text', sku: 'text' });

productSchema.pre('save', function syncDerivedFields(next) {
  if (this.stockManagementMode === 'variant' && this.variants.length > 0) {
    this.stockQuantity = this.variants
      .filter((v) => v.isActive)
      .reduce((sum, v) => sum + Math.max(0, Math.floor(v.stockQuantity)), 0);
  }

  if (this.images.length > 0 && !this.images.some((img) => img.isCover)) {
    this.images[0].isCover = true;
  }

  if (this.status === 'published' && !this.publishedAt) {
    this.publishedAt = new Date();
  }

  if (this.status === 'deleted' && !this.deletedAt) {
    this.deletedAt = new Date();
  } else if (this.status !== 'deleted') {
    this.deletedAt = null;
  }

  const health = calculateProductHealthScore({
    name: this.name,
    sku: this.sku,
    shortDescription: this.shortDescription,
    detailedDescription: this.detailedDescription,
    images: this.images,
    categoryId: this.categoryId,
    costPrice: this.costPrice,
    mrp: this.mrp,
    sellingPrice: this.sellingPrice,
    stockQuantity: this.stockQuantity,
    lowStockThreshold: this.lowStockThreshold,
    specifications: this.specifications,
    seoTitle: this.seoTitle,
    seoDescription: this.seoDescription,
  });
  this.healthScore = health.score;

  next();
});

export const Product = mongoose.model<IProduct>('Product', productSchema);
