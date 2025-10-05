import request from 'supertest';
import express from 'express';
import { AuthService } from '../services/authService';
import authRoutes from '../routes/authRoutes';

// Create test app
const app = express();
app.use(express.json());
app.use('/auth', authRoutes);

describe('Authentication', () => {
  describe('POST /auth/login', () => {
    it('should login with valid credentials', async () => {
      // Mock the AuthService login method
      const mockLogin = jest.spyOn(AuthService.prototype, 'login').mockResolvedValue({
        user: {
          id: 1,
          email: 'test@example.com',
          name: 'Test User',
          role: 'owner',
          storeName: 'Test Store',
          storeId: 1,
        },
        tokens: {
          accessToken: 'mock-access-token',
          refreshToken: 'mock-refresh-token',
        },
      });

      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'password123',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe('test@example.com');
      expect(response.body.data.tokens.accessToken).toBe('mock-access-token');

      mockLogin.mockRestore();
    });

    it('should return 400 for invalid input', async () => {
      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'invalid-email',
          password: '',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /auth/refresh', () => {
    it('should refresh token with valid refresh token', async () => {
      const mockRefreshToken = jest.spyOn(AuthService.prototype, 'refreshToken').mockResolvedValue({
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
      });

      const response = await request(app)
        .post('/auth/refresh')
        .send({
          refreshToken: 'valid-refresh-token',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.accessToken).toBe('new-access-token');

      mockRefreshToken.mockRestore();
    });
  });
});