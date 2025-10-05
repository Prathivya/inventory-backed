import { prisma } from '../config/database';
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays, subWeeks, subMonths } from 'date-fns';

export interface ReportSummary {
  period: string;
  startDate: string;
  endDate: string;
  totalSales: number;
  totalRevenue: number;
  totalItems: number;
  averageOrderValue: number;
  topProducts: Array<{
    id: number;
    name: string;
    sku: string;
    quantity: number;
    revenue: number;
  }>;
  salesByDay?: Array<{
    date: string;
    sales: number;
    revenue: number;
  }>;
}

export class ReportService {
  /**
   * Generate daily report for a specific date
   */
  async getDailyReport(date: Date, storeId: number): Promise<ReportSummary> {
    const startDate = startOfDay(date);
    const endDate = endOfDay(date);

    return this.generateReport('daily', startDate, endDate, storeId);
  }

  /**
   * Generate weekly report for a specific week
   */
  async getWeeklyReport(date: Date, storeId: number): Promise<ReportSummary> {
    const startDate = startOfWeek(date, { weekStartsOn: 1 }); // Monday
    const endDate = endOfWeek(date, { weekStartsOn: 1 });

    return this.generateReport('weekly', startDate, endDate, storeId);
  }

  /**
   * Generate monthly report for a specific month
   */
  async getMonthlyReport(date: Date, storeId: number): Promise<ReportSummary> {
    const startDate = startOfMonth(date);
    const endDate = endOfMonth(date);

    return this.generateReport('monthly', startDate, endDate, storeId);
  }

  /**
   * Generate comprehensive report for a date range
   */
  private async generateReport(
    period: string,
    startDate: Date,
    endDate: Date,
    storeId: number
  ): Promise<ReportSummary> {
    // Get sales data for the period
    const sales = await prisma.sale.findMany({
      where: {
        storeId,
        saleDate: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
          },
        },
      },
      orderBy: {
        saleDate: 'asc',
      },
    });

    // Calculate summary metrics
    const totalSales = sales.length;
    const totalRevenue = sales.reduce((sum, sale) => sum + Number(sale.totalAmount), 0);
    const totalItems = sales.reduce((sum, sale) => sum + sale.quantity, 0);
    const averageOrderValue = totalSales > 0 ? totalRevenue / totalSales : 0;

    // Calculate top products
    const productSales = new Map<number, {
      id: number;
      name: string;
      sku: string;
      quantity: number;
      revenue: number;
    }>();

    sales.forEach(sale => {
      const productId = sale.product.id;
      if (!productSales.has(productId)) {
        productSales.set(productId, {
          id: productId,
          name: sale.product.name,
          sku: sale.product.sku,
          quantity: 0,
          revenue: 0,
        });
      }
      const product = productSales.get(productId)!;
      product.quantity += sale.quantity;
      product.revenue += Number(sale.totalAmount);
    });

    const topProducts = Array.from(productSales.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    // Generate daily breakdown for weekly and monthly reports
    let salesByDay: Array<{ date: string; sales: number; revenue: number }> | undefined;
    
    if (period === 'weekly' || period === 'monthly') {
      const dailySales = new Map<string, { sales: number; revenue: number }>();
      
      sales.forEach(sale => {
        const dateKey = sale.saleDate.toISOString().split('T')[0];
        if (!dailySales.has(dateKey)) {
          dailySales.set(dateKey, { sales: 0, revenue: 0 });
        }
        const day = dailySales.get(dateKey)!;
        day.sales += 1;
        day.revenue += Number(sale.totalAmount);
      });

      salesByDay = Array.from(dailySales.entries())
        .map(([date, data]) => ({ date, ...data }))
        .sort((a, b) => a.date.localeCompare(b.date));
    }

    return {
      period,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      totalSales,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      totalItems,
      averageOrderValue: Math.round(averageOrderValue * 100) / 100,
      topProducts,
      salesByDay,
    };
  }

  /**
   * Get comparison report (current vs previous period)
   */
  async getComparisonReport(
    period: 'daily' | 'weekly' | 'monthly',
    date: Date,
    storeId: number
  ): Promise<{
    current: ReportSummary;
    previous: ReportSummary;
    growth: {
      salesGrowth: number;
      revenueGrowth: number;
      itemsGrowth: number;
    };
  }> {
    let currentReport: ReportSummary;
    let previousReport: ReportSummary;

    switch (period) {
      case 'daily':
        currentReport = await this.getDailyReport(date, storeId);
        previousReport = await this.getDailyReport(subDays(date, 1), storeId);
        break;
      case 'weekly':
        currentReport = await this.getWeeklyReport(date, storeId);
        previousReport = await this.getWeeklyReport(subWeeks(date, 1), storeId);
        break;
      case 'monthly':
        currentReport = await this.getMonthlyReport(date, storeId);
        previousReport = await this.getMonthlyReport(subMonths(date, 1), storeId);
        break;
    }

    // Calculate growth percentages
    const salesGrowth = previousReport.totalSales > 0 
      ? ((currentReport.totalSales - previousReport.totalSales) / previousReport.totalSales) * 100 
      : 0;
    
    const revenueGrowth = previousReport.totalRevenue > 0 
      ? ((currentReport.totalRevenue - previousReport.totalRevenue) / previousReport.totalRevenue) * 100 
      : 0;
    
    const itemsGrowth = previousReport.totalItems > 0 
      ? ((currentReport.totalItems - previousReport.totalItems) / previousReport.totalItems) * 100 
      : 0;

    return {
      current: currentReport,
      previous: previousReport,
      growth: {
        salesGrowth: Math.round(salesGrowth * 100) / 100,
        revenueGrowth: Math.round(revenueGrowth * 100) / 100,
        itemsGrowth: Math.round(itemsGrowth * 100) / 100,
      },
    };
  }
}