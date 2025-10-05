import { PrismaClient } from '@prisma/client';
import { createClient } from 'redis';
import { logger } from './logger';

// Prisma Client
export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
});

// Redis Client
export const redis = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
});

// Database connection handlers
export const connectDatabase = async (): Promise<void> => {
  try {
    await prisma.$connect();
    logger.info('✅ Connected to PostgreSQL database');
  } catch (error) {
    logger.error('❌ Failed to connect to PostgreSQL database:', error);
    process.exit(1);
  }
};

export const connectRedis = async (): Promise<void> => {
  try {
    await redis.connect();
    logger.info('✅ Connected to Redis');
  } catch (error) {
    logger.error('❌ Failed to connect to Redis:', error);
    // Redis is optional, don't exit process
  }
};

export const disconnectDatabase = async (): Promise<void> => {
  try {
    await prisma.$disconnect();
    await redis.quit();
    logger.info('✅ Disconnected from databases');
  } catch (error) {
    logger.error('❌ Error disconnecting from databases:', error);
  }
};

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('🔄 Graceful shutdown initiated...');
  await disconnectDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('🔄 Graceful shutdown initiated...');
  await disconnectDatabase();
  process.exit(0);
});