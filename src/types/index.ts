import { Request } from 'express';
import { UserRole } from '@prisma/client';

// Extend Express Request type to include user
export interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    email: string;
    name: string;
    role: UserRole;
    storeId: number;
  };
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  timestamp: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
  summary?: any;
}

// User types
export interface UserWithStore {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  storeId: number;
  storeName: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: {
    id: number;
    email: string;
    name: string;
    role: UserRole;
    storeName: string;
    storeId: number;
  };
  tokens: {
    accessToken: string;
    refreshToken: string;
  };
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

// Product types
export interface ProductCreateRequest {
  sku: string;
  name: string;
  description?: string;
  categoryId: number;
  maxStock: number;
  minStock: number;
  price: number;
  cost: number;
  supplierId: number;
  expiryDate?: string;
  initialStock?: number;
}

export interface ProductUpdateRequest {
  name?: string;
  description?: string;
  categoryId?: number;
  maxStock?: number;
  minStock?: number;
  price?: number;
  cost?: number;
  supplierId?: number;
  expiryDate?: string;
}

export interface ProductFilters {
  search?: string;
  category?: string;
  stockStatus?: 'all' | 'low' | 'out' | 'normal';
  sortBy?: 'name' | 'stock' | 'price' | 'updated';
  sortOrder?: 'asc' | 'desc';
}

// Stock types
export interface StockAdjustmentRequest {
  adjustment: number;
  reason: string;
  notes?: string;
}

// Sales types
export interface SaleItem {
  productId: number;
  quantity: number;
  unitPrice: number;
}

export interface SaleCreateRequest {
  items: SaleItem[];
  notes?: string;
}

export interface SalesFilters {
  startDate?: string;
  endDate?: string;
  productId?: number;
  userId?: number;
}

// Analytics types
export interface DashboardAnalytics {
  salesData: {
    today: number;
    yesterday: number;
    thisWeek: number;
    lastWeek: number;
    thisMonth: number;
    lastMonth: number;
    growth: {
      daily: number;
      weekly: number;
      monthly: number;
    };
  };
  inventoryStats: {
    totalProducts: number;
    lowStockCount: number;
    outOfStockCount: number;
    totalValue: number;
    averageStockLevel: number;
  };
  topSellers: Array<{
    productId: number;
    name: string;
    quantity: number;
    revenue: number;
    growth: number;
  }>;
  leastSellers: Array<{
    productId: number;
    name: string;
    quantity: number;
    revenue: number;
  }>;
  salesTrend: Array<{
    date: string;
    sales: number;
    revenue: number;
  }>;
  categoryPerformance: Array<{
    category: string;
    revenue: number;
    percentage: number;
  }>;
}

// Alert types
export interface AlertFilters {
  type?: 'critical' | 'warning' | 'info';
  isRead?: boolean;
  productId?: number;
}

// WebSocket types
export interface WebSocketEvent {
  event: string;
  data: any;
  timestamp: string;
}

export interface StockUpdateEvent {
  productId: number;
  previousStock: number;
  newStock: number;
  change: number;
  reason: string;
  timestamp: string;
}

export interface AlertCreatedEvent {
  alert: {
    id: number;
    type: string;
    title: string;
    message: string;
    productId?: number;
    productName?: string;
    createdAt: string;
  };
}

export interface SaleRecordedEvent {
  sale: {
    id: number;
    productId: number;
    productName: string;
    quantity: number;
    totalAmount: number;
    saleDate: string;
  };
  newDailySales: number;
}

// Error types
export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number = 500, isOperational: boolean = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;

    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found') {
    super(message, 404);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(message, 403);
  }
}