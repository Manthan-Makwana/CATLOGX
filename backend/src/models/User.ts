import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type UserRole =
  | 'admin'
  | 'catalog_manager'
  | 'inventory_manager'
  | 'viewer'
  | 'customer';

export interface IUser extends Document {
  name: string;
  username?: string;
  email: string;
  phone?: string;
  bio?: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: Date | null;
  wishlistProductIds: Types.ObjectId[];
  compareProductIds: Types.ObjectId[];
  recentlyViewedIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    username: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
      match: /^[a-z0-9._-]+$/,
      index: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: { type: String, trim: true, maxlength: 30, default: '' },
    bio: { type: String, trim: true, maxlength: 300, default: '' },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['admin', 'catalog_manager', 'inventory_manager', 'viewer', 'customer'],
      default: 'customer',
      required: true,
    },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
    wishlistProductIds: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    compareProductIds: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    recentlyViewedIds: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.model<IUser>('User', userSchema);
