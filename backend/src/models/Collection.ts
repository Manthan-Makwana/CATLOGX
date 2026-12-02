import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type CollectionType = 'featured' | 'seasonal' | 'editorial' | 'standard';

export interface ICollection extends Document {
  name: string;
  slug: string;
  description?: string;
  coverImage?: string;
  type: CollectionType;
  isFeatured: boolean;
  isPublished: boolean;
  displayOrder: number;
  productOrder: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const collectionSchema = new Schema<ICollection>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    coverImage: { type: String, trim: true, default: '' },
    type: {
      type: String,
      enum: ['featured', 'seasonal', 'editorial', 'standard'],
      default: 'standard',
    },
    isFeatured: { type: Boolean, default: false, index: true },
    isPublished: { type: Boolean, default: true, index: true },
    displayOrder: { type: Number, default: 0 },
    productOrder: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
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

export const Collection = mongoose.model<ICollection>('Collection', collectionSchema);
