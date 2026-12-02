import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type NotificationType =
  | 'back_in_stock'
  | 'price_drop'
  | 'enquiry_update'
  | 'support_update';

export interface IUserNotification extends Document {
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl: string;
  productId?: Types.ObjectId | null;
  isRead: boolean;
  createdAt: Date;
}

const userNotificationSchema = new Schema<IUserNotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['back_in_stock', 'price_drop', 'enquiry_update', 'support_update'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 400 },
    linkUrl: { type: String, trim: true, maxlength: 300, default: '/account' },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    isRead: { type: Boolean, default: false, index: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

userNotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const UserNotification = mongoose.model<IUserNotification>(
  'UserNotification',
  userNotificationSchema
);
