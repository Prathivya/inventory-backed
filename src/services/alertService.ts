import { Prisma, AlertType } from '@prisma/client';
import { prisma } from '../config/database';
import { 
  AlertFilters,
  PaginationParams,
  PaginatedResponse,
  NotFoundError
} from '../types';
import { calculatePagination, getPaginationOffset } from '../utils/response';
import { logger } from '../config/logger';

export class AlertService {
  /**
   * Get alerts with filtering and pagination
   */
  async getAlerts(
    storeId: number,
    filters: AlertFilters,
    pagination: PaginationParams
  ): Promise<PaginatedResponse<any>> {
    const { type, isRead, productId } = filters;
    const { page, limit } = pagination;

    // Build where clause
    const where: Prisma.AlertWhereInput = {
      storeId,
      isDismissed: false,
    };

    if (type) {
      where.type = type;
    }

    if (typeof isRead === 'boolean') {
      where.isRead = isRead;
    }

    if (productId) {
      where.productId = productId;
    }

    // Get total count
    const total = await prisma.alert.count({ where });

    // Get alerts
    const alerts = await prisma.alert.findMany({
      where,
      include: {
        product: {
          select: { id: true, name: true, sku: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: getPaginationOffset(page, limit),
      take: limit,
    });

    // Transform data
    const transformedAlerts = alerts.map(alert => ({
      id: alert.id,
      type: alert.type,
      title: alert.title,
      message: alert.message,
      productId: alert.productId,
      productName: alert.product?.name,
      isRead: alert.isRead,
      createdAt: alert.createdAt.toISOString(),
      readAt: alert.readAt?.toISOString() || null,
    }));

    // Get summary
    const summary = await this.getAlertsSummary(storeId);

    return {
      data: transformedAlerts,
      pagination: calculatePagination(page, limit, total),
      summary,
    };
  }

  /**
   * Get alerts summary
   */
  async getAlertsSummary(storeId: number) {
    const [total, unread, critical, warning, info] = await Promise.all([
      prisma.alert.count({
        where: { storeId, isDismissed: false },
      }),
      prisma.alert.count({
        where: { storeId, isDismissed: false, isRead: false },
      }),
      prisma.alert.count({
        where: { storeId, isDismissed: false, type: 'critical' },
      }),
      prisma.alert.count({
        where: { storeId, isDismissed: false, type: 'warning' },
      }),
      prisma.alert.count({
        where: { storeId, isDismissed: false, type: 'info' },
      }),
    ]);

    return {
      total,
      unread,
      critical,
      warning,
      info,
    };
  }

  /**
   * Mark alert as read
   */
  async markAlertAsRead(alertId: number, storeId: number) {
    const alert = await prisma.alert.findFirst({
      where: {
        id: alertId,
        storeId,
        isDismissed: false,
      },
    });

    if (!alert) {
      throw new NotFoundError('Alert not found');
    }

    if (alert.isRead) {
      return {
        alertId,
        readAt: alert.readAt?.toISOString(),
      };
    }

    const updatedAlert = await prisma.alert.update({
      where: { id: alertId },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    logger.info('Alert marked as read', {
      alertId,
      storeId,
    });

    return {
      alertId,
      readAt: updatedAlert.readAt?.toISOString(),
    };
  }

  /**
   * Mark all alerts as read
   */
  async markAllAlertsAsRead(storeId: number) {
    const result = await prisma.alert.updateMany({
      where: {
        storeId,
        isDismissed: false,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    logger.info('All alerts marked as read', {
      storeId,
      count: result.count,
    });

    return {
      count: result.count,
    };
  }

  /**
   * Dismiss alert
   */
  async dismissAlert(alertId: number, storeId: number) {
    const alert = await prisma.alert.findFirst({
      where: {
        id: alertId,
        storeId,
        isDismissed: false,
      },
    });

    if (!alert) {
      throw new NotFoundError('Alert not found');
    }

    await prisma.alert.update({
      where: { id: alertId },
      data: {
        isDismissed: true,
        dismissedAt: new Date(),
      },
    });

    logger.info('Alert dismissed', {
      alertId,
      storeId,
    });

    return { alertId };
  }

  /**
   * Create alert
   */
  async createAlert(
    storeId: number,
    type: AlertType,
    title: string,
    message: string,
    productId?: number
  ) {
    // Check if similar alert already exists for the product
    if (productId) {
      const existingAlert = await prisma.alert.findFirst({
        where: {
          storeId,
          productId,
          type,
          isRead: false,
          isDismissed: false,
          createdAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
          },
        },
      });

      if (existingAlert) {
        return existingAlert;
      }
    }

    const alert = await prisma.alert.create({
      data: {
        type,
        title,
        message,
        productId,
        storeId,
      },
      include: {
        product: {
          select: { id: true, name: true, sku: true },
        },
      },
    });

    logger.info('Alert created', {
      alertId: alert.id,
      type,
      productId,
      storeId,
    });

    return alert;
  }

  /**
   * Check and create stock alerts for all products
   */
  async checkStockAlerts(storeId: number) {
    const products = await prisma.product.findMany({
      where: {
        storeId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        sku: true,
        currentStock: true,
        minStock: true,
      },
    });

    const alertsCreated = [];

    for (const product of products) {
      let alertType: AlertType | null = null;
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
        const alert = await this.createAlert(storeId, alertType, title, message, product.id);
        if (alert) {
          alertsCreated.push(alert);
        }
      }
    }

    return alertsCreated;
  }

  /**
   * Check for expiring products
   */
  async checkExpiryAlerts(storeId: number) {
    const now = new Date();
    const warningDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days from now
    const criticalDate = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000); // 3 days from now

    const expiringProducts = await prisma.product.findMany({
      where: {
        storeId,
        isActive: true,
        expiryDate: {
          lte: warningDate,
          gte: now,
        },
        currentStock: {
          gt: 0,
        },
      },
      select: {
        id: true,
        name: true,
        sku: true,
        expiryDate: true,
        currentStock: true,
      },
    });

    const alertsCreated = [];

    for (const product of expiringProducts) {
      if (!product.expiryDate) continue;

      const daysUntilExpiry = Math.ceil(
        (product.expiryDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
      );

      let alertType: AlertType;
      let title: string;
      let message: string;

      if (daysUntilExpiry <= 3) {
        alertType = 'critical';
        title = 'Product Expiring Soon';
        message = `${product.name} (${product.sku}) expires in ${daysUntilExpiry} day(s). Stock: ${product.currentStock}`;
      } else {
        alertType = 'warning';
        title = 'Product Expiring';
        message = `${product.name} (${product.sku}) expires in ${daysUntilExpiry} day(s). Stock: ${product.currentStock}`;
      }

      const alert = await this.createAlert(storeId, alertType, title, message, product.id);
      if (alert) {
        alertsCreated.push(alert);
      }
    }

    return alertsCreated;
  }

  /**
   * Get critical alerts (unread critical and warning alerts)
   */
  async getCriticalAlerts(storeId: number) {
    const alerts = await prisma.alert.findMany({
      where: {
        storeId,
        isDismissed: false,
        isRead: false,
        type: {
          in: ['critical', 'warning'],
        },
      },
      include: {
        product: {
          select: { id: true, name: true, sku: true },
        },
      },
      orderBy: [
        { type: 'desc' }, // Critical first
        { createdAt: 'desc' },
      ],
      take: 10,
    });

    return alerts.map(alert => ({
      id: alert.id,
      type: alert.type,
      title: alert.title,
      message: alert.message,
      productId: alert.productId,
      productName: alert.product?.name,
      createdAt: alert.createdAt.toISOString(),
    }));
  }

  /**
   * Clean up old dismissed alerts
   */
  async cleanupOldAlerts(storeId: number, daysOld: number = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const result = await prisma.alert.deleteMany({
      where: {
        storeId,
        isDismissed: true,
        dismissedAt: {
          lt: cutoffDate,
        },
      },
    });

    if (result.count > 0) {
      logger.info('Cleaned up old alerts', {
        storeId,
        count: result.count,
        cutoffDate,
      });
    }

    return result.count;
  }
}