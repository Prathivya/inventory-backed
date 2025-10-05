import { Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { AuthenticatedRequest } from '../types';
import { sendDirectResponse, sendMessageResponse, sendApiError } from '../utils/apiResponse';
import { asyncHandler } from '../middleware/errorHandler';
import { logger } from '../config/logger';

const authService = new AuthService();

/**
 * Login user
 * POST /auth/login
 */
export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;

  const result = await authService.login({ email, password });

  // Log successful login
  logger.info('User login successful', {
    userId: result.user.id,
    email: result.user.email,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
  });

  // Return response format matching API contract
  return sendDirectResponse(res, {
    user: result.user,
    tokens: result.tokens
  });
});

/**
 * Refresh access token
 * POST /auth/refresh
 */
export const refreshToken = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  const tokens = await authService.refreshToken(refreshToken);

  // Return response format matching API contract
  return sendDirectResponse(res, tokens);
});

/**
 * Logout user
 * POST /auth/logout
 */
export const logout = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  await authService.logout(refreshToken);

  // Return response format matching API contract
  return sendMessageResponse(res, "Logged out successfully");
});

/**
 * Logout from all devices
 * POST /auth/logout-all
 */
export const logoutAll = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  await authService.logoutAll(req.user.id);

  return sendMessageResponse(res, 'Logged out from all devices');
});

/**
 * Get current user info
 * GET /auth/me
 */
export const getCurrentUser = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  return sendDirectResponse(res, req.user);
});

/**
 * Get user sessions
 * GET /auth/sessions
 */
export const getUserSessions = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const sessions = await authService.getUserSessions(req.user.id);

  return sendDirectResponse(res, sessions);
});

/**
 * Revoke specific session
 * DELETE /auth/sessions/:sessionId
 */
export const revokeSession = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const sessionId = parseInt(req.params.sessionId as string);
  
  await authService.revokeSession(req.user.id, sessionId);

  return sendMessageResponse(res, 'Session revoked successfully');
});