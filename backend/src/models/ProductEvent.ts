import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type ProductEventType = 'view' | 'enquiry_click' | 'share' | 'qr_scan';

export interface IProductEvent extends Document {
  productId: Types.ObjectId;
  eventType: ProductEventType;
  sessionHash: string;
  variantSku?: string;
  source?: string;
  createdAt: Date;
}

const productEventSchema = new Schema<IProductEvent>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      enum: ['view', 'enquiry_click', 'share', 'qr_scan'],
      required: true,
      index: true,
    },
    sessionHash: { type: String, required: true, index: true },
    variantSku: { type: String, trim: true },
    source: { type: String, trim: true, maxlength: 60 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

productEventSchema.index({ productId: 1, eventType: 1, sessionHash: 1, createdAt: -1 });
productEventSchema.index({ createdAt: -1 });

export const ProductEvent = mongoose.model<IProductEvent>(
  'ProductEvent',
  productEventSchema
);
