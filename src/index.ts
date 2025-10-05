import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createServer } from 'http';
import { env } from './config/env';
import { logger, requestLogger } from './config/logger';
import { connectDatabase, connectRedis } from './config/database';
import { initializeWebSocket } from './services/websocketService';
import { basicRateLimit } from './middleware/rateLimiter';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import routes from './routes';

// Create Express app
const app = express();
const server = createServer(app);

// Initialize WebSocket
const websocketService = initializeWebSocket(server);

// Security middleware
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// CORS configuration
app.use(cors({
  origin: env.CORS_ORIGIN,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging
app.use(requestLogger);

// Rate limiting
app.use(basicRateLimit);

// Trust proxy (for accurate IP addresses behind load balancers)
app.set('trust proxy', 1);

// API routes
app.use('/v1', routes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'AI Inventory Management System API',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString(),
    endpoints: {
      health: '/v1/health',
      auth: '/v1/auth',
      products: '/v1/products',
      sales: '/v1/sales',
      analytics: '/v1/analytics',
      alerts: '/v1/alerts',
      categories: '/v1/categories',
      suppliers: '/v1/suppliers',
    },
    websocket: {
      url: `ws://localhost:${env.PORT}`,
      events: [
        'stock_updated',
        'alert_created',
        'sale_recorded',
        'product_updated',
      ],
    },
  });
});

// 404 handler
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// Start server
const startServer = async () => {
  try {
    // Connect to databases
    await connectDatabase();
    await connectRedis();

    // Start HTTP server
    server.listen(env.PORT, () => {
      logger.info(`🚀 Server running on port ${env.PORT}`);
      logger.info(`📊 Environment: ${env.NODE_ENV}`);
      logger.info(`🔗 API URL: http://localhost:${env.PORT}/v1`);
      logger.info(`🔌 WebSocket URL: ws://localhost:${env.PORT}`);
      logger.info(`📖 API Documentation: http://localhost:${env.PORT}`);
      
      // Log WebSocket stats periodically
      setInterval(() => {
        const stats = websocketService.getStats();
        if (stats.totalConnections > 0) {
          logger.info('WebSocket Stats:', stats);
        }
      }, 60000); // Every minute
    });

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

// Start the server
startServer();