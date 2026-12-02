import { Router } from 'express';
import {
  getAdminEnquiries,
  patchAdminEnquiry,
  getAdminCommunity,
  patchAdminReview,
  patchAdminQuestion,
  getAdminSupportTickets,
  patchAdminSupportTicket,
} from '../controllers/engagementController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import {
  updateEnquiryAdminSchema,
  adminReviewUpdateSchema,
  adminQuestionUpdateSchema,
  updateSupportTicketAdminSchema,
} from '../validators/engagementValidator.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();
router.use(authenticate);

// Enquiries / RFQ Inbox
router.get(
  '/enquiries',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(getAdminEnquiries)
);
router.patch(
  '/enquiries/:id',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  validateBody(updateEnquiryAdminSchema),
  asyncHandler(patchAdminEnquiry)
);

// Reviews & Q&A Moderation
router.get(
  '/community',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(getAdminCommunity)
);
router.patch(
  '/community/reviews/:id',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  validateBody(adminReviewUpdateSchema),
  asyncHandler(patchAdminReview)
);
router.patch(
  '/community/questions/:id',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  validateBody(adminQuestionUpdateSchema),
  asyncHandler(patchAdminQuestion)
);

// Support, Queries & Complaints Desk
router.get(
  '/support-tickets',
  authorize('admin', 'catalog_manager', 'inventory_manager', 'viewer'),
  asyncHandler(getAdminSupportTickets)
);
router.patch(
  '/support-tickets/:id',
  authorize('admin', 'catalog_manager'),
  validateObjectIdParam('id'),
  validateBody(updateSupportTicketAdminSchema),
  asyncHandler(patchAdminSupportTicket)
);

export default router;
