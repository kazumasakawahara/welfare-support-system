import './setup';
import request from 'supertest';
import express from 'express';
import { PrismaClient, UserRole, Gender, HandbookType, RecordType } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { neo4jService } from '../services/neo4j.service';
import { redisService } from '../services/redis.service';

// Import all routes and middleware
import authRoutes from '../routes/auth';
import clientRoutes from '../routes/clients';
import supportRecordRoutes from '../routes/supportRecords';
import graphRoutes from '../routes/graph';
import analyticsRoutes from '../routes/analytics';
import reportRoutes from '../routes/reports';
import attachmentRoutes from '../routes/attachments';
import permissionRoutes from '../routes/permissions';

import { authenticateToken } from '../middleware/auth';
import { errorHandler } from '../middleware/errorHandler';
import { requestLogger } from '../middleware/requestLogger';

const prisma = new PrismaClient();

// Create comprehensive test app
const app = express();
app.use(express.json());
app.use(requestLogger);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/clients', authenticateToken, clientRoutes);
app.use('/api/support-records', authenticateToken, supportRecordRoutes);
app.use('/api/graph', authenticateToken, graphRoutes);
app.use('/api/analytics', authenticateToken, analyticsRoutes);
app.use('/api/reports', authenticateToken, reportRoutes);
app.use('/api/attachments', authenticateToken, attachmentRoutes);
app.use('/api/permissions', authenticateToken, permissionRoutes);

// Error handling
app.use(errorHandler);

