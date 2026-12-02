import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IProductReview extends Document {
  productId: Types.ObjectId;
  userId: Types.ObjectId;
  authorName: string;
  authorUsername?: string;
  rating: number;
  title: string;
  comment: string;
  status: 'published' | 'hidden';
  createdAt: Date;
  updatedAt: Date;
}

const productReviewSchema = new Schema<IProductReview>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    authorName: { type: String, required: true, trim: true, maxlength: 100 },
    authorUsername: { type: String, trim: true, maxlength: 40, default: '' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, trim: true, maxlength: 140, default: '' },
    comment: { type: String, required: true, trim: true, minlength: 4, maxlength: 1500 },
    status: {
      type: String,
      enum: ['published', 'hidden'],
      default: 'published',
      index: true,
    },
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

productReviewSchema.index({ productId: 1, userId: 1 }, { unique: true });
productReviewSchema.index({ productId: 1, status: 1, createdAt: -1 });

export const ProductReview = mongoose.model<IProductReview>(
  'ProductReview',
  productReviewSchema
);
