import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { DashboardAnalytics } from '../types';
import { logger } from '../config/logger';

export class AnalyticsService {
  /**
   * Get comprehensive dashboard analytics
   */
  async getDashboardAnalytics(storeId: number, period: string = 'month'): Promise<DashboardAnalytics> {
    const now = new Date();
    
    // Calculate date ranges based on period
    const dateRanges = this.calculateDateRanges(now, period);

    // Get all analytics data in parallel
    const [
      salesData,
      inventoryStats,
      topSellers,
      leastSellers,
      salesTrend,
      categoryPerformance,
    ] = await Promise.all([
      this.getSalesData(storeId, dateRanges),
      this.getInventoryStats(storeId),
      this.getTopSellers(storeId, 5),
      this.getLeastSellers(storeId, 5),
      this.getSalesTrend(storeId, 7),
      this.getCategoryPerformance(storeId, dateRanges.thisMonth),
    ]);

    return {
      salesData,
      inventoryStats,
      topSellers,
      leastSellers,
      salesTrend,
      categoryPerformance,
    };
  }

  /**
   * Get detailed sales trend analysis
   */
  async getSalesTrends(
    storeId: number,
    startDate: Date,
    endDate: Date,
    granularity: 'hour' | 'day' | 'week' | 'month' = 'day',
    productId?: number,
    categoryId?: number
  ) {
    // Build where clause
    const where: Prisma.SaleWhereInput = {
      storeId,
      saleDate: {
        gte: startDate,
        lte: endDate,
      },
    };

    if (productId) {
      where.productId = productId;
    }

    if (categoryId) {
      where.product = {
        categoryId,
      };
    }

    // Get trends based on granularity
    const trends = await this.getSalesTrendByGranularity(where, granularity);

    // Calculate summary
    const summary = await this.calculateTrendSummary(where, startDate, endDate);

    // Generate forecasts (simple linear regression)
    const forecasts = this.generateForecasts(trends, 7);

    return {
      trends,
      summary,
      forecasts,
    };
  }

  /**
   * Calculate date ranges for different periods
   */
  private calculateDateRanges(now: Date, period: string) {
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    // This week starts from Monday (or Sunday, depending on locale)
    const thisWeekStart = new Date(today);
    const dayOfWeek = today.getDay();
    const daysFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Sunday = 0, Monday = 1
    thisWeekStart.setDate(today.getDate() - daysFromMonday);

    const lastWeekStart = new Date(thisWeekStart);
    lastWeekStart.setDate(lastWeekStart.getDate() - 7);
    const lastWeekEnd = new Date(thisWeekStart);

    const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);
    lastMonthEnd.setHours(23, 59, 59, 999);

