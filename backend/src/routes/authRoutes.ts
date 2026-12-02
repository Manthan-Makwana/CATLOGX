import { Router } from 'express';
import {
  register,
  login,
  refresh,
  logout,
  me,
  patchMe,
  deleteMe,
  getMyPreferences,
  putMyPreferences,
  listUsers,
  createStaffUser,
  updateStaffUser,
} from '../controllers/authController.js';
import {
  getMyEnquiries,
  getMyAlerts,
  postMyAlert,
  deleteMyAlert,
  getMyNotifications,
  patchMyNotificationRead,
  postMyNotificationsReadAll,
  getMyShortlists,
  postMyShortlist,
  deleteMyShortlist,
  getMySupportTickets,
} from '../controllers/engagementController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import {
  registerCustomerSchema,
  loginSchema,
  updateProfileSchema,
  deleteOwnAccountSchema,
  updatePreferencesSchema,
  createUserSchema,
  updateUserSchema,
} from '../validators/authValidator.js';
import { createAlertSchema, createShortlistSchema } from '../validators/engagementValidator.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();

router.post(
  '/register',
  authRateLimiter,
  validateBody(registerCustomerSchema),
  asyncHandler(register)
);
router.post('/login', authRateLimiter, validateBody(loginSchema), asyncHandler(login));
router.post('/refresh', asyncHandler(refresh));
router.post('/logout', asyncHandler(logout));
router.get('/me', authenticate, asyncHandler(me));
router.patch('/me', authenticate, validateBody(updateProfileSchema), asyncHandler(patchMe));
router.delete(
  '/me',
  authenticate,
  validateBody(deleteOwnAccountSchema),
  asyncHandler(deleteMe)
);
router.get('/me/preferences', authenticate, asyncHandler(getMyPreferences));
router.put(
  '/me/preferences',
  authenticate,
  validateBody(updatePreferencesSchema),
  asyncHandler(putMyPreferences)
);
router.get('/me/enquiries', authenticate, asyncHandler(getMyEnquiries));
router.get('/me/alerts', authenticate, asyncHandler(getMyAlerts));
router.post('/me/alerts', authenticate, validateBody(createAlertSchema), asyncHandler(postMyAlert));
router.delete(
  '/me/alerts/:id',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(deleteMyAlert)
);
router.get('/me/notifications', authenticate, asyncHandler(getMyNotifications));
router.patch(
  '/me/notifications/:id/read',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(patchMyNotificationRead)
);
router.post('/me/notifications/read-all', authenticate, asyncHandler(postMyNotificationsReadAll));
router.get('/me/shortlists', authenticate, asyncHandler(getMyShortlists));
router.post(
  '/me/shortlists',
  authenticate,
  validateBody(createShortlistSchema),
  asyncHandler(postMyShortlist)
);
router.delete(
  '/me/shortlists/:id',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(deleteMyShortlist)
);
router.get('/me/support-tickets', authenticate, asyncHandler(getMySupportTickets));

router.get('/users', authenticate, authorize('admin'), asyncHandler(listUsers));
router.post(
  '/users',
  authenticate,
  authorize('admin'),
  validateBody(createUserSchema),
  asyncHandler(createStaffUser)
);
router.patch(
  '/users/:id',
  authenticate,
  authorize('admin'),
  validateObjectIdParam('id'),
  validateBody(updateUserSchema),
  asyncHandler(updateStaffUser)
);

export default router;
