import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { sendApiValidationError } from '../utils/apiResponse';
import { logger } from '../config/logger';

/**
 * Generic validation middleware factory
 */
export const validate = (schema: {
  body?: any;
  query?: any;
  params?: any;
}) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Validate request body
      if (schema.body) {
        const bodyResult = schema.body.safeParse(req.body);
        if (!bodyResult.success) {
          const errors = bodyResult.error.errors.map(err => ({
            field: err.path.join('.'),
            message: err.message,
            value: err.path.reduce((obj, key) => obj?.[key], req.body),
          }));
          
          logger.warn('Body validation failed:', { errors, body: req.body });
          sendApiValidationError(res, 'Invalid request body', { errors });
          return;
        }
        req.body = bodyResult.data;
      }
      
      // Validate query parameters
      if (schema.query) {
        const queryResult = schema.query.safeParse(req.query);
        if (!queryResult.success) {
          const errors = queryResult.error.errors.map(err => ({
            field: err.path.join('.'),
            message: err.message,
            value: err.path.join('.'),
          }));
          
          logger.warn('Query validation failed:', { errors, query: req.query });
          sendApiValidationError(res, 'Invalid query parameters', { errors });
          return;
        }
        req.query = queryResult.data;
      }
      
      // Validate path parameters
      if (schema.params) {
        const paramsResult = schema.params.safeParse(req.params);
        if (!paramsResult.success) {
          const errors = paramsResult.error.errors.map(err => ({
            field: err.path.join('.'),
            message: err.message,
            value: err.path.join('.'),
          }));
          
          logger.warn('Params validation failed:', { errors, params: req.params });
          sendApiValidationError(res, 'Invalid path parameters', { errors });
          return;
        }
        req.params = paramsResult.data;
      }
      
      next();
    } catch (error) {
      logger.error('Validation middleware error:', error);
      sendApiValidationError(res, 'Validation error occurred');
    }
  };
};

/**
 * Middleware to validate pagination parameters
 */
export const validatePagination = (req: Request, res: Response, next: NextFunction): void => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
  
  if (page < 1) {
    sendApiValidationError(res, 'Page must be greater than 0');
    return;
  }
  
  if (limit < 1) {
    sendApiValidationError(res, 'Limit must be greater than 0');
    return;
  }
  
  req.query.page = page.toString();
  req.query.limit = limit.toString();
  
  next();
};

/**
 * Middleware to validate ID parameters
 */
export const validateId = (paramName: string = 'id') => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const id = parseInt(req.params[paramName] as string);
    
    if (isNaN(id) || id < 1) {
      sendApiValidationError(res, `Invalid ${paramName} parameter`);
      return;
    }
    
    req.params[paramName] = id.toString();
    next();
  };
};

/**
 * Middleware to validate date parameters
 */
export const validateDateRange = (req: Request, res: Response, next: NextFunction): void => {
  const { startDate, endDate } = req.query;
  
  if (startDate && isNaN(Date.parse(startDate as string))) {
    sendApiValidationError(res, 'Invalid start date format');
    return;
  }
  
  if (endDate && isNaN(Date.parse(endDate as string))) {
    sendApiValidationError(res, 'Invalid end date format');
    return;
  }
  
  if (startDate && endDate) {
    const start = new Date(startDate as string);
    const end = new Date(endDate as string);
    
    if (start > end) {
      sendApiValidationError(res, 'Start date must be before end date');
      return;
    }
  }
  
  next();
};