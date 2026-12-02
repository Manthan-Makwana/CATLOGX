import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type InventoryMovementType = 'increase' | 'decrease' | 'set' | 'initial';
export type InventoryAdjustmentReason =
  | 'restock'
  | 'sale'
  | 'damaged'
  | 'returned'
  | 'audit_correction'
  | 'initial_setup'
  | 'bulk_update';

export interface IInventoryMovement extends Document {
  productId: Types.ObjectId;
  variantSku?: string | null;
  type: InventoryMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: InventoryAdjustmentReason;
  notes?: string;
  actorId?: Types.ObjectId | null;
  createdAt: Date;
}

const inventoryMovementSchema = new Schema<IInventoryMovement>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    variantSku: { type: String, trim: true, uppercase: true, default: null },
    type: {
      type: String,
      enum: ['increase', 'decrease', 'set', 'initial'],
      required: true,
    },
    quantityDelta: { type: Number, required: true },
    previousStock: { type: Number, required: true, min: 0 },
    newStock: { type: Number, required: true, min: 0 },
    reason: {
      type: String,
      enum: [
        'restock',
        'sale',
        'damaged',
        'returned',
        'audit_correction',
        'initial_setup',
        'bulk_update',
      ],
      required: true,
    },
    notes: { type: String, trim: true, maxlength: 400, default: '' },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

inventoryMovementSchema.index({ createdAt: -1 });

export const InventoryMovement = mongoose.model<IInventoryMovement>(
  'InventoryMovement',
  inventoryMovementSchema
);