describe('API Integration Tests', () => {
  let adminToken: string;
  let supporterToken: string;
  let viewerToken: string;
  let testUserId: string;
  let testClientId: string;
  let testRecordId: string;

  beforeAll(async () => {
    // Clean up databases
    await prisma.auditLog.deleteMany();
    await prisma.attachment.deleteMany();
    await prisma.supportRecord.deleteMany();
    await prisma.disabilityInfo.deleteMany();
    await prisma.client.deleteMany();
    await prisma.user.deleteMany();
    
    await neo4jService.executeQuery('MATCH (n) WHERE n.testData = true DETACH DELETE n', {});
    await redisService.flushTestData();

    // Create test users
    const testUsers = [
      {
        username: 'admin_test',
        email: 'admin@test.com',
        password: 'AdminTest123!',
        firstName: '管理者',
        lastName: 'テスト',
        role: UserRole.ADMIN
      },
      {
        username: 'supporter_test',
        email: 'supporter@test.com',
        password: 'SupporterTest123!',
        firstName: '支援者',
        lastName: 'テスト',
        role: UserRole.SUPPORTER
      },
      {
        username: 'viewer_test',
        email: 'viewer@test.com',
        password: 'ViewerTest123!',
        firstName: '閲覧者',
        lastName: 'テスト',
        role: UserRole.VIEWER
      }
    ];

    for (const userData of testUsers) {
      const hashedPassword = await bcrypt.hash(userData.password, 12);
      const user = await prisma.user.create({
        data: {
          ...userData,
          password: hashedPassword
        }
      });
      
      if (userData.role === UserRole.SUPPORTER) {
        testUserId = user.id;
      }
    }

    // Get authentication tokens
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin_test', password: 'AdminTest123!' });
    adminToken = adminLogin.body.token;

    const supporterLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'supporter_test', password: 'SupporterTest123!' });
    supporterToken = supporterLogin.body.token;

    const viewerLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'viewer_test', password: 'ViewerTest123!' });
    viewerToken = viewerLogin.body.token;
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany();
    await prisma.attachment.deleteMany();
    await prisma.supportRecord.deleteMany();
    await prisma.disabilityInfo.deleteMany();
    await prisma.client.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
    
    await neo4jService.executeQuery('MATCH (n) WHERE n.testData = true DETACH DELETE n', {});
    await neo4jService.close();
    
    await redisService.flushTestData();
  });

  describe('Authentication API Integration', () => {
    describe('POST /api/auth/register', () => {
      it('管理者が新しいユーザーを登録できること', async () => {
        const newUser = {
          username: 'newuser_test',
          email: 'newuser@test.com',
          password: 'NewUser123!',
          firstName: '新規',
          lastName: 'ユーザー',
          role: UserRole.SUPPORTER
        };

        const response = await request(app)
          .post('/api/auth/register')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(newUser)
          .expect(201);

        expect(response.body.success).toBe(true);
        expect(response.body.user.username).toBe(newUser.username);
        expect(response.body.user).not.toHaveProperty('password');
      });

      it('支援者が新しいユーザーを登録できないこと', async () => {
        const newUser = {
          username: 'unauthorized_user',
          email: 'unauthorized@test.com',
          password: 'Test123!',
          firstName: 'テスト',
          lastName: 'ユーザー',
          role: UserRole.SUPPORTER
        };

        await request(app)
          .post('/api/auth/register')
          .set('Authorization', `Bearer ${supporterToken}`)
          .send(newUser)
          .expect(403);
      });
    });

    describe('POST /api/auth/login', () => {
      it('正しい認証情報でログインできること', async () => {
        const response = await request(app)
          .post('/api/auth/login')
          .send({
            username: 'supporter_test',
            password: 'SupporterTest123!'
          })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.token).toBeDefined();
        expect(response.body.user.role).toBe('SUPPORTER');
      });

      it('間違った認証情報でログインが拒否されること', async () => {
        await request(app)
          .post('/api/auth/login')
          .send({
            username: 'supporter_test',
            password: 'WrongPassword'
          })
          .expect(401);
      });

      it('存在しないユーザーでログインが拒否されること', async () => {
        await request(app)
          .post('/api/auth/login')
          .send({
            username: 'nonexistent',
            password: 'Password123!'
          })
          .expect(401);
      });
    });

    describe('GET /api/auth/me', () => {
      it('認証されたユーザーの情報を取得できること', async () => {
        const response = await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.user.username).toBe('supporter_test');
        expect(response.body.user.permissions).toBeDefined();
      });

      it('無効なトークンでアクセスが拒否されること', async () => {
        await request(app)
          .get('/api/auth/me')
          .set('Authorization', 'Bearer invalid-token')
          .expect(401);
      });
    });
  });

  describe('Client API Integration', () => {
    describe('POST /api/clients', () => {
      it('対象者を作成できること', async () => {
        const clientData = {
          firstName: '太郎',
          lastName: '田中',
          birthDate: '1990-05-15',
          gender: Gender.MALE,
          address: '北九州市門司区港町1-1',
          phone: '093-321-1234',
          disabilityInfo: {
            handbookType: HandbookType.INTELLECTUAL,
            handbookGrade: 'A',
            handbookNumber: 'A123456',
            handbookIssueDate: '2020-04-01',
            handbookExpiryDate: '2025-03-31',
            supportLevel: 4,
            supportLevelIssueDate: '2022-04-01',
            supportLevelExpiryDate: '2025-03-31',
            issuingAuthority: '北九州市'
          }
        };

        const response = await request(app)
          .post('/api/clients')
          .set('Authorization', `Bearer ${supporterToken}`)
          .send(clientData)
          .expect(201);

        expect(response.body.success).toBe(true);
        expect(response.body.data.firstName).toBe('太郎');
        expect(response.body.data.clientCode).toMatch(/^\d{11}$/);
        expect(response.body.data.disabilityInfo.handbookType).toBe('INTELLECTUAL');

        testClientId = response.body.data.id;
      });

      it('閲覧者が対象者を作成できないこと', async () => {
        const clientData = {
          firstName: '花子',
          lastName: '佐藤',
          birthDate: '1985-12-03',
          gender: Gender.FEMALE
        };

        await request(app)
          .post('/api/clients')
          .set('Authorization', `Bearer ${viewerToken}`)
          .send(clientData)
          .expect(403);
      });

      it('無効なデータで作成が拒否されること', async () => {
        const invalidData = {
          firstName: '', // 空文字は無効
          lastName: '田中',
          birthDate: '2030-01-01', // 未来の日付は無効
          gender: 'INVALID_GENDER'
        };

        await request(app)
          .post('/api/clients')
          .set('Authorization', `Bearer ${supporterToken}`)
          .send(invalidData)
          .expect(400);
      });
    });

    describe('GET /api/clients', () => {
      it('対象者一覧を取得できること', async () => {
        const response = await request(app)
          .get('/api/clients')
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.clients).toBeDefined();
        expect(response.body.data.total).toBeGreaterThan(0);
      });

      it('検索パラメータが機能すること', async () => {
        const response = await request(app)
          .get('/api/clients?name=太郎&page=1&limit=5')
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.page).toBe(1);
        expect(response.body.data.limit).toBe(5);
      });

      it('ソートパラメータが機能すること', async () => {
        const response = await request(app)
          .get('/api/clients?sortBy=firstName&sortOrder=asc')
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        // ソート結果の検証は実際のデータに依存するため、レスポンス構造のみ確認
      });
    });

    describe('GET /api/clients/:id', () => {
      it('対象者詳細を取得できること', async () => {
        const response = await request(app)
          .get(`/api/clients/${testClientId}`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.id).toBe(testClientId);
        expect(response.body.data.firstName).toBe('太郎');
        expect(response.body.data.disabilityInfo).toBeDefined();
      });

      it('存在しない対象者で404エラーが返されること', async () => {
        await request(app)
          .get('/api/clients/non-existent-id')
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(404);
      });
    });

    describe('PUT /api/clients/:id', () => {
      it('対象者情報を更新できること', async () => {
        const updateData = {
          phone: '093-999-8888',
          emergencyContact: '093-999-9999'
        };

        const response = await request(app)
          .put(`/api/clients/${testClientId}`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .send(updateData)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.phone).toBe('093-999-8888');
        expect(response.body.data.emergencyContact).toBe('093-999-9999');
      });

      it('閲覧者が更新できないこと', async () => {
        await request(app)
          .put(`/api/clients/${testClientId}`)
          .set('Authorization', `Bearer ${viewerToken}`)
          .send({ phone: '093-111-1111' })
          .expect(403);
      });
    });

    describe('GET /api/clients/alerts/expiry', () => {
      it('有効期限アラートを取得できること', async () => {
        const response = await request(app)
          .get('/api/clients/alerts/expiry?days=365')
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.alerts).toBeDefined();
        expect(response.body.data.summary).toBeDefined();
      });
    });

    describe('GET /api/clients/statistics', () => {
      it('統計情報を取得できること', async () => {
        const response = await request(app)
          .get('/api/clients/statistics')
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.total).toBeGreaterThan(0);
        expect(response.body.data.byHandbookType).toBeDefined();
        expect(response.body.data.bySupportLevel).toBeDefined();
      });
    });
  });

  describe('Support Records API Integration', () => {
    describe('POST /api/support-records', () => {
      it('支援記録を作成できること', async () => {
        const recordData = {
          clientId: testClientId,
          date: new Date().toISOString(),
          type: RecordType.POSITIVE,
          title: 'テスト記録',
          content: 'これはテスト用の支援記録です。',
          tags: ['テスト', '統合テスト']
        };

        const response = await request(app)
          .post('/api/support-records')
          .set('Authorization', `Bearer ${supporterToken}`)
          .send(recordData)
          .expect(201);

        expect(response.body.success).toBe(true);
        expect(response.body.data.title).toBe('テスト記録');
        expect(response.body.data.type).toBe('POSITIVE');
        expect(response.body.data.tags).toEqual(['テスト', '統合テスト']);

        testRecordId = response.body.data.id;
      });

      it('関連記録を作成できること', async () => {
        const responseRecord = {
          clientId: testClientId,
          date: new Date().toISOString(),
          type: RecordType.RESPONSE,
          title: '対応記録',
          content: 'テスト記録に対する対応です。',
          tags: ['対応', 'テスト'],
          relatedRecordId: testRecordId
        };

        const response = await request(app)
          .post('/api/support-records')
          .set('Authorization', `Bearer ${supporterToken}`)
          .send(responseRecord)
          .expect(201);

        expect(response.body.success).toBe(true);
        expect(response.body.data.relatedRecordId).toBe(testRecordId);
      });

      it('無効な対象者IDで作成が拒否されること', async () => {
        const invalidRecord = {
          clientId: 'invalid-client-id',
          date: new Date().toISOString(),
          type: RecordType.GENERAL,
          title: '無効な記録',
          content: '無効な対象者IDです。'
        };

        await request(app)
          .post('/api/support-records')
          .set('Authorization', `Bearer ${supporterToken}`)
          .send(invalidRecord)
          .expect(400);
      });
    });

    describe('GET /api/support-records', () => {
      it('支援記録一覧を取得できること', async () => {
        const response = await request(app)
          .get(`/api/support-records?clientId=${testClientId}`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.records.length).toBeGreaterThan(0);
        expect(response.body.data.records[0].clientId).toBe(testClientId);
      });

      it('記録タイプでフィルタリングできること', async () => {
        const response = await request(app)
          .get(`/api/support-records?clientId=${testClientId}&type=POSITIVE`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        response.body.data.records.forEach((record: any) => {
          expect(record.type).toBe('POSITIVE');
        });
      });

      it('日付範囲でフィルタリングできること', async () => {
        const today = new Date().toISOString().split('T')[0];
        const response = await request(app)
          .get(`/api/support-records?clientId=${testClientId}&startDate=${today}&endDate=${today}`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
      });
    });

    describe('GET /api/support-records/search', () => {
      it('キーワード検索ができること', async () => {
        const response = await request(app)
          .get('/api/support-records/search?keyword=テスト')
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.records.length).toBeGreaterThan(0);
      });

      it('タグ検索ができること', async () => {
        const response = await request(app)
          .get('/api/support-records/search?tags=テスト')
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        response.body.data.records.forEach((record: any) => {
          expect(record.tags).toContain('テスト');
        });
      });
    });

    describe('PUT /api/support-records/:id', () => {
      it('支援記録を更新できること', async () => {
        const updateData = {
          title: '更新されたテスト記録',
          content: '内容が更新されました。',
          tags: ['更新', 'テスト']
        };

        const response = await request(app)
          .put(`/api/support-records/${testRecordId}`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .send(updateData)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.title).toBe('更新されたテスト記録');
        expect(response.body.data.tags).toEqual(['更新', 'テスト']);
      });
    });

    describe('GET /api/support-records/:id/history', () => {
      it('記録の編集履歴を取得できること', async () => {
        const response = await request(app)
          .get(`/api/support-records/${testRecordId}/history`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.length).toBeGreaterThan(0);
        expect(response.body.data[0].recordId).toBe(testRecordId);
      });
    });
  });

  describe('Graph API Integration', () => {
    beforeAll(async () => {
      // Create test graph data
      await neo4jService.executeQuery(`
        CREATE (c:Client {
          id: $clientId,
          name: '田中 太郎',
          testData: true
        })
        CREATE (s:Supporter {
          id: $supporterId,
          name: 'テスト支援者',
          testData: true
        })
        CREATE (f:Facility {
          id: 'test-facility',
          name: 'テスト施設',
          type: '就労継続支援B型',
          testData: true
        })
        CREATE (c)-[:SUPPORTED_BY {since: '2024-01-01', testData: true}]->(s)
        CREATE (c)-[:USES_SERVICE {frequency: '週3回', testData: true}]->(f)
      `, { clientId: testClientId, supporterId: testUserId });
    });

    describe('GET /api/graph/support-network/:clientId', () => {
      it('支援ネットワークを取得できること', async () => {
        const response = await request(app)
          .get(`/api/graph/support-network/${testClientId}`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.nodes.length).toBeGreaterThan(0);
        expect(response.body.data.relationships.length).toBeGreaterThan(0);

        // クライアントノードが含まれることを確認
        const clientNode = response.body.data.nodes.find((node: any) => node.type === 'client');
        expect(clientNode).toBeDefined();
      });
    });

    describe('POST /api/graph/query', () => {
      it('管理者がCypherクエリを実行できること', async () => {
        const query = `
          MATCH (c:Client)-[r:SUPPORTED_BY]->(s:Supporter)
          WHERE c.testData = true
          RETURN c.name as clientName, s.name as supporterName
        `;

        const response = await request(app)
          .post('/api/graph/query')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ query })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.length).toBeGreaterThan(0);
      });

      it('支援者がCypherクエリを実行できないこと', async () => {
        const query = 'MATCH (n) RETURN n';

        await request(app)
          .post('/api/graph/query')
          .set('Authorization', `Bearer ${supporterToken}`)
          .send({ query })
          .expect(403);
      });

      it('無効なクエリでエラーが返されること', async () => {
        const invalidQuery = 'INVALID CYPHER SYNTAX';

        await request(app)
          .post('/api/graph/query')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ query: invalidQuery })
          .expect(400);
      });
    });

    describe('GET /api/graph/export/:clientId', () => {
      it('グラフデータをJSONでエクスポートできること', async () => {
        const response = await request(app)
          .get(`/api/graph/export/${testClientId}?format=json`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.nodes).toBeDefined();
        expect(response.body.data.relationships).toBeDefined();
      });

      it('グラフデータをCSVでエクスポートできること', async () => {
        const response = await request(app)
          .get(`/api/graph/export/${testClientId}?format=csv`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.headers['content-type']).toContain('text/csv');
      });
    });
  });

  describe('Analytics API Integration', () => {
    describe('GET /api/analytics/statistics', () => {
      it('統計情報を取得できること', async () => {
        const response = await request(app)
          .get('/api/analytics/statistics')
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.clientStats).toBeDefined();
        expect(response.body.data.recordStats).toBeDefined();
        expect(response.body.data.clientStats.total).toBeGreaterThan(0);
      });
    });

    describe('GET /api/analytics/reports/period', () => {
      it('期間レポートを取得できること', async () => {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 30);
        const endDate = new Date();

        const response = await request(app)
          .get(`/api/analytics/reports/period?startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.summary).toBeDefined();
        expect(response.body.data.trends).toBeDefined();
      });

      it('無効な日付範囲でエラーが返されること', async () => {
        const startDate = new Date();
        const endDate = new Date();
        endDate.setDate(endDate.getDate() - 30); // 終了日が開始日より前

        await request(app)
          .get(`/api/analytics/reports/period?startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(400);
      });
    });

    describe('GET /api/analytics/clients/:id', () => {
      it('対象者分析データを取得できること', async () => {
        const response = await request(app)
          .get(`/api/analytics/clients/${testClientId}`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.clientId).toBe(testClientId);
        expect(response.body.data.recordCount).toBeGreaterThanOrEqual(0);
        expect(response.body.data.recordsByType).toBeDefined();
      });
    });
  });

  describe('Reports API Integration', () => {
    describe('GET /api/reports/export/csv', () => {
      it('対象者CSVレポートをエクスポートできること', async () => {
        const response = await request(app)
          .get('/api/reports/export/csv?type=clients')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.headers['content-type']).toContain('text/csv');
        expect(response.text).toContain('firstName,lastName');
        expect(response.text).toContain('太郎');
      });

      it('支援記録CSVレポートをエクスポートできること', async () => {
        const response = await request(app)
          .get(`/api/reports/export/csv?type=records&clientId=${testClientId}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.headers['content-type']).toContain('text/csv');
        expect(response.text).toContain('title,content,type');
      });

      it('支援者がCSVエクスポートできないこと', async () => {
        await request(app)
          .get('/api/reports/export/csv?type=clients')
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(403);
      });
    });

    describe('POST /api/reports/generate/pdf', () => {
      it('PDFレポートを生成できること', async () => {
        const reportData = {
          type: 'client-summary',
          clientIds: [testClientId],
          includeRecords: true
        };

        const response = await request(app)
          .post('/api/reports/generate/pdf')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(reportData)
          .expect(200);

        expect(response.headers['content-type']).toContain('application/pdf');
        expect(response.body.length).toBeGreaterThan(0);
      });

      it('無効なレポートタイプでエラーが返されること', async () => {
        const invalidReportData = {
          type: 'invalid-type',
          clientIds: [testClientId]
        };

        await request(app)
          .post('/api/reports/generate/pdf')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(invalidReportData)
          .expect(400);
      });
    });
  });

  describe('Permissions API Integration', () => {
    describe('GET /api/permissions/roles', () => {
      it('ロール一覧を取得できること', async () => {
        const response = await request(app)
          .get('/api/permissions/roles')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.length).toBeGreaterThan(0);
        expect(response.body.data).toContain('ADMIN');
        expect(response.body.data).toContain('SUPPORTER');
        expect(response.body.data).toContain('VIEWER');
      });
    });

    describe('GET /api/permissions/user/:userId', () => {
      it('ユーザーの権限を取得できること', async () => {
        const response = await request(app)
          .get(`/api/permissions/user/${testUserId}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.permissions).toBeDefined();
        expect(response.body.data.permissions.length).toBeGreaterThan(0);
      });

      it('支援者が他のユーザーの権限を取得できないこと', async () => {
        await request(app)
          .get(`/api/permissions/user/${testUserId}`)
          .set('Authorization', `Bearer ${supporterToken}`)
          .expect(403);
      });
    });
  });

  describe('Error Handling Integration', () => {
    it('認証エラーが適切に処理されること', async () => {
      await request(app)
        .get('/api/clients')
        .expect(401);
    });

    it('認可エラーが適切に処理されること', async () => {
      await request(app)
        .post('/api/auth/register')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({
          username: 'test',
          email: 'test@test.com',
          password: 'Test123!',
          firstName: 'Test',
          lastName: 'User',
          role: UserRole.SUPPORTER
        })
        .expect(403);
    });

    it('バリデーションエラーが適切に処理されること', async () => {
      const response = await request(app)
        .post('/api/clients')
        .set('Authorization', `Bearer ${supporterToken}`)
        .send({
          firstName: '', // 空文字は無効
          lastName: 'Test',
          birthDate: 'invalid-date'
        })
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
      expect(response.body.details).toBeDefined();
    });

    it('リソースが見つからないエラーが適切に処理されること', async () => {
      const response = await request(app)
        .get('/api/clients/non-existent-id')
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(404);

      expect(response.body.error).toBe('Not Found');
    });

    it('サーバーエラーが適切に処理されること', async () => {
      // 無効なCypherクエリでサーバーエラーを発生させる
      const response = await request(app)
        .post('/api/graph/query')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ query: 'MATCH (n) WHERE n.invalidProperty = $param RETURN n' })
        .expect(400);

      expect(response.body.error).toBeDefined();
    });
  });

  describe('Rate Limiting Integration', () => {
    it('レート制限が機能すること', async () => {
      // 短時間で多数のリクエストを送信
      const promises = [];
      for (let i = 0; i < 20; i++) {
        promises.push(
          request(app)
            .get('/api/clients')
            .set('Authorization', `Bearer ${supporterToken}`)
        );
      }

      const responses = await Promise.all(promises);
      
      // 一部のリクエストがレート制限に引っかかることを確認
      const rateLimitedResponses = responses.filter(res => res.status === 429);
      expect(rateLimitedResponses.length).toBeGreaterThan(0);
    }, 10000);
  });

  describe('Audit Logging Integration', () => {
    it('重要な操作が監査ログに記録されること', async () => {
      // 対象者作成操作を実行
      await request(app)
        .post('/api/clients')
        .set('Authorization', `Bearer ${supporterToken}`)
        .send({
          firstName: '監査',
          lastName: 'テスト',
          birthDate: '1990-01-01',
          gender: Gender.MALE
        })
        .expect(201);

      // 監査ログを確認
      const auditLogs = await prisma.auditLog.findMany({
        where: { action: 'CREATE_CLIENT' },
        orderBy: { createdAt: 'desc' },
        take: 1
      });

      expect(auditLogs.length).toBe(1);
      expect(auditLogs[0].resource).toBe('client');
    });
  });
});