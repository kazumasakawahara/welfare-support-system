import './setup';
import request from 'supertest';
import express from 'express';
import { PrismaClient, UserRole, Gender, HandbookType, RecordType } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { neo4jService } from '../services/neo4j.service';
import { redisService } from '../services/redis.service';

// Import all routes
import authRoutes from '../routes/auth';
import clientRoutes from '../routes/clients';
import supportRecordRoutes from '../routes/supportRecords';
import graphRoutes from '../routes/graph';
import analyticsRoutes from '../routes/analytics';
import reportRoutes from '../routes/reports';

// Import middleware
import { authenticateToken } from '../middleware/auth';
import { errorHandler } from '../middleware/errorHandler';

const prisma = new PrismaClient();

// Create test app with all routes
const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/clients', authenticateToken, clientRoutes);
app.use('/api/support-records', authenticateToken, supportRecordRoutes);
app.use('/api/graph', authenticateToken, graphRoutes);
app.use('/api/analytics', authenticateToken, analyticsRoutes);
app.use('/api/reports', authenticateToken, reportRoutes);
app.use(errorHandler);

// 北九州市テストデータ
const kitakyushuTestData = {
  // 北九州市の行政区
  districts: [
    { name: '門司区', code: 'moji' },
    { name: '小倉北区', code: 'kokura-kita' },
    { name: '小倉南区', code: 'kokura-minami' },
    { name: '若松区', code: 'wakamatsu' },
    { name: '八幡東区', code: 'yahata-higashi' },
    { name: '八幡西区', code: 'yahata-nishi' },
    { name: '戸畑区', code: 'tobata' }
  ],
  
  // テストユーザー（支援者）
  users: [
    {
      username: 'admin_kitakyushu',
      email: 'admin@kitakyushu-welfare.jp',
      password: 'KitaQ2024!Admin',
      firstName: '管理',
      lastName: '太郎',
      role: UserRole.ADMIN,
      district: 'kokura-kita'
    },
    {
      username: 'supporter_moji',
      email: 'supporter@moji-welfare.jp',
      password: 'Moji2024!Support',
      firstName: '支援',
      lastName: '花子',
      role: UserRole.SUPPORTER,
      district: 'moji'
    },
    {
      username: 'viewer_yahata',
      email: 'viewer@yahata-welfare.jp',
      password: 'Yahata2024!View',
      firstName: '閲覧',
      lastName: '次郎',
      role: UserRole.VIEWER,
      district: 'yahata-nishi'
    }
  ],
  
  // テスト対象者
  clients: [
    {
      firstName: '太郎',
      lastName: '田中',
      firstNameKana: 'タロウ',
      lastNameKana: 'タナカ',
      birthDate: new Date('1990-05-15'),
      gender: Gender.MALE,
      address: '北九州市門司区港町1-1',
      phone: '093-321-1234',
      emergencyContact: '093-321-5678',
      guardianName: '田中 一郎',
      guardianRelation: '父',
      guardianPhone: '093-321-5678',
      district: 'moji',
      disabilityInfo: {
        handbookType: HandbookType.INTELLECTUAL,
        handbookGrade: 'A',
        handbookNumber: 'A123456',
        handbookIssueDate: new Date('2020-04-01'),
        handbookExpiryDate: new Date('2025-03-31'),
        supportLevel: 4,
        supportLevelIssueDate: new Date('2022-04-01'),
        supportLevelExpiryDate: new Date('2025-03-31'),
        issuingAuthority: '北九州市',
        medicalCondition: '軽度知的障害',
        specialNeeds: '日常生活支援が必要'
      }
    },
    {
      firstName: '花子',
      lastName: '佐藤',
      firstNameKana: 'ハナコ',
      lastNameKana: 'サトウ',
      birthDate: new Date('1985-12-03'),
      gender: Gender.FEMALE,
      address: '北九州市小倉北区魚町2-2',
      phone: '093-123-4567',
      emergencyContact: '093-123-7890',
      guardianName: '佐藤 健一',
      guardianRelation: '夫',
      guardianPhone: '093-123-7890',
      district: 'kokura-kita',
      disabilityInfo: {
        handbookType: HandbookType.MENTAL,
        handbookGrade: '2級',
        handbookNumber: 'M789012',
        handbookIssueDate: new Date('2021-06-01'),
        handbookExpiryDate: new Date('2026-05-31'),
        supportLevel: 3,
        supportLevelIssueDate: new Date('2021-06-01'),
        supportLevelExpiryDate: new Date('2024-05-31'), // 期限切れ間近
        issuingAuthority: '北九州市',
        medicalCondition: '統合失調症',
        specialNeeds: '服薬管理と定期通院が必要'
      }
    },
    {
      firstName: '三郎',
      lastName: '山田',
      firstNameKana: 'サブロウ',
      lastNameKana: 'ヤマダ',
      birthDate: new Date('1978-08-20'),
      gender: Gender.MALE,
      address: '北九州市八幡西区黒崎3-3',
      phone: '093-456-7890',
      district: 'yahata-nishi',
      disabilityInfo: {
        handbookType: HandbookType.PHYSICAL,
        handbookGrade: '1級',
        handbookNumber: 'P345678',
        handbookIssueDate: new Date('2019-01-01'),
        handbookExpiryDate: new Date('2024-12-31'), // 期限切れ間近
        supportLevel: 6,
        supportLevelIssueDate: new Date('2019-01-01'),
        supportLevelExpiryDate: new Date('2024-12-31'),
        issuingAuthority: '北九州市',
        medicalCondition: '脊髄損傷',
        specialNeeds: '車椅子使用、介護支援が必要'
      }
    }
  ],
  
  // 北九州市の支援事業所
  facilities: [
    {
      id: 'facility-moji-workshop',
      name: 'あおぞら作業所',
      type: '就労継続支援B型',
      address: '北九州市門司区大里本町1-10',
      phone: '093-371-1111',
      district: 'moji'
    },
    {
      id: 'facility-kokura-daycare',
      name: 'こくら生活介護センター',
      type: '生活介護',
      address: '北九州市小倉北区室町2-5',
      phone: '093-521-2222',
      district: 'kokura-kita'
    },
    {
      id: 'facility-yahata-group-home',
      name: 'やはたグループホーム',
      type: '共同生活援助',
      address: '北九州市八幡西区折尾1-8',
      phone: '093-691-3333',
      district: 'yahata-nishi'
    }
  ]
};

