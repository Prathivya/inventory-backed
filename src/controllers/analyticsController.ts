import { Response } from 'express';
import { AnalyticsService } from '../services/analyticsService';
import { AuthenticatedRequest } from '../types';
import { sendDirectResponse, sendApiError } from '../utils/apiResponse';
import { asyncHandler } from '../middleware/errorHandler';

const analyticsService = new AnalyticsService();

/**
 * Get dashboard analytics
 * GET /analytics/dashboard
 */
export const getDashboardAnalytics = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const period = req.query.period as string || 'month';
  const analytics = await analyticsService.getDashboardAnalytics(req.user.storeId, period);

  return sendDirectResponse(res, analytics);
});

/**
 * Get detailed sales trends
 * GET /analytics/sales/trends
 */
export const getSalesTrends = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const {
    startDate,
    endDate,
    granularity = 'day',
    productId,
    categoryId,
  } = req.query;

  if (!startDate || !endDate) {
    return sendApiError(res, 'Start date and end date are required', 400);
  }

  const trends = await analyticsService.getSalesTrends(
    req.user.storeId,
    new Date(startDate as string),
    new Date(endDate as string),
    granularity as 'hour' | 'day' | 'week' | 'month',
    productId ? parseInt(productId as string) : undefined,
    categoryId ? parseInt(categoryId as string) : undefined
  );

  return sendDirectResponse(res, trends);
});