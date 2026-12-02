import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IShortlistItem {
  productId: Types.ObjectId;
  variantSku?: string;
  quantity: number;
  note?: string;
}

export interface IShortlist extends Document {
  shareCode: string;
  userId: Types.ObjectId;
  ownerName: string;
  ownerUsername?: string;
  title: string;
  notes: string;
  items: IShortlistItem[];
  isPublic: boolean;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const shortlistItemSchema = new Schema<IShortlistItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variantSku: { type: String, trim: true, uppercase: true, maxlength: 64 },
    quantity: { type: Number, min: 1, max: 10000, default: 1 },
    note: { type: String, trim: true, maxlength: 240, default: '' },
  },
  { _id: false }
);

const shortlistSchema = new Schema<IShortlist>(
  {
    shareCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerName: { type: String, required: true, trim: true, maxlength: 100 },
    ownerUsername: { type: String, trim: true, maxlength: 40, default: '' },
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    items: { type: [shortlistItemSchema], default: [] },
    isPublic: { type: Boolean, default: true, index: true },
    viewCount: { type: Number, min: 0, default: 0 },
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

shortlistSchema.index({ userId: 1, createdAt: -1 });

export const Shortlist = mongoose.model<IShortlist>('Shortlist', shortlistSchema);
