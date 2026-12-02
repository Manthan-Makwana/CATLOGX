import mongoose from 'mongoose';
import { Product, type IProduct } from '../models/Product.js';
import { ProductAlert } from '../models/ProductAlert.js';
import { UserNotification } from '../models/UserNotification.js';
import { AppError } from '../utils/errors.js';

export async function subscribeProductAlert(
  userId: string,
  input: {
    productId: string;
    variantSku?: string | null;
    alertType: 'back_in_stock' | 'price_drop';
    targetPrice?: number | null;
  }
) {
  const product = await Product.findOne({ _id: input.productId, status: 'published' })
    .select('name slug sellingPrice stockQuantity variants')
    .lean();

  if (!product) {
    throw new AppError('Published product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  const normalizedSku = input.variantSku ? input.variantSku.toUpperCase() : null;
  const matchedVariant = normalizedSku
    ? product.variants?.find((v) => v.sku === normalizedSku)
    : undefined;

  const effectivePrice = matchedVariant?.price ?? product.sellingPrice;

  const existing = await ProductAlert.findOne({
    userId: new mongoose.Types.ObjectId(userId),
    productId: product._id,
    alertType: input.alertType,
    variantSku: normalizedSku,
    status: 'active',
  });

  if (existing) {
    existing.baselinePrice = effectivePrice;
    existing.targetPrice = input.targetPrice ?? existing.targetPrice;
    await existing.save();
    return existing;
  }

  return ProductAlert.create({
    userId: new mongoose.Types.ObjectId(userId),
    productId: product._id,
    variantSku: normalizedSku,
    alertType: input.alertType,
    baselinePrice: effectivePrice,
    targetPrice: input.targetPrice ?? null,
    status: 'active',
  });
}

export async function listUserAlerts(userId: string) {
  const alerts = await ProductAlert.find({
    userId: new mongoose.Types.ObjectId(userId),
    status: { $in: ['active', 'triggered'] },
  })
    .sort({ createdAt: -1 })
    .limit(60)
    .populate('productId', 'name slug sku sellingPrice mrp currency stockQuantity images status')
    .lean();

  return alerts;
}

export async function deleteUserAlert(userId: string, alertId: string) {
  const deleted = await ProductAlert.findOneAndDelete({
    _id: alertId,
    userId: new mongoose.Types.ObjectId(userId),
  });
  if (!deleted) {
    throw new AppError('Alert subscription not found', 404, 'ALERT_NOT_FOUND');
  }
}

export async function listUserNotifications(userId: string) {
  const userObjId = new mongoose.Types.ObjectId(userId);
  const [items, unreadCount] = await Promise.all([
    UserNotification.find({ userId: userObjId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    UserNotification.countDocuments({ userId: userObjId, isRead: false }),
  ]);
  return { items, unreadCount };
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const updated = await UserNotification.findOneAndUpdate(
    { _id: notificationId, userId: new mongoose.Types.ObjectId(userId) },
    { $set: { isRead: true } },
    { new: true }
  ).lean();
  if (!updated) {
    throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
  }
  return updated;
}

export async function markAllNotificationsRead(userId: string) {
  await UserNotification.updateMany(
    { userId: new mongoose.Types.ObjectId(userId), isRead: false },
    { $set: { isRead: true } }
  );
}

/**
 * Evaluates active Back-in-Stock and Price-Drop alerts whenever product stock
 * or pricing changes, converting matching subscriptions into UserNotification items.
 */
export async function evaluateProductAlertsOnUpdate(
  product: Pick<
    IProduct,
    '_id' | 'name' | 'slug' | 'sku' | 'currency' | 'sellingPrice' | 'stockQuantity' | 'variants'
  >,
  prevState: {
    previousStock?: number;
    previousSellingPrice?: number;
    variantSku?: string | null;
    previousVariantStock?: number;
  }
): Promise<number> {
  let triggeredCount = 0;

  try {
    const productLink = `/products/${product.slug}`;

    // 1. Product-level or Variant-level Back-in-Stock trigger
    const productRestocked =
      typeof prevState.previousStock === 'number' &&
      prevState.previousStock <= 0 &&
      product.stockQuantity > 0;

    const variantRestocked =
      Boolean(prevState.variantSku) &&
      typeof prevState.previousVariantStock === 'number' &&
      prevState.previousVariantStock <= 0 &&
      (product.variants?.find((v) => v.sku === prevState.variantSku)?.stockQuantity ?? 0) > 0;

    if (productRestocked || variantRestocked) {
      const stockFilter: Record<string, unknown> = {
        productId: product._id,
        alertType: 'back_in_stock',
        status: 'active',
      };

      if (variantRestocked && !productRestocked && prevState.variantSku) {
        stockFilter.$or = [{ variantSku: prevState.variantSku }, { variantSku: null }];
      }

      const matchingStockAlerts = await ProductAlert.find(stockFilter);
      for (const alert of matchingStockAlerts) {
        const message = `${product.name} (${alert.variantSku || product.sku}) is back in stock (${product.stockQuantity} units available).`;
        alert.status = 'triggered';
        alert.triggeredAt = new Date();
        alert.triggerMessage = message;
        await alert.save();

        await UserNotification.create({
          userId: alert.userId,
          type: 'back_in_stock',
          title: 'Back in Stock Alert',
          message,
          linkUrl: productLink,
          productId: product._id,
        });
        triggeredCount += 1;
      }
    }

    // 2. Price Drop trigger
    if (
      typeof prevState.previousSellingPrice === 'number' &&
      product.sellingPrice < prevState.previousSellingPrice
    ) {
      const priceAlerts = await ProductAlert.find({
        productId: product._id,
        alertType: 'price_drop',
        status: 'active',
      });

      for (const alert of priceAlerts) {
        const baseline = alert.baselinePrice || prevState.previousSellingPrice;
        const meetsTarget =
          alert.targetPrice === null || alert.targetPrice === undefined
            ? product.sellingPrice < baseline
            : product.sellingPrice <= alert.targetPrice;

        if (!meetsTarget) continue;

        const message = `${product.name} dropped from ${product.currency} ${baseline.toLocaleString()} to ${product.currency} ${product.sellingPrice.toLocaleString()}.`;
        alert.status = 'triggered';
        alert.triggeredAt = new Date();
        alert.triggerMessage = message;
        await alert.save();

        await UserNotification.create({
          userId: alert.userId,
          type: 'price_drop',
          title: 'Price Drop Alert',
          message,
          linkUrl: productLink,
          productId: product._id,
        });
        triggeredCount += 1;
      }
    }
  } catch {
    // Non-fatal alert dispatch so stock/price edits never fail
  }

  return triggeredCount;
}

export async function getTopRestockDemand(limit = 6) {
  return ProductAlert.aggregate([
    { $match: { alertType: 'back_in_stock', status: 'active' } },
    {
      $group: {
        _id: '$productId',
        subscriberCount: { $sum: 1 },
      },
    },
    { $sort: { subscriberCount: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'products',
        localField: '_id',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: '$product' },
    {
      $project: {
        _id: '$product._id',
        name: '$product.name',
        sku: '$product.sku',
        stockQuantity: '$product.stockQuantity',
        subscriberCount: 1,
      },
    },
  ]);
}
