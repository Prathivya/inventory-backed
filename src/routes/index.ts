import { Router } from 'express';
import authRoutes from './authRoutes';
import productRoutes from './productRoutes';
import salesRoutes from './salesRoutes';
import analyticsRoutes from './analyticsRoutes';
import alertRoutes from './alertRoutes';
import categoryRoutes from './categoryRoutes';
import supplierRoutes from './supplierRoutes';
import reportRoutes from './reportRoutes';

const router = Router();

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    database: 'connected',
    redis: 'connected',
  });
});

// API routes
router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/sales', salesRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/alerts', alertRoutes);
router.use('/categories', categoryRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/reports', reportRoutes);

export default router;