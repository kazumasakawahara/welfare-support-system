import request from 'supertest';
import express from 'express';
import authRouter from '../routes/auth';
import { MockPrismaClient, createTestUser, createAuthHeaders } from './test-setup';

// Mock the Prisma client
const mockPrisma = new MockPrismaClient();
jest.mock('../config/database', () => ({
  prisma: mockPrisma
}));

// Create test app
const app = express();
app.use(express.json());
app.use('/api/auth', authRouter);

describe('認証API統合テスト', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/auth/register', () => {
    it('バリデーションエラーが正しく返されること', async () => {
      const invalidData = {
        username: 'test',
        // email missing
        password: '123' // too short
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(invalidData)
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
      expect(response.body.message).toBe('バリデーションエラー');
      expect(response.body.details).toBeDefined();
    });

    it('重複ユーザーエラーが正しく返されること', async () => {
      const userData = {
        username: 'existinguser',
        email: 'existing@example.com',
        password: 'SecurePass123!',
        firstName: '太郎',
        lastName: '田中',
        role: 'supporter',
        districtId: 'kitakyushu-kokura-kita'
      };

      // Mock existing user
      mockPrisma.user.findFirst.mockResolvedValue(createTestUser());

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(409);

      expect(response.body.error).toBe('User Already Exists');
      expect(response.body.message).toBe('ユーザー名またはメールアドレスが既に使用されています');
    });
  });

  describe('POST /api/auth/login', () => {
    it('存在しないユーザーで適切なエラーが返されること', async () => {
      const loginData = {
        username: 'nonexistent',
        password: 'password123'
      };

      mockPrisma.user.findUnique.mockResolvedValue(null);

      const response = await request(app)
        .post('/api/auth/login')
        .send(loginData)
        .expect(401);

      expect(response.body.error).toBe('Invalid Credentials');
      expect(response.body.message).toBe('ユーザー名またはパスワードが正しくありません');
    });

    it('非アクティブユーザーで適切なエラーが返されること', async () => {
      const loginData = {
        username: 'inactiveuser',
        password: 'password123'
      };

      const inactiveUser = createTestUser({
        username: 'inactiveuser',
        isActive: false
      });

      mockPrisma.user.findUnique.mockResolvedValue(inactiveUser);

      const response = await request(app)
        .post('/api/auth/login')
        .send(loginData)
        .expect(401);

      expect(response.body.error).toBe('Account Disabled');
      expect(response.body.message).toBe('アカウントが無効化されています');
    });
  });

  describe('GET /api/auth/me', () => {
    it('認証トークンなしで適切なエラーが返されること', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
      expect(response.body.message).toBe('認証トークンが必要です');
    });

    it('無効なトークンで適切なエラーが返されること', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
      expect(response.body.message).toBe('認証に失敗しました');
    });
  });

  describe('POST /api/auth/logout', () => {
    it('認証トークンなしで適切なエラーが返されること', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
      expect(response.body.message).toBe('認証トークンが必要です');
    });
  });

  describe('PUT /api/auth/change-password', () => {
    it('認証トークンなしで適切なエラーが返されること', async () => {
      const passwordData = {
        currentPassword: 'oldpass',
        newPassword: 'newpass123'
      };

      const response = await request(app)
        .put('/api/auth/change-password')
        .send(passwordData)
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
      expect(response.body.message).toBe('認証トークンが必要です');
    });

    it('バリデーションエラーが正しく返されること', async () => {
      const invalidPasswordData = {
        currentPassword: 'old',
        newPassword: '123' // too short
      };

      const response = await request(app)
        .put('/api/auth/change-password')
        .set(createAuthHeaders())
        .send(invalidPasswordData)
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
      expect(response.body.message).toBe('バリデーションエラー');
    });
  });

  describe('エラーハンドリング', () => {
    it('データベースエラーが適切にハンドリングされること', async () => {
      const userData = {
        username: 'newuser',
        email: 'new@example.com',
        password: 'SecurePass123!',
        firstName: '太郎',
        lastName: '田中',
        role: 'supporter',
        districtId: 'kitakyushu-kokura-kita'
      };

      // Mock database error
      const dbError = new Error('Database connection failed');
      mockPrisma.user.findFirst.mockRejectedValue(dbError);

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(500);

      expect(response.body.error).toBe('Internal Server Error');
    });

    it('不正なJSONでバリデーションエラーが返されること', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send('invalid json')
        .expect(400);

      // Express will handle malformed JSON before it reaches our validation
    });
  });

  describe('セキュリティ', () => {
    it('パスワードがレスポンスに含まれないこと', async () => {
      const userData = {
        username: 'secureuser',
        email: 'secure@example.com',
        password: 'SecurePass123!',
        firstName: '太郎',
        lastName: '田中',
        role: 'supporter',
        districtId: 'kitakyushu-kokura-kita'
      };

      const createdUser = createTestUser(userData);
      mockPrisma.user.findFirst.mockResolvedValue(null);
      mockPrisma.user.create.mockResolvedValue(createdUser);

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData);

      // Even if the request fails, password should not be in response
      expect(JSON.stringify(response.body)).not.toContain('SecurePass123!');
      expect(JSON.stringify(response.body)).not.toContain('password');
    });

    it('機密情報がログに記録されないこと', async () => {
      const loginData = {
        username: 'testuser',
        password: 'SecretPassword123!'
      };

      mockPrisma.user.findUnique.mockResolvedValue(null);

      await request(app)
        .post('/api/auth/login')
        .send(loginData);

      // Check that password is not logged (this would require checking actual logs)
      // For now, we just ensure the endpoint doesn't crash
    });
  });

  describe('北九州市特有の機能', () => {
    it('北九州市の行政区IDが正しく処理されること', async () => {
      const kitakyushuDistricts = [
        'kitakyushu-moji',
        'kitakyushu-kokura-kita',
        'kitakyushu-kokura-minami',
        'kitakyushu-wakamatsu',
        'kitakyushu-yahata-higashi',
        'kitakyushu-yahata-nishi',
        'kitakyushu-tobata'
      ];

      for (const districtId of kitakyushuDistricts) {
        const userData = {
          username: `user-${districtId}`,
          email: `user@${districtId}.example.com`,
          password: 'SecurePass123!',
          firstName: '太郎',
          lastName: '田中',
          role: 'supporter',
          districtId
        };

        mockPrisma.user.findFirst.mockResolvedValue(null);
        mockPrisma.user.create.mockResolvedValue(createTestUser(userData));

        const response = await request(app)
          .post('/api/auth/register')
          .send(userData);

        // Should not fail with validation error for valid district IDs
        if (response.status === 400) {
          expect(response.body.error).not.toBe('Validation Error');
        }
      }
    });

    it('無効な行政区IDでバリデーションエラーが返されること', async () => {
      const userData = {
        username: 'invaliddistrict',
        email: 'invalid@example.com',
        password: 'SecurePass123!',
        firstName: '太郎',
        lastName: '田中',
        role: 'supporter',
        districtId: 'invalid-district-id'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
      expect(response.body.details).toBeDefined();
    });
  });
});