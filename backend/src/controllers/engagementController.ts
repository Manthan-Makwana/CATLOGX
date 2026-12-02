import type { Request, Response } from 'express';
import {
  subscribeProductAlert,
  listUserAlerts,
  deleteUserAlert,
  listUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../services/alertService.js';
import {
  createCustomerEnquiry,
  listUserEnquiries,
  listAdminEnquiries,
  updateEnquiryAdmin,
  getPublicProductCommunity,
  upsertProductReview,
  createProductQuestion,
  listAdminCommunity,
  moderateReviewAdmin,
  answerOrModerateQuestionAdmin,
  createUserShortlist,
  listUserShortlists,
  deleteUserShortlist,
  getPublicShortlistByCode,
  createSupportTicket,
  lookupPublicSupportTicket,
  listUserSupportTickets,
  listAdminSupportTickets,
  updateSupportTicketAdmin,
} from '../services/engagementService.js';
import { sendSuccess } from '../utils/http.js';
import { AppError } from '../utils/errors.js';

// ---------- ENQUIRIES / RFQ ----------

export async function postPublicEnquiry(req: Request, res: Response): Promise<void> {
  const enquiry = await createCustomerEnquiry(req.body, req.user);
  sendSuccess(res, {
    statusCode: 201,
    data: enquiry,
    message: `Quote request ${enquiry.enquiryNumber} submitted`,
  });
}

export async function getMyEnquiries(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const data = await listUserEnquiries(req.user.id);
  sendSuccess(res, { data });
}

export async function getAdminEnquiries(req: Request, res: Response): Promise<void> {
  const data = await listAdminEnquiries({
    status: req.query.status as 'new' | 'contacted' | 'quoted' | 'closed' | 'all' | undefined,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    page: Number(req.query.page ?? 1) || 1,
    limit: Number(req.query.limit ?? 20) || 20,
  });
  sendSuccess(res, { data });
}

export async function patchAdminEnquiry(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const updated = await updateEnquiryAdmin(String(req.params.id), req.body, req.user);
  sendSuccess(res, { data: updated, message: 'Enquiry updated' });
}

// ---------- PRODUCT ALERTS & NOTIFICATIONS ----------

export async function getMyAlerts(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const data = await listUserAlerts(req.user.id);
  sendSuccess(res, { data });
}

export async function postMyAlert(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const alert = await subscribeProductAlert(req.user.id, req.body);
  sendSuccess(res, { statusCode: 201, data: alert, message: 'Product alert activated' });
}

export async function deleteMyAlert(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  await deleteUserAlert(req.user.id, String(req.params.id));
  sendSuccess(res, { data: { deleted: true }, message: 'Alert removed' });
}

export async function getMyNotifications(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const data = await listUserNotifications(req.user.id);
  sendSuccess(res, { data });
}

export async function patchMyNotificationRead(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const item = await markNotificationRead(req.user.id, String(req.params.id));
  sendSuccess(res, { data: item });
}

export async function postMyNotificationsReadAll(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  await markAllNotificationsRead(req.user.id);
  sendSuccess(res, { data: { readAll: true }, message: 'All notifications marked as read' });
}

// ---------- REVIEWS & Q&A ----------

export async function getProductCommunity(req: Request, res: Response): Promise<void> {
  const data = await getPublicProductCommunity(String(req.params.slug));
  sendSuccess(res, { data });
}

export async function postProductReview(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const data = await upsertProductReview(String(req.params.slug), req.user, req.body);
  sendSuccess(res, { statusCode: 201, data, message: 'Review published' });
}

export async function postProductQuestion(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const question = await createProductQuestion(
    String(req.params.slug),
    req.user,
    req.body.question
  );
  sendSuccess(res, { statusCode: 201, data: question, message: 'Question submitted' });
}

export async function getAdminCommunity(_req: Request, res: Response): Promise<void> {
  const data = await listAdminCommunity();
  sendSuccess(res, { data });
}

export async function patchAdminReview(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const updated = await moderateReviewAdmin(String(req.params.id), req.body.status, req.user);
  sendSuccess(res, { data: updated, message: 'Review updated' });
}

export async function patchAdminQuestion(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const updated = await answerOrModerateQuestionAdmin(
    String(req.params.id),
    req.body,
    req.user
  );
  sendSuccess(res, { data: updated, message: 'Q&A updated' });
}

// ---------- SHAREABLE SHORTLISTS ----------

export async function getMyShortlists(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const data = await listUserShortlists(req.user.id);
  sendSuccess(res, { data });
}

export async function postMyShortlist(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const created = await createUserShortlist(req.user, req.body);
  sendSuccess(res, { statusCode: 201, data: created, message: 'Project shortlist created' });
}

export async function deleteMyShortlist(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  await deleteUserShortlist(req.user.id, String(req.params.id));
  sendSuccess(res, { data: { deleted: true }, message: 'Shortlist deleted' });
}

export async function getPublicShortlist(req: Request, res: Response): Promise<void> {
  const data = await getPublicShortlistByCode(String(req.params.shareCode));
  sendSuccess(res, { data });
}

// ---------- CUSTOMER SUPPORT, QUERIES & COMPLAINTS ----------

export async function postPublicSupportTicket(req: Request, res: Response): Promise<void> {
  const ticket = await createSupportTicket(req.body, req.user);
  sendSuccess(res, {
    statusCode: 201,
    data: ticket,
    message: `Support ticket ${String(ticket.ticketNumber)} created`,
  });
}

export async function getTrackPublicSupportTicket(req: Request, res: Response): Promise<void> {
  const q = (
    req as Request & { validatedQuery?: { ticketNumber: string; email: string } }
  ).validatedQuery ?? {
    ticketNumber: String(req.query.ticketNumber ?? ''),
    email: String(req.query.email ?? ''),
  };
  const ticket = await lookupPublicSupportTicket(q.ticketNumber, q.email);
  sendSuccess(res, { data: ticket });
}

export async function getMySupportTickets(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const data = await listUserSupportTickets(req.user.id);
  sendSuccess(res, { data });
}

export async function getAdminSupportTickets(req: Request, res: Response): Promise<void> {
  const data = await listAdminSupportTickets({
    status: req.query.status as 'open' | 'investigating' | 'resolved' | 'closed' | 'all' | undefined,
    category: req.query.category as
      | 'quality_defect'
      | 'delivery_damage'
      | 'billing_pricing'
      | 'product_spec'
      | 'trade_partnership'
      | 'legal_privacy'
      | 'all'
      | undefined,
    priority: req.query.priority as 'low' | 'normal' | 'high' | 'urgent' | 'all' | undefined,
    complaintsOnly: req.query.complaintsOnly === 'true',
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    page: Number(req.query.page ?? 1) || 1,
    limit: Number(req.query.limit ?? 20) || 20,
  });
  sendSuccess(res, { data });
}

export async function patchAdminSupportTicket(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  const updated = await updateSupportTicketAdmin(String(req.params.id), req.body, req.user);
  sendSuccess(res, { data: updated, message: 'Support ticket updated' });
}
