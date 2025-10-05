import { Response } from 'express';
import { AlertService } from '../services/alertService';
import { AuthenticatedRequest } from '../types';
import { sendDirectResponse, sendMessageResponse, sendApiError } from '../utils/apiResponse';
import { asyncHandler } from '../middleware/errorHandler';

const alertService = new AlertService();

/**
 * Get alerts with filtering and pagination
 * GET /alerts
 */
export const getAlerts = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const filters = {
    type: req.query.type as 'critical' | 'warning' | 'info' | undefined,
    isRead: req.query.isRead !== undefined ? req.query.isRead === 'true' : undefined,
    productId: req.query.productId ? parseInt(req.query.productId as string) : undefined,
  };

  const pagination = {
    page: parseInt(req.query.page as string) || 1,
    limit: parseInt(req.query.limit as string) || 20,
  };

  const result = await alertService.getAlerts(req.user.storeId, filters, pagination);

  // Return response format matching API contract
  return sendDirectResponse(res, {
    alerts: result.data,
    summary: result.summary,
    pagination: result.pagination,
  });
});

/**
 * Mark alert as read
 * PUT /alerts/:id/read
 */
export const markAlertAsRead = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const alertId = parseInt(req.params.id as string);
  const result = await alertService.markAlertAsRead(alertId, req.user.storeId);

  return sendMessageResponse(res, 'Alert marked as read');
});

/**
 * Mark all alerts as read
 * PUT /alerts/read-all
 */
export const markAllAlertsAsRead = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const result = await alertService.markAllAlertsAsRead(req.user.storeId);

  return sendMessageResponse(res, 'All alerts marked as read');
});

/**
 * Dismiss alert
 * DELETE /alerts/:id
 */
export const dismissAlert = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const alertId = parseInt(req.params.id as string);
  const result = await alertService.dismissAlert(alertId, req.user.storeId);

  return sendMessageResponse(res, 'Alert dismissed successfully');
});