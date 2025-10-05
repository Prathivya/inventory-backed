import { Response } from 'express';
import { SupplierService } from '../services/supplierService';
import { AuthenticatedRequest } from '../types';
import { sendDirectResponse, sendApiError } from '../utils/apiResponse';
import { asyncHandler } from '../middleware/errorHandler';

const supplierService = new SupplierService();

/**
 * Get all suppliers
 * GET /suppliers
 */
export const getSuppliers = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const suppliers = await supplierService.getSuppliers(req.user.storeId);

  return sendDirectResponse(res, { suppliers });
});

/**
 * Get supplier by ID
 * GET /suppliers/:id
 */
export const getSupplierById = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const supplierId = parseInt(req.params.id as string);
  const supplier = await supplierService.getSupplierById(supplierId, req.user.storeId);

  return sendDirectResponse(res, { supplier });
});

/**
 * Create new supplier
 * POST /suppliers
 */
export const createSupplier = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const supplier = await supplierService.createSupplier(req.user.storeId, req.body);

  return sendDirectResponse(res, { supplier, message: "Supplier created successfully" }, 201);
});

/**
 * Update supplier
 * PUT /suppliers/:id
 */
export const updateSupplier = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const supplierId = parseInt(req.params.id as string);
  const supplier = await supplierService.updateSupplier(supplierId, req.user.storeId, req.body);

  return sendDirectResponse(res, { supplier, message: "Supplier updated successfully" });
});

/**
 * Delete supplier
 * DELETE /suppliers/:id
 */
export const deleteSupplier = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const supplierId = parseInt(req.params.id as string);
  const result = await supplierService.deleteSupplier(supplierId, req.user.storeId);

  return sendDirectResponse(res, { message: "Supplier deleted successfully" });
});