import { Response } from 'express';
import { ProductService } from '../services/productService';
import { AuthenticatedRequest } from '../types';
import { sendDirectResponse, sendApiError } from '../utils/apiResponse';
import { asyncHandler } from '../middleware/errorHandler';

const productService = new ProductService();

/**
 * Get products with filtering and pagination
 * GET /products
 */
export const getProducts = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const filters = {
    search: req.query.search as string,
    category: req.query.category as string,
    stockStatus: req.query.stockStatus as 'all' | 'low' | 'out' | 'normal',
    sortBy: req.query.sortBy as 'name' | 'stock' | 'price' | 'updated',
    sortOrder: req.query.sortOrder as 'asc' | 'desc',
  };

  const pagination = {
    page: parseInt(req.query.page as string) || 1,
    limit: parseInt(req.query.limit as string) || 20,
  };

  const result = await productService.getProducts(req.user.storeId, filters, pagination);

  // Get filter options for the response
  const filterOptions = await productService.getFilterOptions(req.user.storeId);

  // Return response format matching API contract
  res.status(200).json({
    products: result.data,
    pagination: result.pagination,
    filters: filterOptions
  });
});

/**
 * Get product by ID
 * GET /products/:id
 */
export const getProductById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const productId = parseInt(req.params.id as string);
  const product = await productService.getProductById(productId, req.user.storeId);

  // Return response format matching API contract
  res.status(200).json({
    product: product
  });
});

/**
 * Create new product
 * POST /products
 */
export const createProduct = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const product = await productService.createProduct(req.user.storeId, req.body, req.user.id);

  // Return response format matching API contract
  return sendDirectResponse(res, {
    product: product,
    message: "Product created successfully"
  }, 201);
});

/**
 * Update product
 * PUT /products/:id
 */
export const updateProduct = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const productId = parseInt(req.params.id as string);
  const product = await productService.updateProduct(
    productId,
    req.user.storeId,
    req.body,
    req.user.id
  );

  return sendDirectResponse(res, {
    product: product,
    message: "Product updated successfully"
  });
});

/**
 * Delete product
 * DELETE /products/:id
 */
export const deleteProduct = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const productId = parseInt(req.params.id as string);
  const result = await productService.deleteProduct(productId, req.user.storeId, req.user.id);

  return sendDirectResponse(res, {
    message: "Product deleted successfully",
    productId: productId
  });
});

/**
 * Adjust product stock
 * POST /products/:id/stock/adjust
 */
export const adjustStock = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const productId = parseInt(req.params.id as string);
  const result = await productService.adjustStock(
    productId,
    req.user.storeId,
    req.body,
    req.user.id
  );

  return sendDirectResponse(res, {
    ...result,
    message: "Stock adjusted successfully"
  });
});

/**
 * Get stock movement history
 * GET /products/:id/stock/history
 */
export const getStockHistory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const productId = parseInt(req.params.id as string);
  const filters = {
    startDate: req.query.startDate as string,
    endDate: req.query.endDate as string,
  };
  const pagination = {
    page: parseInt(req.query.page as string) || 1,
    limit: parseInt(req.query.limit as string) || 50,
  };

  const result = await productService.getStockHistory(
    productId,
    req.user.storeId,
    filters,
    pagination
  );

  sendPaginatedResponse(
    res,
    result.data,
    result.pagination,
    'Stock history retrieved successfully'
  );
});