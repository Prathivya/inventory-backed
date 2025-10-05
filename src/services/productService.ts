import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { 
  ProductCreateRequest, 
  ProductUpdateRequest, 
  ProductFilters,
  PaginationParams,
  PaginatedResponse,
  NotFoundError,
  ValidationError,
  StockAdjustmentRequest
} from '../types';
import { calculatePagination, getPaginationOffset } from '../utils/response';
import { logger } from '../config/logger';

export class ProductService {
  /**
   * Get paginated list of products with filtering
   */
  async getProducts(
    storeId: number,
    filters: ProductFilters,
    pagination: PaginationParams
  ): Promise<PaginatedResponse<any>> {
    const { search, category, stockStatus, sortBy, sortOrder } = filters;
    const { page, limit } = pagination;

    // Build where clause
    const where: Prisma.ProductWhereInput = {
      storeId,
      isActive: true,
    };

    // Search filter
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Category filter
    if (category) {
      where.category = {
        name: { equals: category, mode: 'insensitive' },
      };
    }

    // Stock status filter - simplified for now
    if (stockStatus && stockStatus !== 'all') {
      switch (stockStatus) {
        case 'low':
          // This would need a more complex query in production
          break;
        case 'out':
          where.currentStock = { lte: 0 };
          break;
        case 'normal':
          where.currentStock = { gt: 0 };
          break;
      }
    }

    // Build order by clause
    const orderBy: Prisma.ProductOrderByWithRelationInput = {};
    switch (sortBy) {
      case 'name':
        orderBy.name = sortOrder;
        break;
      case 'stock':
        orderBy.currentStock = sortOrder;
        break;
      case 'price':
        orderBy.price = sortOrder;
        break;
      case 'updated':
        orderBy.updatedAt = sortOrder;
        break;
      default:
        orderBy.name = 'asc';
    }

    // Get total count
    const total = await prisma.product.count({ where });

    // Get products
    const products = await prisma.product.findMany({
      where,
      include: {
        category: {
          select: { id: true, name: true },
        },
        supplier: {
          select: { id: true, name: true },
        },
      },
      orderBy,
      skip: getPaginationOffset(page, limit),
      take: limit,
    });

    // Transform data
    const transformedProducts = products.map(product => ({
      id: product.id,
      sku: product.sku,
      name: product.name,
      category: product.category.name,
      currentStock: product.currentStock,
      maxStock: product.maxStock,
      minStock: product.minStock,
      price: Number(product.price),
      cost: Number(product.cost),
      supplier: product.supplier.name,
      image: product.imageUrl,
      description: product.description,
      expiryDate: product.expiryDate?.toISOString().split('T')[0],
      storeId: product.storeId,
      lastUpdated: product.updatedAt.toISOString(),
    }));

    return {
      data: transformedProducts,
      pagination: calculatePagination(page, limit, total),
    };
  }

