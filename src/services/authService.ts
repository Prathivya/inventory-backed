import { prisma } from '../config/database';
import { 
  hashPassword, 
  comparePassword, 
  generateAccessToken, 
  generateRefreshToken, 
  verifyRefreshToken,
  generateTokenId,
  getTokenExpiryDate
} from '../utils/auth';
import { env } from '../config/env';
import { LoginRequest, LoginResponse, TokenPair, UnauthorizedError, NotFoundError } from '../types';
import { logger } from '../config/logger';

export class AuthService {
  /**
   * Authenticate user and return tokens
   */
  async login(loginData: LoginRequest): Promise<LoginResponse> {
    const { email, password } = loginData;

    // Find user with store information
    const user = await prisma.user.findFirst({
      where: {
        email: email.toLowerCase(),
        isActive: true,
      },
      include: {
        store: {
          select: {
            id: true,
            name: true,
            isActive: true,
          },
        },
      },
    });

    if (!user || !user.store?.isActive) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Generate tokens
    const tokenId = generateTokenId();
    const accessToken = generateAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      storeId: user.storeId,
    });
    const refreshToken = generateRefreshToken({
      sub: user.id,
      tokenId,
    });

    // Store refresh token in database
    const expiresAt = getTokenExpiryDate(env.JWT_REFRESH_EXPIRES_IN);
    await prisma.userSession.create({
      data: {
        userId: user.id,
        refreshToken,
        expiresAt,
      },
    });

    logger.info('User logged in successfully', {
      userId: user.id,
      email: user.email,
      storeId: user.storeId,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        storeName: user.store.name,
        storeId: user.storeId,
      },
      tokens: {
        accessToken,
        refreshToken,
      },
    };
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(refreshToken: string): Promise<TokenPair> {
    try {
      // Verify refresh token
      const payload = verifyRefreshToken(refreshToken);

      // Find the session in database
      const session = await prisma.userSession.findFirst({
        where: {
          refreshToken,
          expiresAt: {
            gt: new Date(),
          },
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              role: true,
              storeId: true,
              isActive: true,
            },
          },
        },
      });

      if (!session || !session.user.isActive) {
        throw new UnauthorizedError('Invalid refresh token');
      }

      // Generate new tokens
      const newTokenId = generateTokenId();
      const newAccessToken = generateAccessToken({
        sub: session.user.id,
        email: session.user.email,
        role: session.user.role,
        storeId: session.user.storeId,
      });
      const newRefreshToken = generateRefreshToken({
        sub: session.user.id,
        tokenId: newTokenId,
      });

      // Update session with new refresh token
      const newExpiresAt = getTokenExpiryDate(env.JWT_REFRESH_EXPIRES_IN);
      await prisma.userSession.update({
        where: { id: session.id },
        data: {
          refreshToken: newRefreshToken,
          expiresAt: newExpiresAt,
          lastUsedAt: new Date(),
        },
      });

      logger.info('Token refreshed successfully', {
        userId: session.user.id,
        sessionId: session.id,
      });

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      };
    } catch (error) {
      logger.warn('Token refresh failed', { error: (error as Error).message });
      throw new UnauthorizedError('Invalid refresh token');
    }
  }

  /**
   * Logout user by invalidating refresh token
   */
  async logout(refreshToken: string): Promise<void> {
    try {
      // Find and delete the session
      const session = await prisma.userSession.findFirst({
        where: { refreshToken },
      });

      if (session) {
        await prisma.userSession.delete({
          where: { id: session.id },
        });

        logger.info('User logged out successfully', {
          userId: session.userId,
          sessionId: session.id,
        });
      }
    } catch (error) {
      logger.error('Logout error:', error);
      // Don't throw error for logout - it should always succeed
    }
  }

  /**
   * Logout user from all devices
   */
  async logoutAll(userId: number): Promise<void> {
    try {
      await prisma.userSession.deleteMany({
        where: { userId },
      });

      logger.info('User logged out from all devices', { userId });
    } catch (error) {
      logger.error('Logout all error:', error);
      throw error;
    }
  }

  /**
   * Clean up expired sessions
   */
  async cleanupExpiredSessions(): Promise<void> {
    try {
      const result = await prisma.userSession.deleteMany({
        where: {
          expiresAt: {
            lt: new Date(),
          },
        },
      });

      if (result.count > 0) {
        logger.info('Cleaned up expired sessions', { count: result.count });
      }
    } catch (error) {
      logger.error('Session cleanup error:', error);
    }
  }

  /**
   * Get user sessions
   */
  async getUserSessions(userId: number) {
    return prisma.userSession.findMany({
      where: {
        userId,
        expiresAt: {
          gt: new Date(),
        },
      },
      select: {
        id: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
        ipAddress: true,
        userAgent: true,
      },
      orderBy: {
        lastUsedAt: 'desc',
      },
    });
  }

  /**
   * Revoke specific session
   */
  async revokeSession(userId: number, sessionId: number): Promise<void> {
    const session = await prisma.userSession.findFirst({
      where: {
        id: sessionId,
        userId,
      },
    });

    if (!session) {
      throw new NotFoundError('Session not found');
    }

    await prisma.userSession.delete({
      where: { id: sessionId },
    });

    logger.info('Session revoked', { userId, sessionId });
  }
}