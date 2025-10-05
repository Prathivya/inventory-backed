import { Router } from 'express';
import * as productController from '../controllers/productController';
import { authenticate, authorize } from '../middleware/auth';
import { validate, validateId, validatePagination, validateDateRange } from '../middleware/validation';
import { userRateLimit } from '../middleware/rateLimiter';
import {
  productCreateSchema,
  productUpdateSchema,
  productFiltersSchema,
  stockAdjustmentSchema,
  stockHistoryFiltersSchema,
  paginationSchema,
  idParamSchema,
} from '../utils/validation';

const router = Router();

// Apply authentication and rate limiting to all routes
router.use(authenticate);
router.use(userRateLimit);

/**
 * @route   GET /products
 * @desc    Get products with filtering and pagination
 * @access  Private (All roles)
 */
router.get(
  '/',
  validate({
    query: productFiltersSchema.merge(paginationSchema),
  }),
  productController.getProducts
);

/**
 * @route   GET /products/:id
 * @desc    Get product by ID
 * @access  Private (All roles)
 */
router.get(
  '/:id',
  validate({ params: idParamSchema }),
  productController.getProductById
);

/**
 * @route   POST /products
 * @desc    Create new product
 * @access  Private (Owner, Manager)
 */
router.post(
  '/',
  authorize('owner', 'manager'),
  validate({ body: productCreateSchema }),
  productController.createProduct
);

/**
 * @route   PUT /products/:id
 * @desc    Update product
 * @access  Private (Owner, Manager)
 */
router.put(
  '/:id',
  authorize('owner', 'manager'),
  validate({
    params: idParamSchema,
    body: productUpdateSchema,
  }),
  productController.updateProduct
);

/**
 * @route   DELETE /products/:id
 * @desc    Delete product (soft delete)
 * @access  Private (Owner, Manager)
 */
router.delete(
  '/:id',
  authorize('owner', 'manager'),
  validate({ params: idParamSchema }),
  productController.deleteProduct
);

/**
 * @route   POST /products/:id/stock/adjust
 * @desc    Adjust product stock
 * @access  Private (Owner, Manager)
 */
router.post(
  '/:id/stock/adjust',
  authorize('owner', 'manager'),
  validate({
    params: idParamSchema,
    body: stockAdjustmentSchema,
  }),
  productController.adjustStock
);

/**
 * @route   GET /products/:id/stock/history
 * @desc    Get stock movement history
 * @access  Private (All roles)
 */
router.get(
  '/:id/stock/history',
  validate({
    params: idParamSchema,
    query: { ...stockHistoryFiltersSchema.shape, ...paginationSchema.shape },
  }),
  productController.getStockHistory
);

export default router;