import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IProductQuestion extends Document {
  productId: Types.ObjectId;
  userId: Types.ObjectId;
  authorName: string;
  question: string;
  answer: string;
  answeredByName: string;
  answeredAt: Date | null;
  status: 'published' | 'hidden';
  createdAt: Date;
  updatedAt: Date;
}

const productQuestionSchema = new Schema<IProductQuestion>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    authorName: { type: String, required: true, trim: true, maxlength: 100 },
    question: { type: String, required: true, trim: true, minlength: 5, maxlength: 600 },
    answer: { type: String, trim: true, maxlength: 1500, default: '' },
    answeredByName: { type: String, trim: true, maxlength: 100, default: '' },
    answeredAt: { type: Date, default: null },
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

productQuestionSchema.index({ productId: 1, status: 1, createdAt: -1 });

export const ProductQuestion = mongoose.model<IProductQuestion>(
  'ProductQuestion',
  productQuestionSchema
);
