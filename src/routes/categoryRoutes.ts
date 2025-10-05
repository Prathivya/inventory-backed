import { Router } from 'express';
import * as categoryController from '../controllers/categoryController';
import { authenticate, authorize } from '../middleware/auth';
import { validate, validateId } from '../middleware/validation';
import { userRateLimit } from '../middleware/rateLimiter';
import {
  categoryCreateSchema,
  idParamSchema,
} from '../utils/validation';

const router = Router();

// Apply authentication and rate limiting to all routes
router.use(authenticate);
router.use(userRateLimit);

/**
 * @route   GET /categories
 * @desc    Get all categories
 * @access  Private (All roles)
 */
router.get(
  '/',
  categoryController.getCategories
);

/**
 * @route   POST /categories
 * @desc    Create new category
 * @access  Private (Owner, Manager)
 */
router.post(
  '/',
  authorize('owner', 'manager'),
  validate({ body: categoryCreateSchema }),
  categoryController.createCategory
);

/**
 * @route   PUT /categories/:id
 * @desc    Update category
 * @access  Private (Owner, Manager)
 */
router.put(
  '/:id',
  authorize('owner', 'manager'),
  validate({
    params: idParamSchema,
    body: categoryCreateSchema.partial(),
  }),
  categoryController.updateCategory
);

/**
 * @route   DELETE /categories/:id
 * @desc    Delete category
 * @access  Private (Owner, Manager)
 */
router.delete(
  '/:id',
  authorize('owner', 'manager'),
  validate({ params: idParamSchema }),
  categoryController.deleteCategory
);

export default router;