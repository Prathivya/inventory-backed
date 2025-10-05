import { Response } from 'express';

/**
 * API Contract compliant response utilities
 * These match the OpenAPI specification exactly
 */

/**
 * Send direct JSON response (for endpoints that return data directly)
 */
export const sendDirectResponse = <T>(
  res: Response,
  data: T,
  statusCode: number = 200
): Response => {
  return res.status(statusCode).json(data);
};

/**
 * Send message response (for endpoints that return just a message)
 */
export const sendMessageResponse = (
  res: Response,
  message: string,
  statusCode: number = 200
): Response => {
  return res.status(statusCode).json({ message });
};

/**
 * Send error response matching API contract
 */
export const sendApiError = (
  res: Response,
  error: string,
  statusCode: number = 500,
  message?: string,
  details?: any
): Response => {
  const response: any = {
    error,
    timestamp: new Date().toISOString(),
  };
  
  if (message) {
    response.message = message;
  }
  
  if (details) {
    response.details = details;
  }
  
  return res.status(statusCode).json(response);
};

/**
 * Send validation error response
 */
export const sendApiValidationError = (
  res: Response,
  message: string,
  details?: any
): Response => {
  return sendApiError(res, 'Validation error', 400, message, details);
};

/**
 * Send not found error response
 */
export const sendApiNotFound = (
  res: Response,
  message: string = 'Resource not found'
): Response => {
  return sendApiError(res, message, 404);
};

/**
 * Send unauthorized error response
 */
export const sendApiUnauthorized = (
  res: Response,
  message: string = 'Unauthorized'
): Response => {
  return sendApiError(res, message, 401);
};

/**
 * Send forbidden error response
 */
export const sendApiForbidden = (
  res: Response,
  message: string = 'Forbidden'
): Response => {
  return sendApiError(res, message, 403);
};