  /**
   * Get product by ID with detailed information
   */
  async getProductById(productId: number, storeId: number) {
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        storeId,
        isActive: true,
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
        supplier: {
          select: { id: true, name: true, contactPerson: true, email: true, phone: true },
        },
        stockMovements: {
          select: {
            id: true,
            movementType: true,
            quantity: true,
            previousStock: true,
            newStock: true,
            notes: true,
            createdAt: true,
            user: {
              select: { id: true, name: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        sales: {
          select: {
            id: true,
            quantity: true,
            unitPrice: true,
            totalAmount: true,
            saleDate: true,
          },
          orderBy: { saleDate: 'desc' },
          take: 10,
        },
      },
    });

    if (!product) {
      throw new NotFoundError('Product not found');
    }

    // Calculate stock history
    const stockHistory = product.stockMovements.map(movement => ({
      date: movement.createdAt.toISOString().split('T')[0],
      stock: movement.newStock,
      movement: movement.movementType,
      quantity: movement.quantity,
    }));

    // Calculate sales history
    const salesHistory = product.sales.map(sale => ({
      date: sale.saleDate.toISOString().split('T')[0],
      quantity: sale.quantity,
      revenue: Number(sale.totalAmount),
    }));

    return {
      id: product.id,
      sku: product.sku,
      name: product.name,
      description: product.description,
      category: product.category,
      currentStock: product.currentStock,
      maxStock: product.maxStock,
      minStock: product.minStock,
      price: Number(product.price),
      cost: Number(product.cost),
      supplier: product.supplier,
      image: product.imageUrl,
      expiryDate: product.expiryDate?.toISOString().split('T')[0],
      storeId: product.storeId,
      stockHistory,
      salesHistory,
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    };
  }

  /**
   * Create new product
   */
  async createProduct(storeId: number, productData: ProductCreateRequest, userId: number) {
    const {
      sku,
      name,
      description,
      categoryId,
      maxStock,
      minStock,
      price,
      cost,
      supplierId,
      expiryDate,
      initialStock = 0,
    } = productData;

    // Check if SKU already exists
    const existingProduct = await prisma.product.findFirst({
      where: { sku },
    });

    if (existingProduct) {
      throw new ValidationError('SKU already exists');
    }

    // Verify category and supplier belong to the store
    const [category, supplier] = await Promise.all([
      prisma.category.findFirst({
        where: { id: categoryId, storeId },
      }),
      prisma.supplier.findFirst({
        where: { id: supplierId, storeId },
      }),
    ]);

    if (!category) {
      throw new ValidationError('Invalid category ID');
    }

    if (!supplier) {
      throw new ValidationError('Invalid supplier ID');
    }

    // Create product in transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create product
      const product = await tx.product.create({
        data: {
          sku,
          name,
          description,
          categoryId,
          currentStock: initialStock,
          maxStock,
          minStock,
          price,
          cost,
          supplierId,
          expiryDate: expiryDate ? new Date(expiryDate) : null,
          storeId,
        },
      });

      // Create initial stock movement if there's initial stock
      if (initialStock > 0) {
        await tx.stockMovement.create({
          data: {
            productId: product.id,
            movementType: 'in',
            quantity: initialStock,
            previousStock: 0,
            newStock: initialStock,
            referenceType: 'initial',
            notes: 'Initial stock',
            userId,
            storeId,
          },
        });
      }

      return product;
    });

    logger.info('Product created', {
      productId: result.id,
      sku: result.sku,
      storeId,
      userId,
    });

