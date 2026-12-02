import { Router } from 'express';
import {
  getPublicProducts,
  getPublicProductDetail,
  getPublicCategories,
  getPublicCollections,
  getPublicCollectionBySlug,
  getPublicSettings,
  trackPublicEvent,
} from '../controllers/publicController.js';
import {
  postPublicEnquiry,
  getProductCommunity,
  postProductReview,
  postProductQuestion,
  getPublicShortlist,
  postPublicSupportTicket,
  getTrackPublicSupportTicket,
} from '../controllers/engagementController.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.js';
import { validateQuery, validateBody } from '../middleware/validate.js';
import { productQuerySchema } from '../validators/productValidator.js';
import { publicEventSchema } from '../validators/operationsValidator.js';
import {
  createEnquirySchema,
  upsertReviewSchema,
  createQuestionSchema,
  createSupportTicketSchema,
  trackSupportTicketSchema,
} from '../validators/engagementValidator.js';
import { publicEventRateLimiter } from '../middleware/rateLimit.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();

router.get('/products', validateQuery(productQuerySchema), asyncHandler(getPublicProducts));
router.get('/products/:slug', asyncHandler(getPublicProductDetail));
router.get('/categories', asyncHandler(getPublicCategories));
router.get('/collections', asyncHandler(getPublicCollections));
router.get('/collections/:slug', asyncHandler(getPublicCollectionBySlug));
router.get('/settings', asyncHandler(getPublicSettings));
router.post(
  '/events',
  publicEventRateLimiter,
  validateBody(publicEventSchema),
  asyncHandler(trackPublicEvent)
);
router.post(
  '/enquiries',
  publicEventRateLimiter,
  optionalAuthenticate,
  validateBody(createEnquirySchema),
  asyncHandler(postPublicEnquiry)
);
router.get('/products/:slug/community', asyncHandler(getProductCommunity));
router.post(
  '/products/:slug/reviews',
  authenticate,
  validateBody(upsertReviewSchema),
  asyncHandler(postProductReview)
);
router.post(
  '/products/:slug/questions',
  authenticate,
  validateBody(createQuestionSchema),
  asyncHandler(postProductQuestion)
);
router.get('/shortlists/:shareCode', asyncHandler(getPublicShortlist));
router.post(
  '/support-tickets',
  publicEventRateLimiter,
  optionalAuthenticate,
  validateBody(createSupportTicketSchema),
  asyncHandler(postPublicSupportTicket)
);
router.get(
  '/support-tickets/track',
  publicEventRateLimiter,
  validateQuery(trackSupportTicketSchema),
  asyncHandler(getTrackPublicSupportTicket)
);

export default router;