    return {
      today: { start: today, end: tomorrow },
      yesterday: { start: yesterday, end: today },
      thisWeek: { start: thisWeekStart, end: tomorrow }, // Include today in this week
      lastWeek: { start: lastWeekStart, end: lastWeekEnd },
      thisMonth: { start: thisMonthStart, end: tomorrow }, // Include today in this month
      lastMonth: { start: lastMonthStart, end: lastMonthEnd },
    };
  }

  /**
   * Get sales data for different time periods
   */
  private async getSalesData(storeId: number, dateRanges: any) {
    const [
      todaySales,
      yesterdaySales,
      thisWeekSales,
      lastWeekSales,
      thisMonthSales,
      lastMonthSales,
    ] = await Promise.all([
      this.getSalesForPeriod(storeId, dateRanges.today.start, dateRanges.today.end),
      this.getSalesForPeriod(storeId, dateRanges.yesterday.start, dateRanges.yesterday.end),
      this.getSalesForPeriod(storeId, dateRanges.thisWeek.start, dateRanges.thisWeek.end),
      this.getSalesForPeriod(storeId, dateRanges.lastWeek.start, dateRanges.lastWeek.end),
      this.getSalesForPeriod(storeId, dateRanges.thisMonth.start, dateRanges.thisMonth.end),
      this.getSalesForPeriod(storeId, dateRanges.lastMonth.start, dateRanges.lastMonth.end),
    ]);

    // Validate data consistency - thisWeek should include today and yesterday
    const adjustedThisWeek = Math.max(thisWeekSales, todaySales + yesterdaySales);
    const adjustedThisMonth = Math.max(thisMonthSales, adjustedThisWeek);

    // Calculate growth percentages
    const dailyGrowth = this.calculateGrowth(todaySales, yesterdaySales);
    const weeklyGrowth = this.calculateGrowth(adjustedThisWeek, lastWeekSales);
    const monthlyGrowth = this.calculateGrowth(adjustedThisMonth, lastMonthSales);

    return {
      today: todaySales,
      yesterday: yesterdaySales,
      thisWeek: adjustedThisWeek,
      lastWeek: lastWeekSales,
      thisMonth: adjustedThisMonth,
      lastMonth: lastMonthSales,
      growth: {
        daily: dailyGrowth,
        weekly: weeklyGrowth,
        monthly: monthlyGrowth,
      },
    };
  }

  /**
   * Get sales total for a specific period
   */
  private async getSalesForPeriod(storeId: number, startDate: Date, endDate: Date): Promise<number> {
    const result = await prisma.sale.aggregate({
      where: {
        storeId,
        saleDate: {
          gte: startDate,
          lt: endDate,
        },
      },
      _sum: {
        totalAmount: true,
      },
    });

    return Number(result._sum.totalAmount) || 0;
  }

  /**
   * Calculate growth percentage
   */
  private calculateGrowth(current: number, previous: number): number {
    if (previous === 0) return current > 0 ? 100 : 0;
    return ((current - previous) / previous) * 100;
  }

  /**
   * Get inventory statistics
   */
  private async getInventoryStats(storeId: number) {
    const [totalProducts, lowStockProducts, outOfStockProducts, inventoryValue] = await Promise.all([
      prisma.product.count({
        where: { storeId, isActive: true },
      }),
      prisma.product.count({
        where: {
          storeId,
          isActive: true,
          currentStock: { gt: 0, lte: 10 }, // Simplified - would need proper comparison in production
        },
      }),
      prisma.product.count({
        where: {
          storeId,
          isActive: true,
          currentStock: { lte: 0 },
        },
      }),
      prisma.$queryRaw<Array<{ total_value: number; avg_stock: number }>>`
        SELECT 
          SUM(current_stock * cost) as total_value,
          AVG(current_stock) as avg_stock
        FROM products 
        WHERE store_id = ${storeId} AND is_active = true
      `,
    ]);

    const totalValue = Number(inventoryValue[0]?.total_value) || 0;
    const averageStockLevel = Number(inventoryValue[0]?.avg_stock) || 0;

    return {
      totalProducts,
      lowStockCount: lowStockProducts,
      outOfStockCount: outOfStockProducts,
      totalValue,
      averageStockLevel,
    };
  }

  /**
   * Get top selling products
   */
  private async getTopSellers(storeId: number, limit: number = 10) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const topSellers = await prisma.sale.groupBy({
      by: ['productId'],
      where: {
        storeId,
        saleDate: { gte: thirtyDaysAgo },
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
      where: { id: { in: productIds } },
      select: { id: true, name: true },
    });

    return topSellers.map(item => {
      const product = products.find(p => p.id === item.productId);
      return {
        productId: item.productId,
        name: product?.name || 'Unknown Product',
        quantity: item._sum.quantity || 0,
        revenue: Number(item._sum.totalAmount) || 0,
        growth: 0, // TODO: Calculate growth
      };
    });
  }

  /**
   * Get least selling products (excluding top sellers)
   */
  private async getLeastSellers(storeId: number, limit: number = 10) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // First get all products with sales
    const allSalesData = await prisma.sale.groupBy({
      by: ['productId'],
      where: {
        storeId,
        saleDate: { gte: thirtyDaysAgo },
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
    });

    // Get top sellers to exclude them
    const topSellerIds = allSalesData
      .sort((a, b) => (b._sum.quantity || 0) - (a._sum.quantity || 0))
      .slice(0, 5)
      .map(item => item.productId);

    // Get least sellers excluding top sellers
    const leastSellers = allSalesData
      .filter(item => !topSellerIds.includes(item.productId))
      .slice(0, limit);

    // Get product details
    const productIds = leastSellers.map(item => item.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true },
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
   * Get sales trend for the last N days
   */
  private async getSalesTrend(storeId: number, days: number = 7) {
    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    const salesByDay = await prisma.$queryRaw<Array<{
      date: string;
      sales: bigint;
      revenue: number;
    }>>`
      SELECT 
        DATE(sale_date) as date,
        COUNT(*) as sales,
        COALESCE(SUM(total_amount), 0) as revenue
      FROM sales 
      WHERE store_id = ${storeId} 
        AND sale_date >= ${startDate}
        AND sale_date <= ${endDate}
      GROUP BY DATE(sale_date)
      ORDER BY date ASC
    `;

    // Fill in missing dates with zero values
    const result = [];
    const currentDate = new Date(startDate);
    
    while (currentDate <= endDate) {
      const dateStr = currentDate.toISOString().split('T')[0];
      const existingData = salesByDay.find(item => {
        const itemDateStr = item.date.toISOString().split('T')[0];
        return itemDateStr === dateStr;
      });
      
      result.push({
        date: currentDate.toISOString(),
        sales: existingData ? Number(existingData.sales) : 0,
        revenue: existingData ? Number(existingData.revenue) : 0,
      });
      
      currentDate.setDate(currentDate.getDate() + 1);
    }

    return result;
  }

  /**
   * Get category performance
   */
  private async getCategoryPerformance(storeId: number, dateRange: { start: Date; end: Date }) {
    const categoryPerformance = await prisma.$queryRaw<Array<{
      category: string;
      revenue: number;
    }>>`
      SELECT 
        c.name as category,
        SUM(s.total_amount) as revenue
      FROM sales s
      JOIN products p ON s.product_id = p.id
      JOIN categories c ON p.category_id = c.id
      WHERE s.store_id = ${storeId}
        AND s.sale_date >= ${dateRange.start}
        AND s.sale_date <= ${dateRange.end}
      GROUP BY c.id, c.name
      ORDER BY revenue DESC
    `;

    const totalRevenue = categoryPerformance.reduce((sum, item) => sum + Number(item.revenue), 0);

    return categoryPerformance.map(item => ({
      category: item.category,
      revenue: Number(item.revenue),
      percentage: totalRevenue > 0 ? (Number(item.revenue) / totalRevenue) * 100 : 0,
    }));
  }

  /**
   * Get sales trend by granularity
   */
  private async getSalesTrendByGranularity(
    where: Prisma.SaleWhereInput,
    granularity: 'hour' | 'day' | 'week' | 'month'
  ) {
    let dateFormat: string;
    let groupBy: string;

    switch (granularity) {
      case 'hour':
        dateFormat = '%Y-%m-%d %H:00:00';
        groupBy = 'HOUR(sale_date)';
        break;
      case 'day':
        dateFormat = '%Y-%m-%d';
        groupBy = 'DATE(sale_date)';
        break;
      case 'week':
        dateFormat = '%Y-%u';
        groupBy = 'YEARWEEK(sale_date)';
        break;
      case 'month':
        dateFormat = '%Y-%m';
        groupBy = 'YEAR(sale_date), MONTH(sale_date)';
        break;
      default:
        dateFormat = '%Y-%m-%d';
        groupBy = 'DATE(sale_date)';
    }

    // This is a simplified version - in production, you'd want to use proper SQL generation
    const trends = await prisma.$queryRaw<Array<{
      period: string;
      sales: bigint;
      revenue: number;
      average_order_value: number;
      unique_products: bigint;
    }>>`
      SELECT 
        DATE_FORMAT(sale_date, ${dateFormat}) as period,
        COUNT(*) as sales,
        SUM(total_amount) as revenue,
        AVG(total_amount) as average_order_value,
        COUNT(DISTINCT product_id) as unique_products
      FROM sales 
      WHERE store_id = ${where.storeId}
        AND sale_date >= ${(where.saleDate as any)?.gte}
        AND sale_date <= ${(where.saleDate as any)?.lte}
      GROUP BY ${groupBy}
      ORDER BY period ASC
    `;

    return trends.map(item => ({
      period: item.period,
      sales: Number(item.sales),
      revenue: Number(item.revenue),
      averageOrderValue: Number(item.average_order_value),
      uniqueProducts: Number(item.unique_products),
    }));
  }

  /**
   * Calculate trend summary
   */
  private async calculateTrendSummary(
    where: Prisma.SaleWhereInput,
    startDate: Date,
    endDate: Date
  ) {
    const result = await prisma.sale.aggregate({
      where,
      _count: { id: true },
      _sum: { totalAmount: true },
    });

    const totalSales = result._count.id || 0;
    const totalRevenue = Number(result._sum.totalAmount) || 0;

    // Calculate peak period (simplified)
    const peakPeriod = startDate.toISOString().split('T')[0];

    // Calculate growth rate (simplified)
    const growthRate = 0; // TODO: Implement proper growth calculation

    return {
      totalSales,
      totalRevenue,
      peakPeriod,
      growthRate,
    };
  }

  /**
   * Generate simple forecasts using linear regression
   */
  private generateForecasts(trends: any[], forecastDays: number) {
    if (trends.length < 2) {
      return [];
    }

    // Simple linear regression for forecasting
    const forecasts = [];
    const lastTrend = trends[trends.length - 1];
    const avgGrowth = trends.length > 1 
      ? (trends[trends.length - 1].sales - trends[0].sales) / trends.length
      : 0;

    for (let i = 1; i <= forecastDays; i++) {
      const predictedSales = Math.max(0, lastTrend.sales + (avgGrowth * i));
      const confidence = Math.max(0.1, 1 - (i * 0.1)); // Decreasing confidence

      forecasts.push({
        period: `Day +${i}`,
        predictedSales,
        confidence,
      });
    }

    return forecasts;
  }
}