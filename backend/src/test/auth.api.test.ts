import request from 'supertest';
import express from 'express';
import authRouter from '../routes/auth';
import { MockPrismaClient, createTestUser, createAuthHeaders } from './test-setup';
import bcrypt from 'bcryptjs';

// Create test app
const app = express();
app.use(express.json());
app.use('/api/auth', authRouter);

// Mock Prisma client
const mockPrisma = new MockPrismaClient();

describe('認証API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/auth/register', () => {
    it('正常なユーザー登録ができること', async () => {
      const userData = {
        username: 'newuser',
        email: 'newuser@example.com',
        password: 'SecurePass123!',
        role: 'supporter',
        districtId: 'kitakyushu-kokura-kita'
      };

      const createdUser = createTestUser({
        username: userData.username,
        email: userData.email,
        role: userData.role,
        districtId: userData.districtId
      });

      mockPrisma.user.findUnique.mockResolvedValue(null); // ユーザーが存在しない
      mockPrisma.user.create.mockResolvedValue(createdUser);

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('ユーザーが正常に登録されました');
      expect(response.body.data.username).toBe(userData.username);
      expect(response.body.data.email).toBe(userData.email);
      expect(response.body.data).not.toHaveProperty('password');
    });

    it('重複するユーザー名での登録が拒否されること', async () => {
      const userData = {
        username: 'existinguser',
        email: 'new@example.com',
        password: 'SecurePass123!',
        role: 'supporter',
        districtId: 'kitakyushu-kokura-kita'
      };

      const existingUser = createTestUser({ username: userData.username });
      mockPrisma.user.findUnique.mockResolvedValue(existingUser);

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(409);

      expect(response.body.error).toBe('Conflict');
      expect(response.body.message).toBe('ユーザー名またはメールアドレスが既に使用されています');
    });

    it('無効なパスワードでの登録が拒否されること', async () => {
      const userData = {
        username: 'newuser',
        email: 'newuser@example.com',
        password: '123', // 弱いパスワード
        role: 'supporter',
        districtId: 'kitakyushu-kokura-kita'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(400);

      expect(response.body.error).toBe('Bad Request');
      expect(response.body.message).toContain('パスワード');
    });

    it('必須フィールドが不足している場合に拒否されること', async () => {
      const userData = {
        username: 'newuser',
        // email が不足
        password: 'SecurePass123!',
        role: 'supporter'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(400);

      expect(response.body.error).toBe('Bad Request');
    });
  });

  describe('POST /api/auth/login', () => {
    it('正常なログインができること', async () => {
      const loginData = {
        username: 'testuser',
        password: 'correct-password'
      };

      const user = createTestUser({
        username: loginData.username,
        password: await bcrypt.hash(loginData.password, 10)
      });

      mockPrisma.user.findUnique.mockResolvedValue(user);

      const response = await request(app)
        .post('/api/auth/login')
        .send(loginData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('ログインに成功しました');
      expect(response.body.data.token).toBeDefined();
      expect(response.body.data.user.username).toBe(loginData.username);
      expect(response.body.data.user).not.toHaveProperty('password');
    });

    it('存在しないユーザーでのログインが拒否されること', async () => {
      const loginData = {
        username: 'nonexistent',
        password: 'password123'
      };

      mockPrisma.user.findUnique.mockResolvedValue(null);

      const response = await request(app)
        .post('/api/auth/login')
        .send(loginData)
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
      expect(response.body.message).toBe('ユーザー名またはパスワードが正しくありません');
    });

    it('間違ったパスワードでのログインが拒否されること', async () => {
      const loginData = {
        username: 'testuser',
        password: 'wrong-password'
      };

      const user = createTestUser({
        username: loginData.username,
        password: await bcrypt.hash('correct-password', 10)
      });

      mockPrisma.user.findUnique.mockResolvedValue(user);

      const response = await request(app)
        .post('/api/auth/login')
        .send(loginData)
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
      expect(response.body.message).toBe('ユーザー名またはパスワードが正しくありません');
    });

    it('非アクティブユーザーのログインが拒否されること', async () => {
      const loginData = {
        username: 'inactiveuser',
        password: 'correct-password'
      };

      const user = createTestUser({
        username: loginData.username,
        isActive: false,
        password: await bcrypt.hash(loginData.password, 10)
      });

      mockPrisma.user.findUnique.mockResolvedValue(user);

      const response = await request(app)
        .post('/api/auth/login')
        .send(loginData)
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
      expect(response.body.message).toBe('アカウントが無効化されています');
    });
  });

  describe('GET /api/auth/me', () => {
    it('認証されたユーザーの情報が取得できること', async () => {
      const user = createTestUser();
      mockPrisma.user.findUnique.mockResolvedValue(user);

      const response = await request(app)
        .get('/api/auth/me')
        .set(createAuthHeaders())
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.username).toBe(user.username);
      expect(response.body.data.role).toBe(user.role);
      expect(response.body.data).not.toHaveProperty('password');
    });

    it('認証トークンなしでアクセスが拒否されること', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
      expect(response.body.message).toBe('認証トークンが必要です');
    });

    it('無効なトークンでアクセスが拒否されること', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body.error).toBe('Invalid Token');
      expect(response.body.message).toBe('無効な認証トークンです');
    });
  });

  describe('POST /api/auth/logout', () => {
    it('認証されたユーザーがログアウトできること', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set(createAuthHeaders())
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('ログアウトしました');
    });

    it('認証トークンなしでログアウトが拒否されること', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
      expect(response.body.message).toBe('認証トークンが必要です');
    });
  });

  describe('PUT /api/auth/change-password', () => {
    it('正常なパスワード変更ができること', async () => {
      const passwordData = {
        currentPassword: 'correct-password',
        newPassword: 'NewSecurePass123!'
      };

      const user = createTestUser({
        password: await bcrypt.hash(passwordData.currentPassword, 10)
      });

      mockPrisma.user.findUnique.mockResolvedValue(user);
      mockPrisma.user.update.mockResolvedValue({ ...user, password: 'new-hashed-password' });

      const response = await request(app)
        .put('/api/auth/change-password')
        .set(createAuthHeaders())
        .send(passwordData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('パスワードが正常に変更されました');
    });

    it('間違った現在のパスワードでの変更が拒否されること', async () => {
      const passwordData = {
        currentPassword: 'wrong-password',
        newPassword: 'NewSecurePass123!'
      };

      const user = createTestUser({
        password: await bcrypt.hash('correct-password', 10)
      });

      mockPrisma.user.findUnique.mockResolvedValue(user);

      const response = await request(app)
        .put('/api/auth/change-password')
        .set(createAuthHeaders())
        .send(passwordData)
        .expect(400);

      expect(response.body.error).toBe('Bad Request');
      expect(response.body.message).toBe('現在のパスワードが正しくありません');
    });

    it('弱いパスワードへの変更が拒否されること', async () => {
      const passwordData = {
        currentPassword: 'correct-password',
        newPassword: '123' // 弱いパスワード
      };

      const response = await request(app)
        .put('/api/auth/change-password')
        .set(createAuthHeaders())
        .send(passwordData)
        .expect(400);

      expect(response.body.error).toBe('Bad Request');
      expect(response.body.message).toContain('パスワード');
    });

    it('認証トークンなしでパスワード変更が拒否されること', async () => {
      const passwordData = {
        currentPassword: 'correct-password',
        newPassword: 'NewSecurePass123!'
      };

      const response = await request(app)
        .put('/api/auth/change-password')
        .send(passwordData)
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
      expect(response.body.message).toBe('認証トークンが必要です');
    });
  });

  describe('権限とロール', () => {
    it('ADMINロールが適切な権限を持つこと', async () => {
      const adminUser = createTestUser({
        role: 'admin',
        permissions: [
          'user:create', 'user:read', 'user:update', 'user:delete',
          'client:create', 'client:read', 'client:update', 'client:delete',
          'record:create', 'record:read', 'record:update', 'record:delete',
          'report:create', 'report:read', 'report:export',
          'system:manage'
        ]
      });

      mockPrisma.user.findUnique.mockResolvedValue(adminUser);

      const response = await request(app)
        .get('/api/auth/me')
        .set(createAuthHeaders({ role: 'admin' }))
        .expect(200);

      expect(response.body.data.role).toBe('admin');
      expect(response.body.data.permissions).toContain('system:manage');
    });

    it('SUPPORTERロールが適切な権限を持つこと', async () => {
      const supporterUser = createTestUser({
        role: 'supporter',
        permissions: [
          'client:create', 'client:read', 'client:update',
          'record:create', 'record:read', 'record:update',
          'report:read'
        ]
      });

      mockPrisma.user.findUnique.mockResolvedValue(supporterUser);

      const response = await request(app)
        .get('/api/auth/me')
        .set(createAuthHeaders({ role: 'supporter' }))
        .expect(200);

      expect(response.body.data.role).toBe('supporter');
      expect(response.body.data.permissions).not.toContain('system:manage');
      expect(response.body.data.permissions).toContain('client:read');
    });
  });
});