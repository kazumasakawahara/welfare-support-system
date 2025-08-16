import './setup';
import request from 'supertest';
import express from 'express';
import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import authRoutes from '../routes/auth';

// テスト用のExpressアプリ
const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);

const prisma = new PrismaClient();

// テストデータ
const testUser = {
  username: 'testuser',
  email: 'test@example.com',
  password: 'TestPass123!',
  firstName: '太郎',
  lastName: '田中',
  role: 'SUPPORTER'
};

const testAdmin = {
  username: 'admin',
  email: 'admin@example.com',
  password: 'AdminPass123!',
  firstName: '花子',
  lastName: '管理',
  role: UserRole.ADMIN
};

describe('認証API', () => {
  beforeAll(async () => {
    // テスト用データベースのクリーンアップ
    await prisma.auditLog.deleteMany();
    await prisma.user.deleteMany();
    
    // 管理者ユーザーを作成
    const hashedPassword = await bcrypt.hash(testAdmin.password, 12);
    await prisma.user.create({
      data: {
        ...testAdmin,
        password: hashedPassword
      }
    });
  });

  afterAll(async () => {
    // テストデータのクリーンアップ
    await prisma.auditLog.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('正常なユーザー登録ができること', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send(testUser)
        .expect(201);

      expect(response.body.message).toBe('ユーザー登録が完了しました');
      expect(response.body.user).toHaveProperty('id');
      expect(response.body.user.username).toBe(testUser.username);
      expect(response.body.user.email).toBe(testUser.email);
      expect(response.body.user).not.toHaveProperty('password');
    });

    it('重複するユーザー名での登録が拒否されること', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send(testUser)
        .expect(409);

      expect(response.body.error).toBe('User Already Exists');
    });

    it('無効なパスワードでの登録が拒否されること', async () => {
      const invalidUser = {
        ...testUser,
        username: 'testuser2',
        email: 'test2@example.com',
        password: 'weak'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(invalidUser)
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
    });

    it('必須フィールドが不足している場合に拒否されること', async () => {
      const incompleteUser = {
        username: 'testuser3',
        password: 'TestPass123!'
        // email, firstName, lastName が不足
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(incompleteUser)
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
    });
  });

  describe('POST /api/auth/login', () => {
    it('正常なログインができること', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          username: testUser.username,
          password: testUser.password
        })
        .expect(200);

      expect(response.body.message).toBe('ログインしました');
      expect(response.body).toHaveProperty('token');
      expect(response.body.user.username).toBe(testUser.username);
      expect(response.body.user).not.toHaveProperty('password');
      expect(response.body.user).toHaveProperty('permissions');
    });

    it('存在しないユーザーでのログインが拒否されること', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'nonexistent',
          password: 'password'
        })
        .expect(401);

      expect(response.body.error).toBe('Invalid Credentials');
    });

    it('間違ったパスワードでのログインが拒否されること', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          username: testUser.username,
          password: 'wrongpassword'
        })
        .expect(401);

      expect(response.body.error).toBe('Invalid Credentials');
    });

    it('非アクティブユーザーのログインが拒否されること', async () => {
      // ユーザーを非アクティブにする
      await prisma.user.update({
        where: { username: testUser.username },
        data: { isActive: false }
      });

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          username: testUser.username,
          password: testUser.password
        })
        .expect(401);

      expect(response.body.error).toBe('Account Disabled');

      // ユーザーを再度アクティブにする
      await prisma.user.update({
        where: { username: testUser.username },
        data: { isActive: true }
      });
    });
  });

  describe('GET /api/auth/me', () => {
    let authToken: string;

    beforeAll(async () => {
      // ログインしてトークンを取得
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          username: testUser.username,
          password: testUser.password
        });
      
      authToken = loginResponse.body.token;
    });

    it('認証されたユーザーの情報が取得できること', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.user.username).toBe(testUser.username);
      expect(response.body.user).toHaveProperty('permissions');
      expect(response.body.user).not.toHaveProperty('password');
    });

    it('認証トークンなしでアクセスが拒否されること', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
    });

    it('無効なトークンでアクセスが拒否されること', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body.error).toBe('Invalid Token');
    });
  });

  describe('POST /api/auth/logout', () => {
    let authToken: string;

    beforeAll(async () => {
      // ログインしてトークンを取得
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          username: testUser.username,
          password: testUser.password
        });
      
      authToken = loginResponse.body.token;
    });

    it('認証されたユーザーがログアウトできること', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.message).toBe('ログアウトしました');
    });

    it('認証トークンなしでログアウトが拒否されること', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
    });
  });

  describe('PUT /api/auth/change-password', () => {
    let authToken: string;

    beforeAll(async () => {
      // ログインしてトークンを取得
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          username: testUser.username,
          password: testUser.password
        });
      
      authToken = loginResponse.body.token;
    });

    it('正常なパスワード変更ができること', async () => {
      const newPassword = 'NewTestPass123!';
      
      const response = await request(app)
        .put('/api/auth/change-password')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          currentPassword: testUser.password,
          newPassword: newPassword
        })
        .expect(200);

      expect(response.body.message).toBe('パスワードを変更しました');

      // 新しいパスワードでログインできることを確認
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          username: testUser.username,
          password: newPassword
        })
        .expect(200);

      expect(loginResponse.body).toHaveProperty('token');

      // パスワードを元に戻す
      await request(app)
        .put('/api/auth/change-password')
        .set('Authorization', `Bearer ${loginResponse.body.token}`)
        .send({
          currentPassword: newPassword,
          newPassword: testUser.password
        })
        .expect(200);
    });

    it('間違った現在のパスワードでの変更が拒否されること', async () => {
      const response = await request(app)
        .put('/api/auth/change-password')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          currentPassword: 'wrongpassword',
          newPassword: 'NewTestPass123!'
        })
        .expect(400);

      expect(response.body.error).toBe('Invalid Current Password');
    });

    it('弱いパスワードへの変更が拒否されること', async () => {
      const response = await request(app)
        .put('/api/auth/change-password')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          currentPassword: testUser.password,
          newPassword: 'weak'
        })
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
    });

    it('認証トークンなしでパスワード変更が拒否されること', async () => {
      const response = await request(app)
        .put('/api/auth/change-password')
        .send({
          currentPassword: testUser.password,
          newPassword: 'NewTestPass123!'
        })
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
    });
  });

  describe('権限とロール', () => {
    it('ADMINロールが適切な権限を持つこと', async () => {
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          username: testAdmin.username,
          password: testAdmin.password
        });

      const permissions = loginResponse.body.user.permissions;
      expect(permissions).toContain('users:create');
      expect(permissions).toContain('users:delete');
      expect(permissions).toContain('audit:read');
    });

    it('SUPPORTERロールが適切な権限を持つこと', async () => {
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          username: testUser.username,
          password: testUser.password
        });

      const permissions = loginResponse.body.user.permissions;
      expect(permissions).toContain('clients:create');
      expect(permissions).toContain('records:create');
      expect(permissions).not.toContain('users:delete');
      expect(permissions).not.toContain('audit:read');
    });
  });
});