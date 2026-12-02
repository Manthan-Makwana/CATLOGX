import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IMediaAsset extends Document {
  url: string;
  thumbnailUrl: string;
  publicId?: string;
  provider: 'cloudinary' | 'external_url';
  filename: string;
  mimeType: string;
  bytes: number;
  width?: number;
  height?: number;
  alt?: string;
  uploadedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const mediaAssetSchema = new Schema<IMediaAsset>(
  {
    url: { type: String, required: true, trim: true },
    thumbnailUrl: { type: String, required: true, trim: true },
    publicId: { type: String, trim: true, index: true },
    provider: {
      type: String,
      enum: ['cloudinary', 'external_url'],
      required: true,
    },
    filename: { type: String, required: true, trim: true, maxlength: 200 },
    mimeType: { type: String, required: true, trim: true },
    bytes: { type: Number, min: 0, default: 0 },
    width: { type: Number, min: 0 },
    height: { type: Number, min: 0 },
    alt: { type: String, trim: true, maxlength: 200, default: '' },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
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

mediaAssetSchema.index({ createdAt: -1 });

export const MediaAsset = mongoose.model<IMediaAsset>('MediaAsset', mediaAssetSchema);
