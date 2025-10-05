import { Request, Response, NextFunction } from 'express';
import { UserRole } from '@prisma/client';
import { verifyAccessToken } from '../utils/auth';
import { prisma } from '../config/database';
import { AuthenticatedRequest, UnauthorizedError, ForbiddenError } from '../types';
import { sendApiUnauthorized, sendApiForbidden } from '../utils/apiResponse';
import { logger } from '../config/logger';

/**
 * Middleware to authenticate JWT token
 */
export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      sendApiUnauthorized(res, 'Access token required');
      return;
    }
    
    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    
    // Verify JWT token
    const payload = verifyAccessToken(token);
    
    // Get user from database to ensure they still exist and are active
    const user = await prisma.user.findFirst({
      where: {
        id: payload.sub,
        isActive: true,
      },
      include: {
        store: {
          select: {
            id: true,
            name: true,
            isActive: true,
          },
        },
      },
    });
    
    if (!user || !user.store?.isActive) {
      sendApiUnauthorized(res, 'Invalid or expired token');
      return;
    }
    
    // Attach user to request
    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      storeId: user.storeId,
    };
    
    next();
  } catch (error) {
    logger.error('Authentication error:', error);
    sendApiUnauthorized(res, 'Invalid or expired token');
  }
};

/**
 * Middleware to authorize user roles
 */
export const authorize = (...allowedRoles: UserRole[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendApiUnauthorized(res, 'Authentication required');
      return;
    }
    
    if (!allowedRoles.includes(req.user.role)) {
      sendApiForbidden(res, 'Insufficient permissions');
      return;
    }
    
    next();
  };
};

/**
 * Middleware to ensure user can only access their store's data
 */
export const enforceStoreAccess = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    sendApiUnauthorized(res, 'Authentication required');
    return;
  }
  
  // This middleware assumes that the authenticated user can only access
  // data from their own store. The actual enforcement happens in the
  // service layer by filtering queries by storeId.
  next();
};

/**
 * Optional authentication middleware (doesn't fail if no token)
 */
export const optionalAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next();
      return;
    }
    
    const token = authHeader.substring(7);
    const payload = verifyAccessToken(token);
    
    const user = await prisma.user.findFirst({
      where: {
        id: payload.sub,
        isActive: true,
      },
      include: {
        store: {
          select: {
            id: true,
            name: true,
            isActive: true,
          },
        },
      },
    });
    
    if (user && user.store?.isActive) {
      req.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        storeId: user.storeId,
      };
    }
    
    next();
  } catch (error) {
    // Ignore authentication errors for optional auth
    next();
  }
};