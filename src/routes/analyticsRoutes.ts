import { Router } from 'express';
import * as analyticsController from '../controllers/analyticsController';
import { authenticate, authorize } from '../middleware/auth';
import { validate, validateDateRange } from '../middleware/validation';
import { userRateLimit } from '../middleware/rateLimiter';
import {
  dashboardAnalyticsSchema,
  salesTrendsSchema,
} from '../utils/validation';

const router = Router();

// Apply authentication and rate limiting to all routes
router.use(authenticate);
router.use(userRateLimit);

/**
 * @route   GET /analytics/dashboard
 * @desc    Get dashboard analytics
 * @access  Private (Owner, Manager)
 */
router.get(
  '/dashboard',
  authorize('owner', 'manager'),
  validate({ query: dashboardAnalyticsSchema }),
  analyticsController.getDashboardAnalytics
);

/**
 * @route   GET /analytics/sales/trends
 * @desc    Get detailed sales trends
 * @access  Private (Owner, Manager)
 */
router.get(
  '/sales/trends',
  authorize('owner', 'manager'),
  validate({ query: salesTrendsSchema }),
  validateDateRange,
  analyticsController.getSalesTrends
);

export default router;