    return {
      id: result.id,
      sku: result.sku,
      name: result.name,
      currentStock: result.currentStock,
      createdAt: result.createdAt.toISOString(),
    };
  }

  /**
   * Update existing product
   */
  async updateProduct(
    productId: number,
    storeId: number,
    updateData: ProductUpdateRequest,
    userId: number
  ) {
    // Check if product exists and belongs to store
    const existingProduct = await prisma.product.findFirst({
      where: {
        id: productId,
        storeId,
        isActive: true,
      },
    });

    if (!existingProduct) {
      throw new NotFoundError('Product not found');
    }

    // Verify category and supplier if provided
    if (updateData.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: updateData.categoryId, storeId },
      });
      if (!category) {
        throw new ValidationError('Invalid category ID');
      }
    }

    if (updateData.supplierId) {
      const supplier = await prisma.supplier.findFirst({
        where: { id: updateData.supplierId, storeId },
      });
      if (!supplier) {
        throw new ValidationError('Invalid supplier ID');
      }
    }

    // Update product
    const updatedProduct = await prisma.product.update({
      where: { id: productId },
      data: {
        ...updateData,
        expiryDate: updateData.expiryDate ? new Date(updateData.expiryDate) : undefined,
        updatedAt: new Date(),
      },
    });

    // Track which fields were updated
    const updatedFields = Object.keys(updateData);

    logger.info('Product updated', {
      productId,
      updatedFields,
      storeId,
      userId,
    });

    return {
      id: updatedProduct.id,
      updatedFields,
      updatedAt: updatedProduct.updatedAt.toISOString(),
    };
  }

  /**
   * Soft delete product
   */
  async deleteProduct(productId: number, storeId: number, userId: number) {
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        storeId,
        isActive: true,
      },
    });

    if (!product) {
      throw new NotFoundError('Product not found');
    }

    await prisma.product.update({
      where: { id: productId },
      data: {
        isActive: false,
        updatedAt: new Date(),
      },
    });

    logger.info('Product deleted', {
      productId,
      sku: product.sku,
      storeId,
      userId,
    });

    return { productId };
  }

  /**
   * Adjust product stock
   */
  async adjustStock(
    productId: number,
    storeId: number,
    adjustmentData: StockAdjustmentRequest,
    userId: number
  ) {
    const { adjustment, reason, notes } = adjustmentData;

    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        storeId,
        isActive: true,
      },
    });

    if (!product) {
      throw new NotFoundError('Product not found');
    }

    const newStock = product.currentStock + adjustment;

    if (newStock < 0) {
      throw new ValidationError('Insufficient stock for adjustment');
    }

    // Update stock in transaction
    const result = await prisma.$transaction(async (tx) => {
      // Update product stock
      const updatedProduct = await tx.product.update({
        where: { id: productId },
        data: {
          currentStock: newStock,
          updatedAt: new Date(),
        },
      });

      // Create stock movement record
      const movement = await tx.stockMovement.create({
        data: {
          productId,
          movementType: adjustment > 0 ? 'in' : adjustment < 0 ? 'out' : 'adjustment',
          quantity: Math.abs(adjustment),
          previousStock: product.currentStock,
          newStock,
          referenceType: 'adjustment',
          notes: `${reason}${notes ? ` - ${notes}` : ''}`,
          userId,
          storeId,
        },
      });

      return { updatedProduct, movement };
    });

    logger.info('Stock adjusted', {
      productId,
      adjustment,
      previousStock: product.currentStock,
      newStock,
      reason,
      userId,
    });

    return {
      previousStock: product.currentStock,
      newStock,
      adjustment,
      movementId: result.movement.id,
    };
  }

  /**
   * Get stock movement history for a product
   */
  async getStockHistory(
    productId: number,
    storeId: number,
    filters: { startDate?: string; endDate?: string },
    pagination: PaginationParams
  ) {
    const { startDate, endDate } = filters;
    const { page, limit } = pagination;

    // Verify product exists and belongs to store
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        storeId,
        isActive: true,
      },
    });

    if (!product) {
      throw new NotFoundError('Product not found');
    }

    // Build where clause
    const where: Prisma.StockMovementWhereInput = {
      productId,
      storeId,
    };

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        where.createdAt.lte = new Date(endDate);
      }
    }

    // Get total count
    const total = await prisma.stockMovement.count({ where });

    // Get movements
    const movements = await prisma.stockMovement.findMany({
      where,
      include: {
        user: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: getPaginationOffset(page, limit),
      take: limit,
    });

    const transformedMovements = movements.map(movement => ({
      id: movement.id,
      type: movement.movementType,
      quantity: movement.quantity,
      previousStock: movement.previousStock,
      newStock: movement.newStock,
      reason: movement.referenceType || 'unknown',
      notes: movement.notes,
      user: movement.user,
      createdAt: movement.createdAt.toISOString(),
    }));

    return {
      data: transformedMovements,
      pagination: calculatePagination(page, limit, total),
    };
  }

  /**
   * Get filter options for products
   */
  async getFilterOptions(storeId: number) {
    const [categories, suppliers] = await Promise.all([
      prisma.category.findMany({
        where: { storeId },
        select: { name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.supplier.findMany({
        where: { storeId, isActive: true },
        select: { name: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    return {
      categories: categories.map(c => c.name),
      suppliers: suppliers.map(s => s.name),
    };
  }
}