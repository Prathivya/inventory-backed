import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { UserRole } from '@prisma/client';

export interface JWTPayload {
  sub: number; // user id
  email: string;
  role: UserRole;
  storeId: number;
  iat?: number;
  exp?: number;
}

export interface RefreshTokenPayload {
  sub: number; // user id
  tokenId: string;
  iat?: number;
  exp?: number;
}

/**
 * Hash password using bcrypt
 */
export const hashPassword = async (password: string): Promise<string> => {
  const saltRounds = 12;
  return bcrypt.hash(password, saltRounds);
};

/**
 * Compare password with hash
 */
export const comparePassword = async (password: string, hash: string): Promise<boolean> => {
  return bcrypt.compare(password, hash);
};

/**
 * Generate JWT access token
 */
export const generateAccessToken = (payload: Omit<JWTPayload, 'iat' | 'exp'>): string => {
  return jwt.sign(payload as any, env.JWT_SECRET as any, {
    expiresIn: env.JWT_EXPIRES_IN,
    issuer: 'inventory-api',
    audience: 'inventory-app',
  } as any);
};

/**
 * Generate JWT refresh token
 */
export const generateRefreshToken = (payload: Omit<RefreshTokenPayload, 'iat' | 'exp'>): string => {
  return jwt.sign(payload as any, env.JWT_REFRESH_SECRET as any, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    issuer: 'inventory-api',
    audience: 'inventory-app',
  } as any);
};

/**
 * Verify JWT access token
 */
export const verifyAccessToken = (token: string): JWTPayload => {
  try {
    return jwt.verify(token, env.JWT_SECRET, {
      issuer: 'inventory-api',
      audience: 'inventory-app',
    }) as any;
  } catch (error) {
    throw new Error('Invalid access token');
  }
};

/**
 * Verify JWT refresh token
 */
export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  try {
    return jwt.verify(token, env.JWT_REFRESH_SECRET, {
      issuer: 'inventory-api',
      audience: 'inventory-app',
    }) as any;
  } catch (error) {
    throw new Error('Invalid refresh token');
  }
};

/**
 * Generate random token ID for refresh tokens
 */
export const generateTokenId = (): string => {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
};

/**
 * Calculate token expiry date
 */
export const getTokenExpiryDate = (expiresIn: string): Date => {
  const now = new Date();
  const match = expiresIn.match(/^(\d+)([smhd])$/);
  
  if (!match) {
    throw new Error('Invalid expires in format');
  }
  
  const value = parseInt(match[1]!);
  const unit = match[2]!;
  
  switch (unit) {
    case 's':
      return new Date(now.getTime() + value * 1000);
    case 'm':
      return new Date(now.getTime() + value * 60 * 1000);
    case 'h':
      return new Date(now.getTime() + value * 60 * 60 * 1000);
    case 'd':
      return new Date(now.getTime() + value * 24 * 60 * 60 * 1000);
    default:
      throw new Error('Invalid time unit');
  }
};