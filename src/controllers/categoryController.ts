import { Response } from 'express';
import { CategoryService } from '../services/categoryService';
import { AuthenticatedRequest } from '../types';
import { sendDirectResponse, sendApiError } from '../utils/apiResponse';
import { asyncHandler } from '../middleware/errorHandler';

const categoryService = new CategoryService();

/**
 * Get all categories
 * GET /categories
 */
export const getCategories = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const categories = await categoryService.getCategories(req.user.storeId);

  return sendDirectResponse(res, { categories });
});

/**
 * Create new category
 * POST /categories
 */
export const createCategory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const { name, description } = req.body;
  const category = await categoryService.createCategory(req.user.storeId, name, description);

  return sendDirectResponse(res, { category, message: "Category created successfully" }, 201);
});

/**
 * Update category
 * PUT /categories/:id
 */
export const updateCategory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const categoryId = parseInt(req.params.id as string);
  const { name, description } = req.body;

  const category = await categoryService.updateCategory(categoryId, req.user.storeId, name, description);

  return sendDirectResponse(res, { category, message: "Category updated successfully" });
});

/**
 * Delete category
 * DELETE /categories/:id
 */
export const deleteCategory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const categoryId = parseInt(req.params.id as string);
  const result = await categoryService.deleteCategory(categoryId, req.user.storeId);

  return sendDirectResponse(res, { message: "Category deleted successfully" });
});