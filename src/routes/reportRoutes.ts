import { Router } from 'express';
import * as reportController from '../controllers/reportController';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { userRateLimit } from '../middleware/rateLimiter';
import { z } from 'zod';

const router = Router();

// Apply authentication and rate limiting to all routes
router.use(authenticate);
router.use(userRateLimit);

// Validation schemas
const dateQuerySchema = z.object({
  date: z.string().optional().refine(
    (val) => !val || !isNaN(Date.parse(val)),
    'Invalid date format'
  ),
});

const comparisonQuerySchema = z.object({
  period: z.enum(['daily', 'weekly', 'monthly']),
  date: z.string().optional().refine(
    (val) => !val || !isNaN(Date.parse(val)),
    'Invalid date format'
  ),
});

const downloadQuerySchema = z.object({
  period: z.enum(['daily', 'weekly', 'monthly']),
  format: z.enum(['pdf', 'csv']).optional().default('csv'),
  date: z.string().optional().refine(
    (val) => !val || !isNaN(Date.parse(val)),
    'Invalid date format'
  ),
});

/**
 * @route   GET /reports/daily
 * @desc    Generate daily report
 * @access  Private (Owner, Manager)
 */
router.get(
  '/daily',
  authorize('owner', 'manager'),
  validate({ query: dateQuerySchema }),
  reportController.getDailyReport
);

/**
 * @route   GET /reports/weekly
 * @desc    Generate weekly report
 * @access  Private (Owner, Manager)
 */
router.get(
  '/weekly',
  authorize('owner', 'manager'),
  validate({ query: dateQuerySchema }),
  reportController.getWeeklyReport
);

/**
 * @route   GET /reports/monthly
 * @desc    Generate monthly report
 * @access  Private (Owner, Manager)
 */
router.get(
  '/monthly',
  authorize('owner', 'manager'),
  validate({ query: dateQuerySchema }),
  reportController.getMonthlyReport
);

/**
 * @route   GET /reports/comparison
 * @desc    Generate comparison report (current vs previous period)
 * @access  Private (Owner, Manager)
 */
router.get(
  '/comparison',
  authorize('owner', 'manager'),
  validate({ query: comparisonQuerySchema }),
  reportController.getComparisonReport
);

/**
 * @route   GET /reports/download
 * @desc    Download report as PDF or CSV
 * @access  Private (Owner, Manager)
 */
router.get(
  '/download',
  authorize('owner', 'manager'),
  validate({ query: downloadQuerySchema }),
  reportController.downloadReport
);

export default router;