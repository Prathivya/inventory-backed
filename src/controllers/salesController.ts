import { Response } from 'express';
import { SalesService } from '../services/salesService';
import { AuthenticatedRequest } from '../types';
import { sendDirectResponse, sendMessageResponse, sendApiError } from '../utils/apiResponse';
import { asyncHandler } from '../middleware/errorHandler';

const salesService = new SalesService();

/**
 * Record a new sale
 * POST /sales
 */
export const recordSale = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const result = await salesService.recordSale(req.user.storeId, req.body, req.user.id);

  return sendDirectResponse(res, result, 201);
});

/**
 * Get sales history with filtering
 * GET /sales
 */
export const getSalesHistory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const filters = {
    startDate: req.query.startDate as string,
    endDate: req.query.endDate as string,
    productId: req.query.productId ? parseInt(req.query.productId as string) : undefined,
    userId: req.query.userId ? parseInt(req.query.userId as string) : undefined,
  };

  const pagination = {
    page: parseInt(req.query.page as string) || 1,
    limit: parseInt(req.query.limit as string) || 20,
  };

  const result = await salesService.getSalesHistory(req.user.storeId, filters, pagination);

  // Send paginated response with summary
  const response = {
    sales: result.data,
    summary: result.summary,
    pagination: result.pagination,
  };

  return sendDirectResponse(res, response);
});