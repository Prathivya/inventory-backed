import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { AppError } from '../types';
import { logger } from '../config/logger';
import { env } from '../config/env';

/**
 * Global error handler middleware
 */
export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  let statusCode = 500;
  let message = 'Internal server error';
  let details: any = undefined;

  // Log the error
  logger.error('Error occurred:', {
    error: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
  });

  // Handle different types of errors
  if (error instanceof AppError) {
    // Custom application errors
    statusCode = error.statusCode;
    message = error.message;
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    // Prisma known errors
    const prismaError = handlePrismaError(error);
    statusCode = prismaError.statusCode;
    message = prismaError.message;
    details = prismaError.details;
  } else if (error instanceof Prisma.PrismaClientValidationError) {
    // Prisma validation errors
    statusCode = 400;
    message = 'Invalid data provided';
    details = { error: 'Database validation failed' };
  } else if (error.name === 'ValidationError') {
    // Zod validation errors
    statusCode = 400;
    message = 'Validation failed';
    try {
      details = JSON.parse(error.message.replace('Validation failed: ', ''));
    } catch {
      details = { error: error.message };
    }
  } else if (error.name === 'JsonWebTokenError') {
    // JWT errors
    statusCode = 401;
    message = 'Invalid token';
  } else if (error.name === 'TokenExpiredError') {
    // JWT expiration errors
    statusCode = 401;
    message = 'Token expired';
  } else if (error.name === 'CastError') {
    // Invalid ObjectId or similar
    statusCode = 400;
    message = 'Invalid ID format';
  }

  // Send error response matching API contract
  const response: any = {
    error: message,
    timestamp: new Date().toISOString(),
  };

  // Include details in development or if explicitly provided
  if (details || env.NODE_ENV === 'development') {
    response.details = details || {
      stack: env.NODE_ENV === 'development' ? error.stack : undefined,
    };
  }

  res.status(statusCode).json(response);
};

/**
 * Handle Prisma-specific errors
 */
const handlePrismaError = (error: Prisma.PrismaClientKnownRequestError) => {
  switch (error.code) {
    case 'P2002':
      // Unique constraint violation
      const field = error.meta?.target as string[] | undefined;
      return {
        statusCode: 409,
        message: 'Resource already exists',
        details: {
          field: field?.[0] || 'unknown',
          constraint: 'unique',
        },
      };

    case 'P2025':
      // Record not found
      return {
        statusCode: 404,
        message: 'Resource not found',
        details: {
          cause: error.meta?.cause || 'Record does not exist',
        },
      };

    case 'P2003':
      // Foreign key constraint violation
      return {
        statusCode: 400,
        message: 'Invalid reference',
        details: {
          field: error.meta?.field_name || 'unknown',
          constraint: 'foreign_key',
        },
      };

    case 'P2014':
      // Required relation violation
      return {
        statusCode: 400,
        message: 'Invalid relation',
        details: {
          relation: error.meta?.relation_name || 'unknown',
        },
      };

    case 'P2000':
      // Value too long
      return {
        statusCode: 400,
        message: 'Value too long',
        details: {
          column: error.meta?.column_name || 'unknown',
        },
      };

    case 'P2001':
      // Record not found in where condition
      return {
        statusCode: 404,
        message: 'Resource not found',
        details: {
          model: error.meta?.model_name || 'unknown',
        },
      };

    default:
      return {
        statusCode: 500,
        message: 'Database error',
        details: {
          code: error.code,
          meta: error.meta,
        },
      };
  }
};

/**
 * 404 handler for undefined routes
 */
export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    error: 'Route not found',
    message: `Cannot ${req.method} ${req.path}`,
    timestamp: new Date().toISOString(),
  });
};

/**
 * Async error wrapper to catch async errors in route handlers
 */
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};