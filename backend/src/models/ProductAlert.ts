import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type ProductAlertType = 'back_in_stock' | 'price_drop';
export type ProductAlertStatus = 'active' | 'triggered' | 'cancelled';

export interface IProductAlert extends Document {
  userId: Types.ObjectId;
  productId: Types.ObjectId;
  variantSku?: string | null;
  alertType: ProductAlertType;
  baselinePrice: number;
  targetPrice: number | null;
  status: ProductAlertStatus;
  triggeredAt?: Date | null;
  triggerMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const productAlertSchema = new Schema<IProductAlert>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantSku: { type: String, trim: true, uppercase: true, default: null },
    alertType: {
      type: String,
      enum: ['back_in_stock', 'price_drop'],
      required: true,
      index: true,
    },
    baselinePrice: { type: Number, min: 0, default: 0 },
    targetPrice: { type: Number, min: 0, default: null },
    status: {
      type: String,
      enum: ['active', 'triggered', 'cancelled'],
      default: 'active',
      index: true,
    },
    triggeredAt: { type: Date, default: null },
    triggerMessage: { type: String, trim: true, maxlength: 300, default: '' },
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

productAlertSchema.index({ productId: 1, alertType: 1, status: 1 });
productAlertSchema.index({ userId: 1, productId: 1, alertType: 1, variantSku: 1 });

export const ProductAlert = mongoose.model<IProductAlert>('ProductAlert', productAlertSchema);
