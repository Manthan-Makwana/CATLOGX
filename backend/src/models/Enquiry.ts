import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type EnquiryStatus = 'new' | 'contacted' | 'quoted' | 'closed';
export type EnquirySource = 'product_detail' | 'compare_tray' | 'wishlist' | 'shortlist';

export interface IEnquiryItem {
  productId: Types.ObjectId;
  productName: string;
  sku: string;
  slug: string;
  variantSku?: string;
  variantName?: string;
  quantity: number;
  unitPrice: number;
}

export interface IEnquiry extends Document {
  enquiryNumber: string;
  userId?: Types.ObjectId | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  companyName: string;
  items: IEnquiryItem[];
  message: string;
  source: EnquirySource;
  status: EnquiryStatus;
  staffNotes: string;
  quotedTotal: number | null;
  handledBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const enquiryItemSchema = new Schema<IEnquiryItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true, trim: true, maxlength: 200 },
    sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 64 },
    slug: { type: String, required: true, trim: true, maxlength: 200 },
    variantSku: { type: String, trim: true, uppercase: true, maxlength: 64 },
    variantName: { type: String, trim: true, maxlength: 120 },
    quantity: { type: Number, required: true, min: 1, max: 100000, default: 1 },
    unitPrice: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false }
);

const enquirySchema = new Schema<IEnquiry>(
  {
    enquiryNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    customerName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    customerEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    customerPhone: { type: String, trim: true, maxlength: 40, default: '' },
    companyName: { type: String, trim: true, maxlength: 140, default: '' },
    items: { type: [enquiryItemSchema], required: true, default: [] },
    message: { type: String, trim: true, maxlength: 2000, default: '' },
    source: {
      type: String,
      enum: ['product_detail', 'compare_tray', 'wishlist', 'shortlist'],
      default: 'product_detail',
    },
    status: {
      type: String,
      enum: ['new', 'contacted', 'quoted', 'closed'],
      default: 'new',
      index: true,
    },
    staffNotes: { type: String, trim: true, maxlength: 2000, default: '' },
    quotedTotal: { type: Number, min: 0, default: null },
    handledBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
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

enquirySchema.index({ status: 1, createdAt: -1 });
enquirySchema.index({ userId: 1, createdAt: -1 });

export const Enquiry = mongoose.model<IEnquiry>('Enquiry', enquirySchema);
