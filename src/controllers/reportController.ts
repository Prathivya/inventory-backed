import { Response } from 'express';
import { ReportService } from '../services/reportService';
import { AuthenticatedRequest } from '../types';
import { sendDirectResponse, sendApiError } from '../utils/apiResponse';
import { asyncHandler } from '../middleware/errorHandler';

const reportService = new ReportService();

/**
 * Generate daily report
 * GET /reports/daily
 */
export const getDailyReport = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const date = req.query.date ? new Date(req.query.date as string) : new Date();
  
  if (isNaN(date.getTime())) {
    return sendApiError(res, 'Invalid date format', 400);
  }

  const report = await reportService.getDailyReport(date, req.user.storeId);
  
  return sendDirectResponse(res, report);
});

/**
 * Generate weekly report
 * GET /reports/weekly
 */
export const getWeeklyReport = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const date = req.query.date ? new Date(req.query.date as string) : new Date();
  
  if (isNaN(date.getTime())) {
    return sendApiError(res, 'Invalid date format', 400);
  }

  const report = await reportService.getWeeklyReport(date, req.user.storeId);
  
  return sendDirectResponse(res, report);
});

/**
 * Generate monthly report
 * GET /reports/monthly
 */
export const getMonthlyReport = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const date = req.query.date ? new Date(req.query.date as string) : new Date();
  
  if (isNaN(date.getTime())) {
    return sendApiError(res, 'Invalid date format', 400);
  }

  const report = await reportService.getMonthlyReport(date, req.user.storeId);
  
  return sendDirectResponse(res, report);
});

/**
 * Generate comparison report
 * GET /reports/comparison
 */
export const getComparisonReport = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const period = req.query.period as 'daily' | 'weekly' | 'monthly';
  const date = req.query.date ? new Date(req.query.date as string) : new Date();
  
  if (!['daily', 'weekly', 'monthly'].includes(period)) {
    return sendApiError(res, 'Invalid period. Must be daily, weekly, or monthly', 400);
  }
  
  if (isNaN(date.getTime())) {
    return sendApiError(res, 'Invalid date format', 400);
  }

  const report = await reportService.getComparisonReport(period, date, req.user.storeId);
  
  return sendDirectResponse(res, report);
});

/**
 * Generate and download report as PDF/CSV
 * GET /reports/download
 */
export const downloadReport = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return sendApiError(res, 'Authentication required', 401);
  }

  const period = req.query.period as 'daily' | 'weekly' | 'monthly';
  const format = req.query.format as 'pdf' | 'csv' || 'csv';
  const date = req.query.date ? new Date(req.query.date as string) : new Date();
  
  if (!['daily', 'weekly', 'monthly'].includes(period)) {
    return sendApiError(res, 'Invalid period. Must be daily, weekly, or monthly', 400);
  }
  
  if (!['pdf', 'csv'].includes(format)) {
    return sendApiError(res, 'Invalid format. Must be pdf or csv', 400);
  }
  
  if (isNaN(date.getTime())) {
    return sendApiError(res, 'Invalid date format', 400);
  }

  let report;
  switch (period) {
    case 'daily':
      report = await reportService.getDailyReport(date, req.user.storeId);
      break;
    case 'weekly':
      report = await reportService.getWeeklyReport(date, req.user.storeId);
      break;
    case 'monthly':
      report = await reportService.getMonthlyReport(date, req.user.storeId);
      break;
  }

  if (format === 'csv') {
    // Generate CSV content
    const csvContent = generateCSV(report);
    const filename = `${period}-report-${date.toISOString().split('T')[0]}.csv`;
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    return res.send(csvContent);
  } else {
    // For PDF, we'll return the data and let frontend handle PDF generation
    // or implement a PDF library here
    return sendDirectResponse(res, {
      ...report,
      downloadFormat: 'pdf',
      filename: `${period}-report-${date.toISOString().split('T')[0]}.pdf`
    });
  }
});

/**
 * Helper function to generate CSV content
 */
function generateCSV(report: any): string {
  const lines = [];
  
  // Header
  lines.push(`${report.period.toUpperCase()} REPORT`);
  lines.push(`Period: ${report.startDate} to ${report.endDate}`);
  lines.push('');
  
  // Summary
  lines.push('SUMMARY');
  lines.push(`Total Sales,${report.totalSales}`);
  lines.push(`Total Revenue,$${report.totalRevenue}`);
  lines.push(`Total Items,${report.totalItems}`);
  lines.push(`Average Order Value,$${report.averageOrderValue}`);
  lines.push('');
  
  // Top Products
  lines.push('TOP PRODUCTS');
  lines.push('Product Name,SKU,Quantity Sold,Revenue');
  report.topProducts.forEach((product: any) => {
    lines.push(`${product.name},${product.sku},${product.quantity},$${product.revenue}`);
  });
  
  // Daily breakdown (if available)
  if (report.salesByDay) {
    lines.push('');
    lines.push('DAILY BREAKDOWN');
    lines.push('Date,Sales Count,Revenue');
    report.salesByDay.forEach((day: any) => {
      lines.push(`${day.date},${day.sales},$${day.revenue}`);
    });
  }
  
  return lines.join('\n');
}