import request from 'supertest';
import express from 'express';
import authRouter from '../routes/auth';
import clientsRouter from '../routes/clients';
import graphRouter from '../routes/graph';
import supportRecordsRouter from '../routes/supportRecords';
import { MockPrismaClient, MockNeo4jDriver, createAuthHeaders, createTestClient, createTestUser } from './test-setup';

// Create test app with all routes
const app = express();
app.use(express.json());
app.use('/api/auth', authRouter);
app.use('/api/clients', clientsRouter);
app.use('/api/graph', graphRouter);
app.use('/api/support-records', supportRecordsRouter);

// Mock database clients
const mockPrisma = new MockPrismaClient();
const mockNeo4j = new MockNeo4jDriver();

describe('北九州市 E2E テスト', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('北九州市の行政区別対象者管理', () => {
    const kitakyushuDistricts = [
      'kitakyushu-moji',
      'kitakyushu-kokura-kita',
      'kitakyushu-kokura-minami',
      'kitakyushu-wakamatsu',
      'kitakyushu-yahata-higashi',
      'kitakyushu-yahata-nishi',
      'kitakyushu-tobata'
    ];

    it('門司区の対象者を登録・管理できること', async () => {
      const clientData = {
        firstName: '太郎',
        lastName: '田中',
        firstNameKana: 'タロウ',
        lastNameKana: 'タナカ',
        dateOfBirth: '1995-01-01',
        gender: 'male',
        address: '福岡県北九州市門司区港町1-1',
        phoneNumber: '093-321-1234',
        emergencyContact: '093-321-1235',
        districtId: 'kitakyushu-moji',
        handbookType: 'intellectual',
        handbookGrade: 'B1',
        handbookExpiry: '2025-12-31',
        supportLevel: 3,
        supportLevelExpiry: '2025-06-30',
        issuingAuthority: '北九州市'
      };

      const createdClient = createTestClient({
        ...clientData,
        id: 'moji-client-1',
        districtId: 'kitakyushu-moji'
      });

      mockPrisma.client.create.mockResolvedValue(createdClient);

      const response = await request(app)
        .post('/api/clients')
        .set(createAuthHeaders({ districtId: 'kitakyushu-moji' }))
        .send(clientData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.districtId).toBe('kitakyushu-moji');
      expect(response.body.data.address).toContain('門司区');
    });

    it('小倉北区の対象者一覧を取得できること', async () => {
      const kokurakitaClients = [
        createTestClient({
          id: 'kokura-kita-1',
          firstName: '花子',
          lastName: '佐藤',
          districtId: 'kitakyushu-kokura-kita',
          address: '福岡県北九州市小倉北区魚町1-1'
        }),
        createTestClient({
          id: 'kokura-kita-2',
          firstName: '次郎',
          lastName: '鈴木',
          districtId: 'kitakyushu-kokura-kita',
          address: '福岡県北九州市小倉北区室町1-1'
        })
      ];

      mockPrisma.client.findMany.mockResolvedValue(kokurakitaClients);

      const response = await request(app)
        .get('/api/clients')
        .query({ districtId: 'kitakyushu-kokura-kita' })
        .set(createAuthHeaders({ districtId: 'kitakyushu-kokura-kita' }))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.data.every((client: any) => 
        client.districtId === 'kitakyushu-kokura-kita'
      )).toBe(true);
    });

    it('全区の統計情報を取得できること', async () => {
      const districtStats = kitakyushuDistricts.map((district, index) => ({
        districtId: district,
        _count: { id: (index + 1) * 5 }
      }));

      mockPrisma.client.groupBy.mockResolvedValue(districtStats);

      const response = await request(app)
        .get('/api/clients/statistics')
        .set(createAuthHeaders({ role: 'admin' }))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.byDistrict).toBeDefined();
      expect(Object.keys(response.body.data.byDistrict)).toHaveLength(7);
    });
  });

  describe('北九州市の障害福祉サービス事業所連携', () => {
    it('小倉北区の就労継続支援B型事業所との支援体制を構築できること', async () => {
      const clientId = 'kokura-client-1';
      const facilityId = 'aozora-workshop';

      const mockSession = {
        run: jest.fn().mockResolvedValue({
          records: [
            {
              get: jest.fn()
                .mockReturnValueOnce({
                  properties: { id: clientId, name: '田中太郎', district: '小倉北区' }
                })
                .mockReturnValueOnce({
                  properties: { id: facilityId, name: 'あおぞら作業所', type: '就労継続支援B型' }
                })
                .mockReturnValueOnce({
                  type: 'USES_SERVICE',
                  properties: { since: '2023-04-01', frequency: '週5日' }
                })
            }
          ],
          summary: { counters: { relationshipsCreated: 1 } }
        }),
        close: jest.fn()
      };

      mockNeo4j.session.mockReturnValue(mockSession);

      const relationshipData = {
        clientId,
        facilityId,
        relationshipType: 'USES_SERVICE',
        properties: {
          since: '2023-04-01',
          frequency: '週5日',
          serviceType: '就労継続支援B型'
        }
      };

      const response = await request(app)
        .post('/api/graph/relationships')
        .set(createAuthHeaders({ districtId: 'kitakyushu-kokura-kita' }))
        .send(relationshipData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(mockSession.run).toHaveBeenCalledWith(
        expect.stringContaining('CREATE'),
        expect.objectContaining({
          clientId,
          facilityId
        })
      );
    });

    it('八幡西区の相談支援事業所ネットワークを可視化できること', async () => {
      const mockSession = {
        run: jest.fn().mockResolvedValue({
          records: [
            {
              get: jest.fn()
                .mockReturnValueOnce({
                  properties: { id: 'yahata-client-1', name: '山田太郎' }
                })
                .mockReturnValueOnce({
                  properties: { id: 'yahata-support-center', name: '八幡西区相談支援センター' }
                })
                .mockReturnValueOnce({
                  properties: { id: 'yahata-day-service', name: '八幡西デイサービス' }
                })
            }
          ],
          summary: {}
        }),
        close: jest.fn()
      };

      mockNeo4j.session.mockReturnValue(mockSession);

      const response = await request(app)
        .get('/api/graph/support-network/yahata-client-1')
        .set(createAuthHeaders({ districtId: 'kitakyushu-yahata-nishi' }))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.nodes).toBeDefined();
      expect(response.body.data.relationships).toBeDefined();
    });
  });

  describe('北九州市の支援記録管理', () => {
    it('戸畑区の対象者の日常支援記録を作成できること', async () => {
      const recordData = {
        clientId: 'tobata-client-1',
        date: '2024-01-15',
        type: 'positive',
        title: '作業所での良好な取り組み',
        content: '戸畑区の作業所で新しい作業に積極的に取り組んでいる。同僚との協調性も向上している。',
        tags: ['作業所', '協調性', '積極性'],
        location: '戸畑区内作業所'
      };

      const createdRecord = {
        id: 'record-tobata-1',
        ...recordData,
        createdBy: 'supporter-tobata-1',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockPrisma.supportRecord.create.mockResolvedValue(createdRecord);

      const response = await request(app)
        .post('/api/support-records')
        .set(createAuthHeaders({ districtId: 'kitakyushu-tobata' }))
        .send(recordData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe(recordData.title);
      expect(response.body.data.tags).toContain('作業所');
    });

    it('若松区の対象者の問題対応記録を検索できること', async () => {
      const searchCriteria = {
        clientId: 'wakamatsu-client-1',
        type: 'issue',
        dateFrom: '2024-01-01',
        dateTo: '2024-01-31',
        tags: ['行動問題']
      };

      const issueRecords = [
        {
          id: 'record-issue-1',
          clientId: 'wakamatsu-client-1',
          type: 'issue',
          title: '施設での行動問題',
          content: '若松区の施設で他利用者とのトラブルが発生',
          tags: ['行動問題', '対人関係'],
          date: new Date('2024-01-10'),
          createdBy: 'supporter-wakamatsu-1'
        }
      ];

      mockPrisma.supportRecord.findMany.mockResolvedValue(issueRecords);

      const response = await request(app)
        .get('/api/support-records/search')
        .query(searchCriteria)
        .set(createAuthHeaders({ districtId: 'kitakyushu-wakamatsu' }))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].type).toBe('issue');
      expect(response.body.data[0].tags).toContain('行動問題');
    });
  });

  describe('北九州市の権限管理', () => {
    it('区役所職員は担当区の対象者のみアクセスできること', async () => {
      const kokurakitaUser = createTestUser({
        role: 'supporter',
        districtId: 'kitakyushu-kokura-kita',
        permissions: ['client:read', 'client:write']
      });

      // 小倉北区の対象者 - アクセス可能
      const kokurakitaClient = createTestClient({
        id: 'kokura-kita-client',
        districtId: 'kitakyushu-kokura-kita'
      });

      mockPrisma.client.findUnique.mockResolvedValue(kokurakitaClient);

      const response = await request(app)
        .get('/api/clients/kokura-kita-client')
        .set(createAuthHeaders({ districtId: 'kitakyushu-kokura-kita' }))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.districtId).toBe('kitakyushu-kokura-kita');
    });

    it('他区の対象者へのアクセスが制限されること', async () => {
      // 門司区の職員が小倉北区の対象者にアクセス試行
      const response = await request(app)
        .get('/api/clients/kokura-kita-client')
        .set(createAuthHeaders({ districtId: 'kitakyushu-moji' }))
        .expect(403);

      expect(response.body.error).toBe('Forbidden');
      expect(response.body.message).toContain('アクセス権限');
    });

    it('北九州市の管理者は全区にアクセスできること', async () => {
      const adminUser = createTestUser({
        role: 'admin',
        districtId: 'kitakyushu-admin',
        permissions: ['client:read', 'client:write', 'system:manage']
      });

      const allDistrictClients = kitakyushuDistricts.map((district, index) =>
        createTestClient({
          id: `client-${index}`,
          districtId: district
        })
      );

      mockPrisma.client.findMany.mockResolvedValue(allDistrictClients);

      const response = await request(app)
        .get('/api/clients')
        .set(createAuthHeaders({ role: 'admin' }))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(7);
    });
  });

  describe('北九州市の障害者手帳・支援区分管理', () => {
    it('療育手帳の有効期限チェックが正常に動作すること', async () => {
      const expiringClients = [
        createTestClient({
          id: 'expiring-1',
          firstName: '太郎',
          lastName: '田中',
          handbookType: 'intellectual',
          handbookGrade: 'B1',
          handbookExpiry: new Date('2024-03-31'), // 期限切れ間近
          districtId: 'kitakyushu-kokura-kita'
        })
      ];

      mockPrisma.client.findMany.mockResolvedValue(expiringClients);

      const response = await request(app)
        .get('/api/clients/expiring-items')
        .query({ days: 60 })
        .set(createAuthHeaders({ role: 'admin' }))
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.expiringHandbooks).toHaveLength(1);
      expect(response.body.data.expiringHandbooks[0].type).toBe('handbook');
    });

    it('支援区分の更新履歴が記録されること', async () => {
      const updateData = {
        supportLevel: 4,
        supportLevelExpiry: '2025-12-31',
        issuingAuthority: '北九州市'
      };

      const updatedClient = createTestClient({
        id: 'client-support-update',
        supportLevel: 4,
        supportLevelExpiry: new Date('2025-12-31')
      });

      mockPrisma.client.update.mockResolvedValue(updatedClient);
      mockPrisma.auditLog.create.mockResolvedValue({
        id: 'audit-1',
        action: 'SUPPORT_LEVEL_UPDATED',
        resource: 'client',
        userId: 'supporter-1',
        details: updateData,
        createdAt: new Date()
      });

      const response = await request(app)
        .put('/api/clients/client-support-update')
        .set(createAuthHeaders())
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.supportLevel).toBe(4);
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'SUPPORT_LEVEL_UPDATED',
          resource: 'client'
        })
      });
    });
  });

  describe('北九州市のレポート機能', () => {
    it('月次サマリーレポートが生成できること', async () => {
      const reportData = {
        period: {
          startDate: '2024-01-01',
          endDate: '2024-01-31'
        },
        districts: ['kitakyushu-kokura-kita', 'kitakyushu-kokura-minami'],
        includeStatistics: true
      };

      const mockReportResult = {
        totalClients: 45,
        newClients: 3,
        supportRecords: 128,
        expiringItems: 2,
        districtBreakdown: {
          'kitakyushu-kokura-kita': 25,
          'kitakyushu-kokura-minami': 20
        }
      };

      // Mock analytics service
      jest.doMock('../services/analytics.service', () => ({
        analyticsService: {
          generateMonthlyReport: jest.fn().mockResolvedValue(mockReportResult)
        }
      }));

      const response = await request(app)
        .post('/api/reports/generate')
        .set(createAuthHeaders({ role: 'admin' }))
        .send({
          templateId: 'monthly-summary',
          ...reportData
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.totalClients).toBe(45);
      expect(response.body.data.districtBreakdown).toBeDefined();
    });
  });
});