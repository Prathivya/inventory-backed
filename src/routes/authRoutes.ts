import { Router } from 'express';
import * as authController from '../controllers/authController';
import { authenticate } from '../middleware/auth';
import { validate, validateId } from '../middleware/validation';
import { authRateLimit } from '../middleware/rateLimiter';
import { loginSchema, refreshTokenSchema } from '../utils/validation';

const router = Router();

/**
 * @route   POST /auth/login
 * @desc    Login user
 * @access  Public
 */
router.post(
  '/login',
  authRateLimit,
  validate({ body: loginSchema }),
  authController.login
);

/**
 * @route   POST /auth/refresh
 * @desc    Refresh access token
 * @access  Public
 */
router.post(
  '/refresh',
  authRateLimit,
  validate({ body: refreshTokenSchema }),
  authController.refreshToken
);

/**
 * @route   POST /auth/logout
 * @desc    Logout user
 * @access  Public
 */
router.post(
  '/logout',
  validate({ body: refreshTokenSchema }),
  authController.logout
);

/**
 * @route   POST /auth/logout-all
 * @desc    Logout from all devices
 * @access  Private
 */
router.post(
  '/logout-all',
  authenticate,
  authController.logoutAll
);

/**
 * @route   GET /auth/me
 * @desc    Get current user info
 * @access  Private
 */
router.get(
  '/me',
  authenticate,
  authController.getCurrentUser
);

/**
 * @route   GET /auth/sessions
 * @desc    Get user sessions
 * @access  Private
 */
router.get(
  '/sessions',
  authenticate,
  authController.getUserSessions
);

/**
 * @route   DELETE /auth/sessions/:sessionId
 * @desc    Revoke specific session
 * @access  Private
 */
router.delete(
  '/sessions/:sessionId',
  authenticate,
  validateId('sessionId'),
  authController.revokeSession
);

export default router;