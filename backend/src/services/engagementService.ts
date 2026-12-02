import crypto from 'crypto';
import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { Enquiry, type EnquirySource, type EnquiryStatus } from '../models/Enquiry.js';
import { ProductReview } from '../models/ProductReview.js';
import { ProductQuestion } from '../models/ProductQuestion.js';
import { Shortlist } from '../models/Shortlist.js';
import { ProductEvent } from '../models/ProductEvent.js';
import { UserNotification } from '../models/UserNotification.js';
import {
  SupportTicket,
  COMPLAINT_CATEGORIES,
  type SupportCategory,
  type SupportPriority,
  type SupportStatus,
} from '../models/SupportTicket.js';
import { recordAuditLog } from './auditService.js';
import type { AuthUser } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';

function generateReferenceCode(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

// ---------- ENQUIRIES / RFQ ----------

export async function createCustomerEnquiry(
  input: {
    customerName: string;
    customerEmail: string;
    customerPhone?: string;
    companyName?: string;
    message?: string;
    source?: EnquirySource;
    items: Array<{ productId: string; variantSku?: string; quantity: number }>;
  },
  actor?: AuthUser
) {
  const productIds = input.items.map((i) => new mongoose.Types.ObjectId(i.productId));
  const products = await Product.find({
    _id: { $in: productIds },
    status: 'published',
  })
    .select('name sku slug sellingPrice variants')
    .lean();

  const productMap = new Map(products.map((p) => [p._id.toString(), p]));
  const hydratedItems = [];

  for (const reqItem of input.items) {
    const product = productMap.get(reqItem.productId);
    if (!product) continue;

    const variant = reqItem.variantSku
      ? product.variants?.find((v) => v.sku === reqItem.variantSku?.toUpperCase())
      : undefined;

    hydratedItems.push({
      productId: product._id,
      productName: product.name,
      sku: product.sku,
      slug: product.slug,
      variantSku: variant?.sku ?? reqItem.variantSku,
      variantName: variant?.name,
      quantity: Math.max(1, Math.floor(reqItem.quantity)),
      unitPrice: variant?.price ?? product.sellingPrice,
    });
  }

  if (hydratedItems.length === 0) {
    throw new AppError('No valid published products found for enquiry', 400, 'INVALID_ENQUIRY_ITEMS');
  }

  const enquiryNumber = generateReferenceCode('RFQ');
  const enquiry = await Enquiry.create({
    enquiryNumber,
    userId: actor ? new mongoose.Types.ObjectId(actor.id) : null,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone ?? '',
    companyName: input.companyName ?? '',
    items: hydratedItems,
    message: input.message ?? '',
    source: input.source ?? 'product_detail',
  });

  // Track enquiry count on each product
  const uniqueIds = Array.from(new Set(hydratedItems.map((i) => i.productId)));
  await Product.updateMany({ _id: { $in: uniqueIds } }, { $inc: { enquiryCount: 1 } });
  await Promise.all(
    uniqueIds.map((pid) =>
      ProductEvent.create({
        productId: pid,
        eventType: 'enquiry_click',
        sessionHash: actor ? `user:${actor.id}` : 'guest_rfq',
        source: input.source ?? 'rfq_form',
      }).catch(() => {})
    )
  );

  return enquiry;
}

export async function listUserEnquiries(userId: string) {
  return Enquiry.find({ userId: new mongoose.Types.ObjectId(userId) })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
}

export async function listAdminEnquiries(query: {
  status?: EnquiryStatus | 'all';
  search?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit ?? 20) || 20));
  const filter: Record<string, unknown> = {};

  if (query.status && query.status !== 'all') {
    filter.status = query.status;
  }

  if (query.search?.trim()) {
    const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { enquiryNumber: regex },
      { customerName: regex },
      { customerEmail: regex },
      { companyName: regex },
      { 'items.productName': regex },
      { 'items.sku': regex },
    ];
  }

  const [items, total, statusCounts] = await Promise.all([
    Enquiry.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Enquiry.countDocuments(filter),
    Enquiry.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const countsMap: Record<string, number> = {
    new: 0,
    contacted: 0,
    quoted: 0,
    closed: 0,
  };
  for (const row of statusCounts) {
    if (row._id) countsMap[row._id] = row.count;
  }

  return {
    items,
    counts: countsMap,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
}

export async function updateEnquiryAdmin(
  enquiryId: string,
  payload: { status?: EnquiryStatus; staffNotes?: string; quotedTotal?: number | null },
  actor: AuthUser
) {
  if (!mongoose.Types.ObjectId.isValid(enquiryId)) {
    throw new AppError('Invalid enquiry id', 400, 'INVALID_OBJECT_ID');
  }

  const enquiry = await Enquiry.findById(enquiryId);
  if (!enquiry) {
    throw new AppError('Enquiry not found', 404, 'ENQUIRY_NOT_FOUND');
  }

  const prevStatus = enquiry.status;
  if (payload.status) enquiry.status = payload.status;
  if (payload.staffNotes !== undefined) enquiry.staffNotes = payload.staffNotes;
  if (payload.quotedTotal !== undefined) enquiry.quotedTotal = payload.quotedTotal;
  enquiry.handledBy = new mongoose.Types.ObjectId(actor.id);
  await enquiry.save();

  if (enquiry.userId && (payload.status !== prevStatus || payload.quotedTotal !== undefined)) {
    await UserNotification.create({
      userId: enquiry.userId,
      type: 'enquiry_update',
      title: `Quote Request ${enquiry.enquiryNumber} Updated`,
      message: `Status changed to ${enquiry.status.toUpperCase()}${
        enquiry.quotedTotal !== null ? ` · Quoted Total: ${enquiry.quotedTotal}` : ''
      }.`,
      linkUrl: '/account',
    }).catch(() => {});
  }

  await recordAuditLog({
    actor,
    action: 'ENQUIRY_UPDATE',
    entityType: 'Enquiry',
    entityId: enquiry._id.toString(),
    summary: `Updated RFQ ${enquiry.enquiryNumber} (${prevStatus} -> ${enquiry.status})`,
    before: { status: prevStatus },
    after: { status: enquiry.status, quotedTotal: enquiry.quotedTotal },
  });

  return enquiry;
}

// ---------- REVIEWS & Q&A ----------

export async function recalculateProductRating(productId: mongoose.Types.ObjectId) {
  const [agg] = await ProductReview.aggregate([
    { $match: { productId, status: 'published' } },
    {
      $group: {
        _id: '$productId',
        averageRating: { $avg: '$rating' },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  const averageRating = agg ? Math.round(agg.averageRating * 10) / 10 : 0;
  const reviewCount = agg ? agg.reviewCount : 0;

  await Product.updateOne(
    { _id: productId },
    { $set: { averageRating, reviewCount } }
  );

  return { averageRating, reviewCount };
}

export async function getPublicProductCommunity(slug: string) {
  const product = await Product.findOne({ slug: slug.toLowerCase(), status: 'published' })
    .select('_id averageRating reviewCount')
    .lean();

  if (!product) {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  const [reviews, questions, breakdownRows] = await Promise.all([
    ProductReview.find({ productId: product._id, status: 'published' })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
    ProductQuestion.find({ productId: product._id, status: 'published' })
      .sort({ answeredAt: -1, createdAt: -1 })
      .limit(30)
      .lean(),
    ProductReview.aggregate([
      { $match: { productId: product._id, status: 'published' } },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]),
  ]);

  const ratingBreakdown: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const row of breakdownRows) {
    if (row._id >= 1 && row._id <= 5) {
      ratingBreakdown[row._id] = row.count;
    }
  }

  return {
    averageRating: product.averageRating ?? 0,
    reviewCount: product.reviewCount ?? 0,
    ratingBreakdown,
    reviews,
    questions,
  };
}

export async function upsertProductReview(
  slug: string,
  user: AuthUser,
  input: { rating: number; title?: string; comment: string }
) {
  const product = await Product.findOne({ slug: slug.toLowerCase(), status: 'published' })
    .select('_id')
    .lean();
  if (!product) {
    throw new AppError('Published product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  const review = await ProductReview.findOneAndUpdate(
    {
      productId: product._id,
      userId: new mongoose.Types.ObjectId(user.id),
    },
    {
      $set: {
        authorName: user.name,
        authorUsername: user.username ?? '',
        rating: input.rating,
        title: input.title ?? '',
        comment: input.comment,
        status: 'published',
      },
    },
    { new: true, upsert: true, runValidators: true }
  );

  const stats = await recalculateProductRating(product._id);
  return { review, stats };
}

export async function createProductQuestion(
  slug: string,
  user: AuthUser,
  question: string
) {
  const product = await Product.findOne({ slug: slug.toLowerCase(), status: 'published' })
    .select('_id')
    .lean();
  if (!product) {
    throw new AppError('Published product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  return ProductQuestion.create({
    productId: product._id,
    userId: new mongoose.Types.ObjectId(user.id),
    authorName: user.name,
    question,
    status: 'published',
  });
}

export async function listAdminCommunity() {
  const [reviews, questions] = await Promise.all([
    ProductReview.find()
      .sort({ createdAt: -1 })
      .limit(60)
      .populate('productId', 'name slug sku')
      .lean(),
    ProductQuestion.find()
      .sort({ answeredAt: 1, createdAt: -1 })
      .limit(60)
      .populate('productId', 'name slug sku')
      .lean(),
  ]);

  return { reviews, questions };
}

export async function moderateReviewAdmin(
  reviewId: string,
  status: 'published' | 'hidden',
  actor: AuthUser
) {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw new AppError('Invalid review id', 400, 'INVALID_OBJECT_ID');
  }
  const review = await ProductReview.findByIdAndUpdate(
    reviewId,
    { $set: { status } },
    { new: true }
  );
  if (!review) {
    throw new AppError('Review not found', 404, 'REVIEW_NOT_FOUND');
  }

  await recalculateProductRating(review.productId);
  await recordAuditLog({
    actor,
    action: 'REVIEW_MODERATE',
    entityType: 'ProductReview',
    entityId: reviewId,
    summary: `Set review status to ${status}`,
  });

  return review;
}

export async function answerOrModerateQuestionAdmin(
  questionId: string,
  payload: { answer?: string; status?: 'published' | 'hidden' },
  actor: AuthUser
) {
  if (!mongoose.Types.ObjectId.isValid(questionId)) {
    throw new AppError('Invalid question id', 400, 'INVALID_OBJECT_ID');
  }

  const question = await ProductQuestion.findById(questionId);
  if (!question) {
    throw new AppError('Question not found', 404, 'QUESTION_NOT_FOUND');
  }

  if (payload.answer !== undefined) {
    question.answer = payload.answer;
    question.answeredByName = payload.answer.trim() ? actor.name : '';
    question.answeredAt = payload.answer.trim() ? new Date() : null;
  }
  if (payload.status) {
    question.status = payload.status;
  }
  await question.save();

  await recordAuditLog({
    actor,
    action: 'QUESTION_ANSWER',
    entityType: 'ProductQuestion',
    entityId: questionId,
    summary: `Updated Q&A entry (${payload.answer ? 'answered' : `status=${question.status}`})`,
  });

  return question;
}

// ---------- SHAREABLE SHORTLISTS ----------

export async function createUserShortlist(
  user: AuthUser,
  input: {
    title: string;
    notes?: string;
    isPublic?: boolean;
    items: Array<{ productId: string; variantSku?: string; quantity?: number; note?: string }>;
  }
) {
  const validProducts = await Product.find({
    _id: { $in: input.items.map((i) => new mongoose.Types.ObjectId(i.productId)) },
    status: 'published',
  })
    .select('_id')
    .lean();

  const validIdSet = new Set(validProducts.map((p) => p._id.toString()));
  const cleanItems = input.items
    .filter((i) => validIdSet.has(i.productId))
    .map((i) => ({
      productId: new mongoose.Types.ObjectId(i.productId),
      variantSku: i.variantSku ? i.variantSku.toUpperCase() : undefined,
      quantity: Math.max(1, Math.floor(i.quantity ?? 1)),
      note: i.note ?? '',
    }));

  if (cleanItems.length === 0) {
    throw new AppError('No published products in shortlist', 400, 'EMPTY_SHORTLIST');
  }

  let shareCode = generateReferenceCode('CX');
  while (await Shortlist.exists({ shareCode })) {
    shareCode = generateReferenceCode('CX');
  }

  return Shortlist.create({
    shareCode,
    userId: new mongoose.Types.ObjectId(user.id),
    ownerName: user.name,
    ownerUsername: user.username ?? '',
    title: input.title,
    notes: input.notes ?? '',
    items: cleanItems,
    isPublic: input.isPublic ?? true,
  });
}

export async function listUserShortlists(userId: string) {
  return Shortlist.find({ userId: new mongoose.Types.ObjectId(userId) })
    .sort({ createdAt: -1 })
    .limit(40)
    .populate({
      path: 'items.productId',
      select: 'name slug sku sellingPrice mrp currency images stockQuantity status',
    })
    .lean();
}

export async function deleteUserShortlist(userId: string, shortlistId: string) {
  const removed = await Shortlist.findOneAndDelete({
    _id: shortlistId,
    userId: new mongoose.Types.ObjectId(userId),
  });
  if (!removed) {
    throw new AppError('Shortlist not found', 404, 'SHORTLIST_NOT_FOUND');
  }
}

export async function getPublicShortlistByCode(shareCode: string) {
  const shortlist = await Shortlist.findOneAndUpdate(
    { shareCode: shareCode.toUpperCase(), isPublic: true },
    { $inc: { viewCount: 1 } },
    { new: true }
  ).lean();

  if (!shortlist) {
    throw new AppError('Shared shortlist not found or private', 404, 'SHORTLIST_NOT_FOUND');
  }

  const productIds = shortlist.items.map((i) => i.productId);
  const products = await Product.find({
    _id: { $in: productIds },
    status: 'published',
  })
    .select(
      '-costPrice -barcode -lowStockThreshold -createdBy -updatedBy -__v'
    )
    .populate('categoryId', 'name slug')
    .lean();

  const productMap = new Map(products.map((p) => [p._id.toString(), p]));
  const hydratedItems = shortlist.items
    .map((item) => {
      const product = productMap.get(item.productId.toString());
      if (!product) return null;
      const variant = item.variantSku
        ? product.variants?.find((v) => v.sku === item.variantSku)
        : undefined;
      const unitPrice = variant?.price ?? product.sellingPrice;
      return {
        product,
        variantSku: variant?.sku ?? item.variantSku,
        variantName: variant?.name,
        quantity: item.quantity,
        note: item.note ?? '',
        unitPrice,
        lineTotal: unitPrice * item.quantity,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  const estimatedTotal = hydratedItems.reduce((sum, i) => sum + i.lineTotal, 0);

  return {
    _id: shortlist._id,
    shareCode: shortlist.shareCode,
    title: shortlist.title,
    notes: shortlist.notes,
    ownerName: shortlist.ownerName,
    ownerUsername: shortlist.ownerUsername,
    viewCount: shortlist.viewCount,
    createdAt: shortlist.createdAt,
    estimatedTotal,
    items: hydratedItems,
  };
}

// ---------- CUSTOMER SUPPORT, QUERIES & COMPLAINTS ----------

export async function createSupportTicket(
  input: {
    category: SupportCategory;
    priority?: SupportPriority;
    customerName: string;
    customerEmail: string;
    customerPhone?: string;
    productSku?: string;
    productName?: string;
    orderOrBatchRef?: string;
    evidenceUrl?: string;
    subject: string;
    description: string;
  },
  actor?: AuthUser
) {
  let ticketNumber = generateReferenceCode('TKT');
  while (await SupportTicket.exists({ ticketNumber })) {
    ticketNumber = generateReferenceCode('TKT');
  }

  let resolvedProductName = input.productName?.trim() ?? '';
  const cleanSku = input.productSku?.trim().toUpperCase() ?? '';
  if (cleanSku && !resolvedProductName) {
    const matched = await Product.findOne({ sku: cleanSku, status: 'published' })
      .select('name')
      .lean();
    if (matched) resolvedProductName = matched.name;
  }

  const isComplaint = COMPLAINT_CATEGORIES.includes(input.category);

  const ticket = await SupportTicket.create({
    ticketNumber,
    userId: actor ? new mongoose.Types.ObjectId(actor.id) : null,
    category: input.category,
    isComplaint,
    priority: input.priority ?? 'normal',
    customerName: input.customerName,
    customerEmail: input.customerEmail.toLowerCase(),
    customerPhone: input.customerPhone ?? '',
    productSku: cleanSku,
    productName: resolvedProductName,
    orderOrBatchRef: input.orderOrBatchRef ?? '',
    evidenceUrl: input.evidenceUrl ?? '',
    subject: input.subject,
    description: input.description,
  });

  const safeTicket = ticket.toJSON() as Record<string, unknown>;
  delete safeTicket.staffNotes;
  delete safeTicket.handledBy;
  return safeTicket;
}

export async function lookupPublicSupportTicket(ticketNumber: string, email: string) {
  const ticket = await SupportTicket.findOne({
    ticketNumber: ticketNumber.trim().toUpperCase(),
    customerEmail: email.trim().toLowerCase(),
  })
    .select('-staffNotes -handledBy -__v')
    .lean();

  if (!ticket) {
    throw new AppError(
      'No matching support ticket found for that Ticket ID and Email',
      404,
      'TICKET_NOT_FOUND'
    );
  }

  return ticket;
}

export async function listUserSupportTickets(userId: string) {
  return SupportTicket.find({ userId: new mongoose.Types.ObjectId(userId) })
    .select('-staffNotes -handledBy -__v')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
}

export async function listAdminSupportTickets(query: {
  status?: SupportStatus | 'all';
  category?: SupportCategory | 'all';
  priority?: SupportPriority | 'all';
  complaintsOnly?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit ?? 20) || 20));
  const filter: Record<string, unknown> = {};

  if (query.status && query.status !== 'all') {
    filter.status = query.status;
  }
  if (query.category && query.category !== 'all') {
    filter.category = query.category;
  }
  if (query.priority && query.priority !== 'all') {
    filter.priority = query.priority;
  }
  if (query.complaintsOnly) {
    filter.isComplaint = true;
  }
  if (query.search?.trim()) {
    const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { ticketNumber: regex },
      { customerName: regex },
      { customerEmail: regex },
      { subject: regex },
      { productSku: regex },
      { orderOrBatchRef: regex },
    ];
  }

  const [items, total, statusCounts, complaintsCount, urgentOpenCount] = await Promise.all([
    SupportTicket.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    SupportTicket.countDocuments(filter),
    SupportTicket.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    SupportTicket.countDocuments({ isComplaint: true, status: { $in: ['open', 'investigating'] } }),
    SupportTicket.countDocuments({ priority: 'urgent', status: { $in: ['open', 'investigating'] } }),
  ]);

  const countsMap: Record<string, number> = {
    open: 0,
    investigating: 0,
    resolved: 0,
    closed: 0,
    complaintsOpen: complaintsCount,
    urgentOpen: urgentOpenCount,
  };
  for (const row of statusCounts) {
    if (row._id) countsMap[row._id] = row.count;
  }

  return {
    items,
    counts: countsMap,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
}

export async function updateSupportTicketAdmin(
  ticketId: string,
  payload: {
    status?: SupportStatus;
    priority?: SupportPriority;
    resolutionReply?: string;
    staffNotes?: string;
  },
  actor: AuthUser
) {
  if (!mongoose.Types.ObjectId.isValid(ticketId)) {
    throw new AppError('Invalid support ticket id', 400, 'INVALID_OBJECT_ID');
  }

  const ticket = await SupportTicket.findById(ticketId);
  if (!ticket) {
    throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');
  }

  const prevStatus = ticket.status;
  const prevReply = ticket.resolutionReply;

  if (payload.status) {
    ticket.status = payload.status;
    if (payload.status === 'resolved' || payload.status === 'closed') {
      ticket.resolvedAt = ticket.resolvedAt ?? new Date();
    } else {
      ticket.resolvedAt = null;
    }
  }
  if (payload.priority) ticket.priority = payload.priority;
  if (payload.resolutionReply !== undefined) ticket.resolutionReply = payload.resolutionReply;
  if (payload.staffNotes !== undefined) ticket.staffNotes = payload.staffNotes;
  ticket.handledBy = new mongoose.Types.ObjectId(actor.id);
  await ticket.save();

  if (
    ticket.userId &&
    (ticket.status !== prevStatus ||
      (payload.resolutionReply !== undefined && payload.resolutionReply !== prevReply))
  ) {
    await UserNotification.create({
      userId: ticket.userId,
      type: 'support_update',
      title: `Ticket ${ticket.ticketNumber} (${ticket.status.toUpperCase()})`,
      message: ticket.resolutionReply
        ? ticket.resolutionReply.slice(0, 220)
        : `Your support request "${ticket.subject}" was updated to ${ticket.status.toUpperCase()}.`,
      linkUrl: '/account',
    }).catch(() => {});
  }

  await recordAuditLog({
    actor,
    action: 'SUPPORT_TICKET_UPDATE',
    entityType: 'SupportTicket',
    entityId: ticket._id.toString(),
    summary: `Updated ${ticket.isComplaint ? 'complaint' : 'ticket'} ${ticket.ticketNumber} (${prevStatus} -> ${ticket.status})`,
    before: { status: prevStatus },
    after: { status: ticket.status, priority: ticket.priority },
  });

  return ticket;
}
