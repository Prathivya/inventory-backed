import { Router } from 'express';
import * as alertController from '../controllers/alertController';
import { authenticate } from '../middleware/auth';
import { validate, validateId } from '../middleware/validation';
import { userRateLimit } from '../middleware/rateLimiter';
import {
  alertFiltersSchema,
  paginationSchema,
  idParamSchema,
} from '../utils/validation';

const router = Router();

// Apply authentication and rate limiting to all routes
router.use(authenticate);
router.use(userRateLimit);

/**
 * @route   GET /alerts
 * @desc    Get alerts with filtering and pagination
 * @access  Private (All roles)
 */
router.get(
  '/',
  validate({
    query: alertFiltersSchema.merge(paginationSchema),
  }),
  alertController.getAlerts
);

/**
 * @route   PUT /alerts/:id/read
 * @desc    Mark alert as read
 * @access  Private (All roles)
 */
router.put(
  '/:id/read',
  validate({ params: idParamSchema }),
  alertController.markAlertAsRead
);

/**
 * @route   PUT /alerts/read-all
 * @desc    Mark all alerts as read
 * @access  Private (All roles)
 */
router.put(
  '/read-all',
  alertController.markAllAlertsAsRead
);

/**
 * @route   DELETE /alerts/:id
 * @desc    Dismiss alert
 * @access  Private (All roles)
 */
router.delete(
  '/:id',
  validate({ params: idParamSchema }),
  alertController.dismissAlert
);

export default router;