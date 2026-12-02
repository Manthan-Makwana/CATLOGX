import { apiRequest } from './apiClient';
import type { ProductItem, PaginationMeta } from '../types/catalog';

export type EnquiryStatus = 'new' | 'contacted' | 'quoted' | 'closed';

export interface CustomerEnquiryItem {
  productId: string;
  productName: string;
  sku: string;
  slug: string;
  variantSku?: string;
  variantName?: string;
  quantity: number;
  unitPrice: number;
}

export interface CustomerEnquiry {
  _id: string;
  enquiryNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  companyName: string;
  items: CustomerEnquiryItem[];
  message: string;
  source: 'product_detail' | 'compare_tray' | 'wishlist' | 'shortlist';
  status: EnquiryStatus;
  staffNotes: string;
  quotedTotal: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductAlertItem {
  _id: string;
  productId: ProductItem | string;
  variantSku?: string | null;
  alertType: 'back_in_stock' | 'price_drop';
  baselinePrice: number;
  targetPrice: number | null;
  status: 'active' | 'triggered' | 'cancelled';
  triggeredAt?: string | null;
  triggerMessage?: string;
  createdAt: string;
}

export interface UserNotificationItem {
  _id: string;
  type: 'back_in_stock' | 'price_drop' | 'enquiry_update' | 'support_update';
  title: string;
  message: string;
  linkUrl: string;
  isRead: boolean;
  createdAt: string;
}

export type SupportCategory =
  | 'quality_defect'
  | 'delivery_damage'
  | 'billing_pricing'
  | 'product_spec'
  | 'trade_partnership'
  | 'legal_privacy';

export type SupportPriority = 'low' | 'normal' | 'high' | 'urgent';
export type SupportStatus = 'open' | 'investigating' | 'resolved' | 'closed';

export interface SupportTicketItem {
  _id: string;
  ticketNumber: string;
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
  staffNotes?: string;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductReviewItem {
  _id: string;
  productId: string | { _id: string; name: string; slug: string; sku: string };
  userId: string;
  authorName: string;
  authorUsername?: string;
  rating: number;
  title: string;
  comment: string;
  status: 'published' | 'hidden';
  createdAt: string;
}

export interface ProductQuestionItem {
  _id: string;
  productId: string | { _id: string; name: string; slug: string; sku: string };
  userId: string;
  authorName: string;
  question: string;
  answer: string;
  answeredByName: string;
  answeredAt: string | null;
  status: 'published' | 'hidden';
  createdAt: string;
}

export interface ProductCommunityData {
  averageRating: number;
  reviewCount: number;
  ratingBreakdown: Record<number, number>;
  reviews: ProductReviewItem[];
  questions: ProductQuestionItem[];
}

export interface UserShortlist {
  _id: string;
  shareCode: string;
  title: string;
  notes: string;
  isPublic: boolean;
  viewCount: number;
  createdAt: string;
  items: Array<{
    productId: ProductItem | string;
    variantSku?: string;
    quantity: number;
    note?: string;
  }>;
}

export interface PublicShortlistDetail {
  _id: string;
  shareCode: string;
  title: string;
  notes: string;
  ownerName: string;
  ownerUsername?: string;
  viewCount: number;
  createdAt: string;
  estimatedTotal: number;
  items: Array<{
    product: ProductItem;
    variantSku?: string;
    variantName?: string;
    quantity: number;
    note: string;
    unitPrice: number;
    lineTotal: number;
  }>;
}

// ---------- ENQUIRIES / RFQ ----------

export function submitPublicEnquiry(payload: {
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  companyName?: string;
  message?: string;
  source?: 'product_detail' | 'compare_tray' | 'wishlist' | 'shortlist';
  items: Array<{ productId: string; variantSku?: string; quantity: number }>;
}) {
  return apiRequest<CustomerEnquiry>('/public/enquiries', {
    method: 'POST',
    body: payload,
  });
}

export function fetchMyEnquiries() {
  return apiRequest<CustomerEnquiry[]>('/auth/me/enquiries');
}

export function fetchAdminEnquiries(params: {
  status?: string;
  search?: string;
  page?: number;
}) {
  const sp = new URLSearchParams();
  if (params.status && params.status !== 'all') sp.set('status', params.status);
  if (params.search?.trim()) sp.set('search', params.search.trim());
  if (params.page) sp.set('page', String(params.page));
  const qs = sp.toString();
  return apiRequest<{
    items: CustomerEnquiry[];
    counts: Record<string, number>;
    pagination: PaginationMeta;
  }>(`/enquiries${qs ? `?${qs}` : ''}`);
}

export function updateAdminEnquiry(
  id: string,
  payload: { status?: EnquiryStatus; staffNotes?: string; quotedTotal?: number | null }
) {
  return apiRequest<CustomerEnquiry>(`/enquiries/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

// ---------- ALERTS & NOTIFICATIONS ----------

export function fetchMyAlerts() {
  return apiRequest<ProductAlertItem[]>('/auth/me/alerts');
}

export function createMyAlert(payload: {
  productId: string;
  variantSku?: string | null;
  alertType: 'back_in_stock' | 'price_drop';
  targetPrice?: number | null;
}) {
  return apiRequest<ProductAlertItem>('/auth/me/alerts', {
    method: 'POST',
    body: payload,
  });
}

export function deleteMyAlert(id: string) {
  return apiRequest(`/auth/me/alerts/${id}`, { method: 'DELETE' });
}

export function fetchMyNotifications() {
  return apiRequest<{ items: UserNotificationItem[]; unreadCount: number }>(
    '/auth/me/notifications'
  );
}

export function markMyNotificationRead(id: string) {
  return apiRequest<UserNotificationItem>(`/auth/me/notifications/${id}/read`, {
    method: 'PATCH',
  });
}

export function markAllMyNotificationsRead() {
  return apiRequest('/auth/me/notifications/read-all', { method: 'POST' });
}

// ---------- REVIEWS & Q&A ----------

export function fetchProductCommunity(slug: string) {
  return apiRequest<ProductCommunityData>(`/public/products/${encodeURIComponent(slug)}/community`);
}

export function submitProductReview(
  slug: string,
  payload: { rating: number; title?: string; comment: string }
) {
  return apiRequest<{
    review: ProductReviewItem;
    stats: { averageRating: number; reviewCount: number };
  }>(`/public/products/${encodeURIComponent(slug)}/reviews`, {
    method: 'POST',
    body: payload,
  });
}

export function submitProductQuestion(slug: string, question: string) {
  return apiRequest<ProductQuestionItem>(
    `/public/products/${encodeURIComponent(slug)}/questions`,
    {
      method: 'POST',
      body: { question },
    }
  );
}

export function fetchAdminCommunity() {
  return apiRequest<{
    reviews: ProductReviewItem[];
    questions: ProductQuestionItem[];
  }>('/community');
}

export function moderateAdminReview(id: string, status: 'published' | 'hidden') {
  return apiRequest<ProductReviewItem>(`/community/reviews/${id}`, {
    method: 'PATCH',
    body: { status },
  });
}

export function updateAdminQuestion(
  id: string,
  payload: { answer?: string; status?: 'published' | 'hidden' }
) {
  return apiRequest<ProductQuestionItem>(`/community/questions/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

// ---------- SHAREABLE SHORTLISTS ----------

export function fetchMyShortlists() {
  return apiRequest<UserShortlist[]>('/auth/me/shortlists');
}

export function createMyShortlist(payload: {
  title: string;
  notes?: string;
  isPublic?: boolean;
  items: Array<{ productId: string; variantSku?: string; quantity?: number; note?: string }>;
}) {
  return apiRequest<UserShortlist>('/auth/me/shortlists', {
    method: 'POST',
    body: payload,
  });
}

export function deleteMyShortlist(id: string) {
  return apiRequest(`/auth/me/shortlists/${id}`, { method: 'DELETE' });
}

export function fetchPublicShortlist(shareCode: string) {
  return apiRequest<PublicShortlistDetail>(
    `/public/shortlists/${encodeURIComponent(shareCode)}`
  );
}

// ---------- CUSTOMER SUPPORT, QUERIES & COMPLAINTS ----------

export function submitPublicSupportTicket(payload: {
  category: SupportCategory;
  priority: SupportPriority;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  productSku?: string;
  productName?: string;
  orderOrBatchRef?: string;
  evidenceUrl?: string;
  subject: string;
  description: string;
}) {
  return apiRequest<SupportTicketItem>('/public/support-tickets', {
    method: 'POST',
    body: payload,
  });
}

export function trackPublicSupportTicket(ticketNumber: string, email: string) {
  const sp = new URLSearchParams({
    ticketNumber: ticketNumber.trim().toUpperCase(),
    email: email.trim().toLowerCase(),
  });
  return apiRequest<SupportTicketItem>(`/public/support-tickets/track?${sp.toString()}`);
}

export function fetchMySupportTickets() {
  return apiRequest<SupportTicketItem[]>('/auth/me/support-tickets');
}

export function fetchAdminSupportTickets(params: {
  status?: string;
  category?: string;
  priority?: string;
  complaintsOnly?: boolean;
  search?: string;
  page?: number;
}) {
  const sp = new URLSearchParams();
  if (params.status && params.status !== 'all') sp.set('status', params.status);
  if (params.category && params.category !== 'all') sp.set('category', params.category);
  if (params.priority && params.priority !== 'all') sp.set('priority', params.priority);
  if (params.complaintsOnly) sp.set('complaintsOnly', 'true');
  if (params.search?.trim()) sp.set('search', params.search.trim());
  if (params.page) sp.set('page', String(params.page));
  const qs = sp.toString();
  return apiRequest<{
    items: SupportTicketItem[];
    counts: Record<string, number>;
    pagination: PaginationMeta;
  }>(`/support-tickets${qs ? `?${qs}` : ''}`);
}

export function updateAdminSupportTicket(
  id: string,
  payload: {
    status?: SupportStatus;
    priority?: SupportPriority;
    resolutionReply?: string;
    staffNotes?: string;
  }
) {
  return apiRequest<SupportTicketItem>(`/support-tickets/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}