describe('北九州市障害者支援システム E2E テスト', () => {
  let adminToken: string;
  let supporterToken: string;
  let viewerToken: string;
  let testClientIds: string[] = [];

  beforeAll(async () => {
    // データベースクリーンアップ
    await prisma.auditLog.deleteMany();
    await prisma.attachment.deleteMany();
    await prisma.supportRecord.deleteMany();
    await prisma.disabilityInfo.deleteMany();
    await prisma.client.deleteMany();
    await prisma.user.deleteMany();
    
    // Neo4jテストデータクリーンアップ
    await neo4jService.executeQuery('MATCH (n) WHERE n.testData = true DETACH DELETE n', {});
    
    // Redisテストデータクリーンアップ
    await redisService.flushTestData();

    // テストユーザー作成
    for (const userData of kitakyushuTestData.users) {
      const hashedPassword = await bcrypt.hash(userData.password, 12);
      await prisma.user.create({
        data: {
          ...userData,
          password: hashedPassword
        }
      });
    }

    // 認証トークン取得
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({
        username: 'admin_kitakyushu',
        password: 'KitaQ2024!Admin'
      });
    adminToken = adminLogin.body.token;

    const supporterLogin = await request(app)
      .post('/api/auth/login')
      .send({
        username: 'supporter_moji',
        password: 'Moji2024!Support'
      });
    supporterToken = supporterLogin.body.token;

    const viewerLogin = await request(app)
      .post('/api/auth/login')
      .send({
        username: 'viewer_yahata',
        password: 'Yahata2024!View'
      });
    viewerToken = viewerLogin.body.token;
  });

  afterAll(async () => {
    // クリーンアップ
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

  describe('1. 認証・認可システム', () => {
    it('管理者が正常にログインできること', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'admin_kitakyushu',
          password: 'KitaQ2024!Admin'
        })
        .expect(200);

      expect(response.body.message).toBe('ログインしました');
      expect(response.body.user.role).toBe('ADMIN');
      expect(response.body.user.permissions).toContain('users:create');
    });

    it('支援者が適切な権限を持つこと', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(200);

      const permissions = response.body.user.permissions;
      expect(permissions).toContain('clients:create');
      expect(permissions).toContain('records:create');
      expect(permissions).not.toContain('users:delete');
    });

    it('閲覧者が読み取り専用権限のみ持つこと', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(200);

      const permissions = response.body.user.permissions;
      expect(permissions).toContain('clients:read');
      expect(permissions).not.toContain('clients:create');
      expect(permissions).not.toContain('clients:update');
    });
  });

  describe('2. 対象者管理フロー', () => {
    it('北九州市の対象者を登録できること', async () => {
      for (const clientData of kitakyushuTestData.clients) {
        const response = await request(app)
          .post('/api/clients')
          .set('Authorization', `Bearer ${supporterToken}`)
          .send(clientData)
          .expect(201);

        expect(response.body.success).toBe(true);
        expect(response.body.data.firstName).toBe(clientData.firstName);
        expect(response.body.data.address).toContain('北九州市');
        expect(response.body.data.clientCode).toMatch(/^\d{11}$/);
        
        testClientIds.push(response.body.data.id);
      }
    });

    it('対象者一覧を区別で検索できること', async () => {
      const response = await request(app)
        .get('/api/clients?district=moji')
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.clients.length).toBeGreaterThan(0);
      expect(response.body.data.clients[0].address).toContain('門司区');
    });

    it('障害者手帳情報が正しく保存されること', async () => {
      const response = await request(app)
        .get(`/api/clients/${testClientIds[0]}`)
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(200);

      const client = response.body.data;
      expect(client.disabilityInfo.handbookType).toBe('INTELLECTUAL');
      expect(client.disabilityInfo.issuingAuthority).toBe('北九州市');
      expect(client.disabilityInfo.supportLevel).toBe(4);
    });

    it('有効期限アラートが正しく表示されること', async () => {
      const response = await request(app)
        .get('/api/clients/alerts/expiry?days=365')
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.alerts.length).toBeGreaterThan(0);
      
      // 期限切れ間近の対象者がアラートに含まれることを確認
      const criticalAlerts = response.body.data.alerts.filter(
        (alert: any) => alert.severity === 'critical'
      );
      expect(criticalAlerts.length).toBeGreaterThan(0);
    });
  });

  describe('3. 支援記録管理フロー', () => {
    let recordIds: string[] = [];

    it('日常支援記録を作成できること', async () => {
      const recordData = {
        clientId: testClientIds[0],
        date: new Date().toISOString(),
        type: RecordType.POSITIVE,
        title: '作業所での活動',
        content: 'あおぞら作業所での軽作業に積極的に取り組んでいた。他の利用者との協調性も見られる。',
        tags: ['作業所', '軽作業', '協調性', '門司区']
      };

      const response = await request(app)
        .post('/api/support-records')
        .set('Authorization', `Bearer ${supporterToken}`)
        .send(recordData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe(recordData.title);
      expect(response.body.data.tags).toContain('門司区');
      
      recordIds.push(response.body.data.id);
    });

    it('問題記録と対応記録を作成できること', async () => {
      // 問題記録
      const issueRecord = {
        clientId: testClientIds[1],
        date: new Date().toISOString(),
        type: RecordType.ISSUE,
        title: '服薬忘れの問題',
        content: '朝の服薬を忘れることが続いている。症状の悪化が心配される。',
        tags: ['服薬管理', '統合失調症', '小倉北区']
      };

      const issueResponse = await request(app)
        .post('/api/support-records')
        .set('Authorization', `Bearer ${supporterToken}`)
        .send(issueRecord)
        .expect(201);

      recordIds.push(issueResponse.body.data.id);

      // 対応記録
      const responseRecord = {
        clientId: testClientIds[1],
        date: new Date().toISOString(),
        type: RecordType.RESPONSE,
        title: '服薬管理支援の実施',
        content: 'お薬カレンダーを導入し、毎朝の確認を支援者が行うことにした。家族にも協力を依頼。',
        tags: ['服薬管理', '支援計画', '家族連携', '小倉北区'],
        relatedRecordId: issueResponse.body.data.id
      };

      const responseRecordResponse = await request(app)
        .post('/api/support-records')
        .set('Authorization', `Bearer ${supporterToken}`)
        .send(responseRecord)
        .expect(201);

      recordIds.push(responseRecordResponse.body.data.id);
    });

    it('記録を検索・フィルタリングできること', async () => {
      // タグ検索
      const tagSearchResponse = await request(app)
        .get('/api/support-records/search?tags=服薬管理')
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(200);

      expect(tagSearchResponse.body.success).toBe(true);
      expect(tagSearchResponse.body.data.records.length).toBeGreaterThan(0);

      // 期間検索
      const today = new Date().toISOString().split('T')[0];
      const periodSearchResponse = await request(app)
        .get(`/api/support-records?startDate=${today}&endDate=${today}`)
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(200);

      expect(periodSearchResponse.body.success).toBe(true);
    });
  });

  describe('4. グラフ可視化システム', () => {
    beforeAll(async () => {
      // Neo4jにテストデータを作成
      for (const facility of kitakyushuTestData.facilities) {
        await neo4jService.executeQuery(
          `CREATE (f:Facility {
            id: $id,
            name: $name,
            type: $type,
            address: $address,
            phone: $phone,
            district: $district,
            testData: true
          })`,
          facility
        );
      }

      // 対象者とサービス事業所の関係を作成
      await neo4jService.executeQuery(
        `MATCH (f:Facility {id: 'facility-moji-workshop'})
         CREATE (c:Client {
           id: $clientId,
           name: '田中 太郎',
           district: 'moji',
           testData: true
         })
         CREATE (c)-[:USES_SERVICE {
           since: '2024-01-01',
           frequency: '週5日',
           testData: true
         }]->(f)`,
        { clientId: testClientIds[0] }
      );
    });

    it('対象者の支援ネットワークを取得できること', async () => {
      const response = await request(app)
        .get(`/api/graph/support-network/${testClientIds[0]}`)
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.nodes.length).toBeGreaterThan(0);
      expect(response.body.data.relationships.length).toBeGreaterThan(0);
      
      // 対象者ノードが含まれることを確認
      const clientNode = response.body.data.nodes.find(
        (node: any) => node.type === 'client'
      );
      expect(clientNode).toBeDefined();
    });

    it('Cypherクエリを実行できること', async () => {
      const cypherQuery = `
        MATCH (c:Client)-[r:USES_SERVICE]->(f:Facility)
        WHERE c.district = 'moji' AND c.testData = true
        RETURN c.name as clientName, f.name as facilityName, r.frequency as frequency
      `;

      const response = await request(app)
        .post('/api/graph/query')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ query: cypherQuery })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
    });

    it('グラフデータをエクスポートできること', async () => {
      const response = await request(app)
        .get(`/api/graph/export/${testClientIds[0]}?format=json`)
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('nodes');
      expect(response.body.data).toHaveProperty('relationships');
    });
  });

  describe('5. 分析・レポート機能', () => {
    it('統計情報を取得できること', async () => {
      const response = await request(app)
        .get('/api/analytics/statistics')
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('clientStats');
      expect(response.body.data).toHaveProperty('recordStats');
      expect(response.body.data.clientStats.total).toBeGreaterThan(0);
    });

    it('期間指定レポートを生成できること', async () => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 30);
      const endDate = new Date();

      const response = await request(app)
        .get(`/api/analytics/reports/period?startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`)
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('summary');
      expect(response.body.data).toHaveProperty('trends');
    });

    it('CSVレポートをエクスポートできること', async () => {
      const response = await request(app)
        .get('/api/reports/export/csv?type=clients')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.headers['content-type']).toContain('text/csv');
      expect(response.text).toContain('firstName,lastName');
    });

    it('PDFレポートを生成できること', async () => {
      const response = await request(app)
        .post('/api/reports/generate/pdf')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'client-summary',
          clientIds: [testClientIds[0]],
          includeRecords: true
        })
        .expect(200);

      expect(response.headers['content-type']).toContain('application/pdf');
    });
  });

  describe('6. システム統合テスト', () => {
    it('完全なワークフロー: 対象者登録→記録作成→グラフ更新→レポート生成', async () => {
      // 1. 新しい対象者を登録
      const newClient = {
        firstName: '四郎',
        lastName: '鈴木',
        birthDate: '1995-03-10',
        gender: Gender.MALE,
        address: '北九州市若松区本町1-1',
        district: 'wakamatsu',
        disabilityInfo: {
          handbookType: HandbookType.INTELLECTUAL,
          handbookGrade: 'B',
          supportLevel: 2,
          supportLevelIssueDate: '2023-01-01',
          supportLevelExpiryDate: '2026-12-31',
          issuingAuthority: '北九州市'
        }
      };

      const clientResponse = await request(app)
        .post('/api/clients')
        .set('Authorization', `Bearer ${supporterToken}`)
        .send(newClient)
        .expect(201);

      const newClientId = clientResponse.body.data.id;

      // 2. 支援記録を作成
      const recordResponse = await request(app)
        .post('/api/support-records')
        .set('Authorization', `Bearer ${supporterToken}`)
        .send({
          clientId: newClientId,
          date: new Date().toISOString(),
          type: RecordType.GENERAL,
          title: '初回面談',
          content: '若松区での初回面談を実施。本人の希望や課題を聞き取り。',
          tags: ['初回面談', '若松区', '聞き取り']
        })
        .expect(201);

      // 3. グラフにデータを追加
      await neo4jService.executeQuery(
        `CREATE (c:Client {
          id: $clientId,
          name: '鈴木 四郎',
          district: 'wakamatsu',
          testData: true
        })`,
        { clientId: newClientId }
      );

      // 4. 統計情報が更新されることを確認
      const statsResponse = await request(app)
        .get('/api/analytics/statistics')
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(200);

      expect(statsResponse.body.data.clientStats.total).toBe(testClientIds.length + 1);

      // 5. レポートに新しいデータが含まれることを確認
      const reportResponse = await request(app)
        .get('/api/reports/export/csv?type=clients')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(reportResponse.text).toContain('鈴木');
      expect(reportResponse.text).toContain('若松区');
    });

    it('権限チェックが全エンドポイントで機能すること', async () => {
      // 閲覧者が作成操作を試行
      await request(app)
        .post('/api/clients')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send(kitakyushuTestData.clients[0])
        .expect(403);

      // 未認証ユーザーがアクセスを試行
      await request(app)
        .get('/api/clients')
        .expect(401);

      // 無効なトークンでアクセスを試行
      await request(app)
        .get('/api/clients')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    it('エラーハンドリングが適切に機能すること', async () => {
      // 存在しない対象者へのアクセス
      await request(app)
        .get('/api/clients/non-existent-id')
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(404);

      // 無効なデータでの作成試行
      await request(app)
        .post('/api/clients')
        .set('Authorization', `Bearer ${supporterToken}`)
        .send({
          firstName: '', // 空文字は無効
          lastName: '無効',
          birthDate: 'invalid-date'
        })
        .expect(400);

      // 無効なCypherクエリ
      await request(app)
        .post('/api/graph/query')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ query: 'INVALID CYPHER QUERY' })
        .expect(400);
    });
  });

  describe('7. パフォーマンステスト', () => {
    it('大量データでの応答時間が要件を満たすこと', async () => {
      const startTime = Date.now();
      
      const response = await request(app)
        .get('/api/clients?limit=100')
        .set('Authorization', `Bearer ${supporterToken}`)
        .expect(200);
      
      const responseTime = Date.now() - startTime;
      
      // 要件7.1: 応答時間が3秒以内
      expect(responseTime).toBeLessThan(3000);
      expect(response.body.success).toBe(true);
    });

    it('同時リクエストを処理できること', async () => {
      const promises = [];
      
      // 10個の同時リクエストを送信
      for (let i = 0; i < 10; i++) {
        promises.push(
          request(app)
            .get('/api/clients')
            .set('Authorization', `Bearer ${supporterToken}`)
        );
      }
      
      const responses = await Promise.all(promises);
      
      // すべてのリクエストが成功することを確認
      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });
    });
  });
});