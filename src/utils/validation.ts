import { z } from 'zod';

// Common validation schemas
export const paginationSchema = z.object({
  page: z.string().optional().transform(val => val ? parseInt(val) : 1),
  limit: z.string().optional().transform(val => val ? Math.min(parseInt(val), 100) : 20),
});

export const idParamSchema = z.object({
  id: z.string().transform(val => parseInt(val)),
});

// Auth validation schemas
export const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

// Product validation schemas
export const productCreateSchema = z.object({
  sku: z.string().min(1, 'SKU is required').max(100, 'SKU too long'),
  name: z.string().min(1, 'Name is required').max(255, 'Name too long'),
  description: z.string().optional(),
  categoryId: z.number().int().positive('Invalid category ID'),
  maxStock: z.number().int().min(1, 'Max stock must be at least 1'),
  minStock: z.number().int().min(0, 'Min stock cannot be negative'),
  price: z.number().positive('Price must be positive'),
  cost: z.number().min(0, 'Cost cannot be negative'),
  supplierId: z.number().int().positive('Invalid supplier ID'),
  expiryDate: z.string().optional().refine(
    (val) => !val || !isNaN(Date.parse(val)),
    'Invalid expiry date format'
  ),
  initialStock: z.number().int().min(0, 'Initial stock cannot be negative').optional().default(0),
});

export const productUpdateSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255, 'Name too long').optional(),
  description: z.string().optional(),
  categoryId: z.number().int().positive('Invalid category ID').optional(),
  maxStock: z.number().int().min(1, 'Max stock must be at least 1').optional(),
  minStock: z.number().int().min(0, 'Min stock cannot be negative').optional(),
  price: z.number().positive('Price must be positive').optional(),
  cost: z.number().min(0, 'Cost cannot be negative').optional(),
  supplierId: z.number().int().positive('Invalid supplier ID').optional(),
  expiryDate: z.string().optional().refine(
    (val) => !val || !isNaN(Date.parse(val)),
    'Invalid expiry date format'
  ),
});

export const productFiltersSchema = z.object({
  search: z.string().optional(),
  category: z.string().optional(),
  stockStatus: z.enum(['all', 'low', 'out', 'normal']).optional().default('all'),
  sortBy: z.enum(['name', 'stock', 'price', 'updated']).optional().default('name'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
});

// Stock management validation schemas
export const stockAdjustmentSchema = z.object({
  adjustment: z.number().int().refine(val => val !== 0, 'Adjustment cannot be zero'),
  reason: z.string().min(1, 'Reason is required').max(255, 'Reason too long'),
  notes: z.string().max(500, 'Notes too long').optional(),
});

export const stockHistoryFiltersSchema = z.object({
  startDate: z.string().optional().refine(
    (val) => !val || !isNaN(Date.parse(val)),
    'Invalid start date format'
  ),
  endDate: z.string().optional().refine(
    (val) => !val || !isNaN(Date.parse(val)),
    'Invalid end date format'
  ),
});

// Sales validation schemas
export const saleItemSchema = z.object({
  productId: z.number().int().positive('Invalid product ID'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  unitPrice: z.number().positive('Unit price must be positive'),
});

export const saleCreateSchema = z.object({
  items: z.array(saleItemSchema).min(1, 'At least one item is required'),
  notes: z.string().max(500, 'Notes too long').optional(),
});

export const salesFiltersSchema = z.object({
  startDate: z.string().optional().refine(
    (val) => !val || !isNaN(Date.parse(val)),
    'Invalid start date format'
  ),
  endDate: z.string().optional().refine(
    (val) => !val || !isNaN(Date.parse(val)),
    'Invalid end date format'
  ),
  productId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  userId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
});

// Analytics validation schemas
export const dashboardAnalyticsSchema = z.object({
  period: z.enum(['today', 'week', 'month', 'year']).optional().default('month'),
});

export const salesTrendsSchema = z.object({
  startDate: z.string().refine(
    (val) => !isNaN(Date.parse(val)),
    'Invalid start date format'
  ),
  endDate: z.string().refine(
    (val) => !isNaN(Date.parse(val)),
    'Invalid end date format'
  ),
  granularity: z.enum(['hour', 'day', 'week', 'month']).optional().default('day'),
  productId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  categoryId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
});

// Alert validation schemas
export const alertFiltersSchema = z.object({
  type: z.enum(['critical', 'warning', 'info']).optional(),
  isRead: z.string().optional().transform(val => val === 'true' ? true : val === 'false' ? false : undefined),
  productId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
});

// Category validation schemas
export const categoryCreateSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name too long'),
  description: z.string().max(500, 'Description too long').optional(),
});

// Supplier validation schemas
export const supplierCreateSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255, 'Name too long'),
  contactPerson: z.string().max(255, 'Contact person name too long').optional(),
  email: z.string().email('Invalid email format').optional(),
  phone: z.string().max(20, 'Phone number too long').optional(),
  address: z.string().max(500, 'Address too long').optional(),
});

// Validation helper function
export const validateSchema = <T>(schema: z.ZodSchema<T>, data: unknown): T => {
  const result = schema.safeParse(data);
  if (!result.success) {
    const errors = result.error.errors.map(err => ({
      field: err.path.join('.'),
      message: err.message,
    }));
    throw new Error(`Validation failed: ${JSON.stringify(errors)}`);
  }
  return result.data;
};