import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type SupportCategory =
  | 'quality_defect'
  | 'delivery_damage'
  | 'billing_pricing'
  | 'product_spec'
  | 'trade_partnership'
  | 'legal_privacy';

export type SupportPriority = 'low' | 'normal' | 'high' | 'urgent';
export type SupportStatus = 'open' | 'investigating' | 'resolved' | 'closed';

export const COMPLAINT_CATEGORIES: SupportCategory[] = [
  'quality_defect',
  'delivery_damage',
  'legal_privacy',
];

export interface ISupportTicket extends Document {
  ticketNumber: string;
  userId?: Types.ObjectId | null;
  category: SupportCategory;
  isComplaint: boolean;
  priority: SupportPriority;
  status: SupportStatus;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  productSku: string;
  productName: string;
  orderOrBatchRef: string;
  evidenceUrl: string;
  subject: string;
  description: string;
  resolutionReply: string;
  staffNotes: string;
  resolvedAt?: Date | null;
  handledBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    category: {
      type: String,
      enum: [
        'quality_defect',
        'delivery_damage',
        'billing_pricing',
        'product_spec',
        'trade_partnership',
        'legal_privacy',
      ],
      required: true,
      index: true,
    },
    isComplaint: { type: Boolean, default: false, index: true },
    priority: {
      type: String,
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
      index: true,
    },
    status: {
      type: String,
      enum: ['open', 'investigating', 'resolved', 'closed'],
      default: 'open',
      index: true,
    },
    customerName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    customerEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    customerPhone: { type: String, trim: true, maxlength: 40, default: '' },
    productSku: { type: String, trim: true, uppercase: true, maxlength: 64, default: '' },
    productName: { type: String, trim: true, maxlength: 200, default: '' },
    orderOrBatchRef: { type: String, trim: true, maxlength: 100, default: '' },
    evidenceUrl: { type: String, trim: true, maxlength: 500, default: '' },
    subject: { type: String, required: true, trim: true, minlength: 4, maxlength: 180 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 3000 },
    resolutionReply: { type: String, trim: true, maxlength: 2500, default: '' },
    staffNotes: { type: String, trim: true, maxlength: 2000, default: '' },
    resolvedAt: { type: Date, default: null },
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

supportTicketSchema.index({ status: 1, priority: -1, createdAt: -1 });
supportTicketSchema.index({ userId: 1, createdAt: -1 });

export const SupportTicket = mongoose.model<ISupportTicket>(
  'SupportTicket',
  supportTicketSchema
);
