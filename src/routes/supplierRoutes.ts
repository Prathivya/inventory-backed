import { Router } from 'express';
import * as supplierController from '../controllers/supplierController';
import { authenticate, authorize } from '../middleware/auth';
import { validate, validateId } from '../middleware/validation';
import { userRateLimit } from '../middleware/rateLimiter';
import {
  supplierCreateSchema,
  idParamSchema,
} from '../utils/validation';

const router = Router();

// Apply authentication and rate limiting to all routes
router.use(authenticate);
router.use(userRateLimit);

/**
 * @route   GET /suppliers
 * @desc    Get all suppliers
 * @access  Private (All roles)
 */
router.get(
  '/',
  supplierController.getSuppliers
);

/**
 * @route   GET /suppliers/:id
 * @desc    Get supplier by ID
 * @access  Private (All roles)
 */
router.get(
  '/:id',
  validate({ params: idParamSchema }),
  supplierController.getSupplierById
);

/**
 * @route   POST /suppliers
 * @desc    Create new supplier
 * @access  Private (Owner, Manager)
 */
router.post(
  '/',
  authorize('owner', 'manager'),
  validate({ body: supplierCreateSchema }),
  supplierController.createSupplier
);

/**
 * @route   PUT /suppliers/:id
 * @desc    Update supplier
 * @access  Private (Owner, Manager)
 */
router.put(
  '/:id',
  authorize('owner', 'manager'),
  validate({
    params: idParamSchema,
    body: supplierCreateSchema.partial(),
  }),
  supplierController.updateSupplier
);

/**
 * @route   DELETE /suppliers/:id
 * @desc    Delete supplier
 * @access  Private (Owner, Manager)
 */
router.delete(
  '/:id',
  authorize('owner', 'manager'),
  validate({ params: idParamSchema }),
  supplierController.deleteSupplier
);

export default router;