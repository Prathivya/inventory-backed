import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';
import { env } from '../config/env';
import { redis } from '../config/database';
import { logger } from '../config/logger';
import { AuthenticatedRequest } from '../types';

/**
 * Basic rate limiter for all requests
 */
export const basicRateLimit = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX_REQUESTS,
  message: {
    success: false,
    error: 'Too many requests from this IP, please try again later',
    timestamp: new Date().toISOString(),
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req: Request, res: Response) => {
    logger.warn('Rate limit exceeded', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      path: req.path,
    });
    
    res.status(429).json({
      success: false,
      error: 'Too many requests from this IP, please try again later',
      timestamp: new Date().toISOString(),
    });
  },
});

/**
 * Strict rate limiter for authentication endpoints
 */
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  message: {
    success: false,
    error: 'Too many authentication attempts, please try again later',
    timestamp: new Date().toISOString(),
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (req: Request, res: Response) => {
    logger.warn('Auth rate limit exceeded', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      path: req.path,
    });
    
    res.status(429).json({
      success: false,
      error: 'Too many authentication attempts, please try again later',
      timestamp: new Date().toISOString(),
    });
  },
});

/**
 * User-specific rate limiter using Redis
 */
export const createUserRateLimit = (windowMs: number = 60 * 60 * 1000, maxRequests: number = 1000) => {
  return async (req: AuthenticatedRequest, res: Response, next: Function) => {
    if (!req.user) {
      return next();
    }
    
    try {
      const key = `rate_limit:user:${req.user.id}`;
      const current = await redis.get(key);
      
      if (!current) {
        // First request in window
        await redis.setEx(key, Math.ceil(windowMs / 1000), '1');
        return next();
      }
      
      const count = parseInt(current);
      if (count >= maxRequests) {
        logger.warn('User rate limit exceeded', {
          userId: req.user.id,
          email: req.user.email,
          count,
          maxRequests,
        });
        
        return res.status(429).json({
          success: false,
          error: 'Too many requests, please try again later',
          timestamp: new Date().toISOString(),
        });
      }
      
      // Increment counter
      await redis.incr(key);
      next();
    } catch (error) {
      logger.error('User rate limit error:', error);
      // If Redis fails, allow the request to continue
      next();
    }
  };
};

/**
 * Rate limiter for expensive operations
 */
export const expensiveOperationRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 requests per minute
  message: {
    success: false,
    error: 'Too many requests for this operation, please try again later',
    timestamp: new Date().toISOString(),
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Default user rate limiter
 */
export const userRateLimit = createUserRateLimit(
  env.RATE_LIMIT_WINDOW_MS,
  env.RATE_LIMIT_MAX_REQUESTS_PER_USER
);