import { Router } from 'express';
import * as salesController from '../controllers/salesController';
import { authenticate, authorize } from '../middleware/auth';
import { validate, validateDateRange } from '../middleware/validation';
import { userRateLimit } from '../middleware/rateLimiter';
import {
  saleCreateSchema,
  salesFiltersSchema,
  paginationSchema,
} from '../utils/validation';

const router = Router();

// Apply authentication and rate limiting to all routes
router.use(authenticate);
router.use(userRateLimit);

/**
 * @route   POST /sales
 * @desc    Record a new sale
 * @access  Private (All roles)
 */
router.post(
  '/',
  validate({ body: saleCreateSchema }),
  salesController.recordSale
);

/**
 * @route   GET /sales
 * @desc    Get sales history with filtering
 * @access  Private (All roles)
 */
router.get(
  '/',
  validate({
    query: salesFiltersSchema.merge(paginationSchema),
  }),
  validateDateRange,
  salesController.getSalesHistory
);

export default router;