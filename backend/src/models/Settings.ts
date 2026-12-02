import mongoose, { Schema, type Document } from 'mongoose';

export interface ISettings extends Document {
  key: string;
  businessName: string;
  tagline: string;
  whatsappNumber: string;
  supportEmail: string;
  address: string;
  currency: string;
  defaultLowStockThreshold: number;
  businessLogoUrl: string;
  catalogueFooterNote: string;
  enablePublicEnquiry: boolean;
  enforcePublishHealthGate: boolean;
  minPublishHealthScore: number;
  requireImageToPublish: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const settingsSchema = new Schema<ISettings>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    businessName: { type: String, default: 'CatalogX Studio', trim: true, maxlength: 120 },
    tagline: { type: String, default: 'Curate. Manage. Showcase.', trim: true, maxlength: 160 },
    whatsappNumber: { type: String, default: '919876543210', trim: true, maxlength: 30 },
    supportEmail: { type: String, default: 'concierge@catalogx.studio', trim: true, maxlength: 120 },
    address: {
      type: String,
      default: 'Raghunandan Infotech, Gondal 360311, India',
      trim: true,
      maxlength: 300,
    },
    currency: { type: String, default: 'INR', uppercase: true, maxlength: 5 },
    defaultLowStockThreshold: { type: Number, default: 5, min: 0 },
    businessLogoUrl: { type: String, default: '', trim: true },
    catalogueFooterNote: {
      type: String,
      default: 'All specifications and prices are subject to availability. Curated via CatalogX.',
      trim: true,
      maxlength: 300,
    },
    enablePublicEnquiry: { type: Boolean, default: true },
    enforcePublishHealthGate: { type: Boolean, default: false },
    minPublishHealthScore: { type: Number, default: 60, min: 0, max: 100 },
    requireImageToPublish: { type: Boolean, default: false },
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

export const Settings = mongoose.model<ISettings>('Settings', settingsSchema);
