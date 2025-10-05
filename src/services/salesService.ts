import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { 
  SaleCreateRequest, 
  SalesFilters,
  PaginationParams,
  PaginatedResponse,
  NotFoundError,
  ValidationError
} from '../types';
import { calculatePagination, getPaginationOffset } from '../utils/response';
import { logger } from '../config/logger';

export class SalesService {
  /**
   * Record a new sale
   */
  async recordSale(storeId: number, saleData: SaleCreateRequest, userId: number) {
    const { items, notes } = saleData;

    // Validate all products exist and have sufficient stock
    const productIds = items.map(item => item.productId);
    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        storeId,
        isActive: true,
      },
    });

    if (products.length !== productIds.length) {
      throw new ValidationError('One or more products not found');
    }

    // Check stock availability
    const stockChecks = items.map(item => {
      const product = products.find(p => p.id === item.productId);
      if (!product) {
        throw new ValidationError(`Product ${item.productId} not found`);
      }
      if (product.currentStock < item.quantity) {
        throw new ValidationError(
          `Insufficient stock for ${product.name}. Available: ${product.currentStock}, Requested: ${item.quantity}`
        );
      }
      return { product, item };
    });

    // Record sale in transaction
    const result = await prisma.$transaction(async (tx) => {
      const sales = [];
      const stockUpdates = [];
      const stockMovements = [];

      for (const { product, item } of stockChecks) {
        const totalAmount = item.quantity * item.unitPrice;

        // Create sale record
        const sale = await tx.sale.create({
          data: {
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalAmount,
            storeId,
            userId,
          },
        });

        sales.push(sale);

        // Update product stock
        const newStock = product.currentStock - item.quantity;
        await tx.product.update({
          where: { id: item.productId },
          data: {
            currentStock: newStock,
            updatedAt: new Date(),
          },
        });

        stockUpdates.push({
          productId: item.productId,
          previousStock: product.currentStock,
          newStock,
        });

        // Create stock movement record
        const movement = await tx.stockMovement.create({
          data: {
            productId: item.productId,
            movementType: 'out',
            quantity: item.quantity,
            previousStock: product.currentStock,
            newStock,
            referenceId: sale.id,
            referenceType: 'sale',
            notes: notes || 'Sale transaction',
            userId,
            storeId,
          },
        });

        stockMovements.push(movement);
      }

      return { sales, stockUpdates, stockMovements };
    });

    // Calculate totals
    const totalAmount = result.sales.reduce((sum, sale) => sum + Number(sale.totalAmount), 0);
    const itemCount = result.sales.length;

    logger.info('Sale recorded', {
      saleIds: result.sales.map(s => s.id),
      totalAmount,
      itemCount,
      storeId,
      userId,
    });

    // Check for low stock alerts after sale
    const alertsGenerated = await this.checkLowStockAlerts(storeId, result.stockUpdates);

    return {
      sale: {
        id: result.sales[0]?.id, // Primary sale ID
        totalAmount,
        itemCount,
        saleDate: result.sales[0]?.saleDate.toISOString(),
      },
      stockUpdates: result.stockUpdates,
      alertsGenerated,
    };
  }

  /**
   * Get sales history with filtering
   */
  async getSalesHistory(
    storeId: number,
    filters: SalesFilters,
    pagination: PaginationParams
  ): Promise<PaginatedResponse<any>> {
    const { startDate, endDate, productId, userId } = filters;
    const { page, limit } = pagination;

    // Build where clause
    const where: Prisma.SaleWhereInput = {
      storeId,
    };

    if (startDate || endDate) {
      where.saleDate = {};
      if (startDate) {
        where.saleDate.gte = new Date(startDate);
      }
      if (endDate) {
        where.saleDate.lte = new Date(endDate);
      }
    }

    if (productId) {
      where.productId = productId;
    }

    if (userId) {
      where.userId = userId;
    }

    // Get total count
    const total = await prisma.sale.count({ where });

    // Get sales
    const sales = await prisma.sale.findMany({
      where,
      include: {
        product: {
          select: { id: true, name: true, sku: true },
        },
        user: {
          select: { id: true, name: true },
        },
      },
      orderBy: { saleDate: 'desc' },
      skip: getPaginationOffset(page, limit),
      take: limit,
    });

    // Transform data
    const transformedSales = sales.map(sale => ({
      id: sale.id,
      productId: sale.productId,
      productName: sale.product.name,
      quantity: sale.quantity,
      unitPrice: Number(sale.unitPrice),
      totalAmount: Number(sale.totalAmount),
      user: sale.user,
      saleDate: sale.saleDate.toISOString(),
    }));

    // Calculate summary
    const summary = await this.calculateSalesSummary(storeId, filters);

    return {
      data: transformedSales,
      pagination: calculatePagination(page, limit, total),
      summary,
    };
  }

  /**
   * Calculate sales summary for given filters
   */
  private async calculateSalesSummary(storeId: number, filters: SalesFilters) {
    const { startDate, endDate, productId, userId } = filters;

    const where: Prisma.SaleWhereInput = {
      storeId,
    };

    if (startDate || endDate) {
      where.saleDate = {};
      if (startDate) {
        where.saleDate.gte = new Date(startDate);
      }
      if (endDate) {
        where.saleDate.lte = new Date(endDate);
      }
    }

    if (productId) {
      where.productId = productId;
    }

    if (userId) {
      where.userId = userId;
    }

    const result = await prisma.sale.aggregate({
      where,
      _count: { id: true },
      _sum: { totalAmount: true },
    });

    const totalSales = result._count.id || 0;
    const totalRevenue = Number(result._sum.totalAmount) || 0;
    const averageOrderValue = totalSales > 0 ? totalRevenue / totalSales : 0;

    return {
      totalSales,
      totalRevenue,
      averageOrderValue,
    };
  }

  /**
   * Check for low stock alerts after stock changes
   */
  private async checkLowStockAlerts(storeId: number, stockUpdates: any[]) {
    const alerts = [];

    for (const update of stockUpdates) {
      const product = await prisma.product.findUnique({
        where: { id: update.productId },
        select: { id: true, name: true, sku: true, currentStock: true, minStock: true },
      });

      if (!product) continue;

      let alertType: 'critical' | 'warning' | null = null;
      let title = '';
      let message = '';

      if (product.currentStock <= 0) {
        alertType = 'critical';
        title = 'Out of Stock';
        message = `${product.name} (${product.sku}) is out of stock`;
      } else if (product.currentStock <= product.minStock) {
        alertType = 'warning';
        title = 'Low Stock';
        message = `${product.name} (${product.sku}) is running low. Current stock: ${product.currentStock}`;
      }

      if (alertType) {
        // Check if similar alert already exists
        const existingAlert = await prisma.alert.findFirst({
          where: {
            productId: product.id,
            type: alertType,
            isRead: false,
            isDismissed: false,
            createdAt: {
              gte: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
            },
          },
        });

        if (!existingAlert) {
          const alert = await prisma.alert.create({
            data: {
              type: alertType,
              title,
              message,
              productId: product.id,
              storeId,
            },
          });

          alerts.push({
            type: alertType,
            productId: product.id,
            message,
          });

          logger.info('Stock alert created', {
            alertId: alert.id,
            productId: product.id,
            type: alertType,
            currentStock: product.currentStock,
            minStock: product.minStock,
          });
        }
      }
    }

    return alerts;
  }

  /**
   * Get top selling products
   */
  async getTopSellers(storeId: number, limit: number = 10, days: number = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const topSellers = await prisma.sale.groupBy({
      by: ['productId'],
      where: {
        storeId,
        saleDate: {
          gte: startDate,
        },
      },
      _sum: {
        quantity: true,
        totalAmount: true,
      },
      orderBy: {
        _sum: {
          quantity: 'desc',
        },
      },
      take: limit,
    });

    // Get product details
    const productIds = topSellers.map(item => item.productId);
    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
      },
      select: { id: true, name: true, sku: true },
    });

    return topSellers.map(item => {
      const product = products.find(p => p.id === item.productId);
      return {
        productId: item.productId,
        name: product?.name || 'Unknown Product',
        quantity: item._sum.quantity || 0,
        revenue: Number(item._sum.totalAmount) || 0,
        growth: 0, // TODO: Calculate growth compared to previous period
      };
    });
  }

  /**
   * Get least selling products
   */
  async getLeastSellers(storeId: number, limit: number = 10, days: number = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const leastSellers = await prisma.sale.groupBy({
      by: ['productId'],
      where: {
        storeId,
        saleDate: {
          gte: startDate,
        },
      },
      _sum: {
        quantity: true,
        totalAmount: true,
      },
      orderBy: {
        _sum: {
          quantity: 'asc',
        },
      },
      take: limit,
    });

    // Get product details
    const productIds = leastSellers.map(item => item.productId);
    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
      },
      select: { id: true, name: true, sku: true },
    });

    return leastSellers.map(item => {
      const product = products.find(p => p.id === item.productId);
      return {
        productId: item.productId,
        name: product?.name || 'Unknown Product',
        quantity: item._sum.quantity || 0,
        revenue: Number(item._sum.totalAmount) || 0,
      };
    });
  }

  /**
   * Get sales trend data
   */
  async getSalesTrend(storeId: number, days: number = 7) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const salesByDay = await prisma.$queryRaw<Array<{
      date: string;
      sales: bigint;
      revenue: number;
    }>>`
      SELECT 
        DATE(sale_date) as date,
        COUNT(*) as sales,
        SUM(total_amount) as revenue
      FROM sales 
      WHERE store_id = ${storeId} 
        AND sale_date >= ${startDate}
      GROUP BY DATE(sale_date)
      ORDER BY date ASC
    `;

    return salesByDay.map(item => ({
      date: item.date,
      sales: Number(item.sales),
      revenue: Number(item.revenue),
    }));
  }
}