import mongoose, { Schema, type Document } from 'mongoose';

export interface ISearchLog extends Document {
  term: string;
  normalizedTerm: string;
  categorySlug?: string;
  resultsCount: number;
  sessionHash: string;
  createdAt: Date;
}

const searchLogSchema = new Schema<ISearchLog>(
  {
    term: { type: String, required: true, trim: true, maxlength: 120 },
    normalizedTerm: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    categorySlug: { type: String, trim: true, lowercase: true, default: '' },
    resultsCount: { type: Number, required: true, min: 0 },
    sessionHash: { type: String, required: true, index: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

searchLogSchema.index({ normalizedTerm: 1, sessionHash: 1, createdAt: -1 });
searchLogSchema.index({ createdAt: -1 });

export const SearchLog = mongoose.model<ISearchLog>('SearchLog', searchLogSchema);
