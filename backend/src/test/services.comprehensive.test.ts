import './setup';
import { PrismaClient, UserRole, Gender, HandbookType, RecordType } from '@prisma/client';
import bcrypt from 'bcryptjs';

// Import services to test
import { clientService } from '../services/client.service';
import { supportRecordService } from '../services/supportRecord.service';
import { neo4jService } from '../services/neo4j.service';
import { redisService } from '../services/redis.service';
import { analyticsService } from '../services/analytics.service';
import { reportExportService } from '../services/reportExport.service';
import { auditLogger } from '../services/auditService';

const prisma = new PrismaClient();

describe('Services Comprehensive Unit Tests', () => {
  beforeAll(async () => {
    // Clean up test databases
    await prisma.auditLog.deleteMany();
    await prisma.attachment.deleteMany();
    await prisma.supportRecord.deleteMany();
    await prisma.disabilityInfo.deleteMany();
    await prisma.client.deleteMany();
    await prisma.user.deleteMany();
    
    // Clean up Neo4j test data
    await neo4jService.executeQuery('MATCH (n) WHERE n.testData = true DETACH DELETE n', {});
    
    // Clean up Redis test data
    await redisService.flushTestData();
  });

  afterAll(async () => {
    // Clean up after tests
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

  describe('ClientService', () => {
    let testClientId: string;

    describe('createClient', () => {
      it('正常な対象者を作成できること', async () => {
        const clientData = {
          firstName: '太郎',
          lastName: '田中',
          birthDate: new Date('1990-05-15'),
          gender: Gender.MALE,
          address: '北九州市門司区港町1-1',
          phone: '093-321-1234',
          disabilityInfo: {
            handbookType: HandbookType.INTELLECTUAL,
            handbookGrade: 'A',
            handbookNumber: 'A123456',
            handbookIssueDate: new Date('2020-04-01'),
            handbookExpiryDate: new Date('2025-03-31'),
            supportLevel: 4,
            supportLevelIssueDate: new Date('2022-04-01'),
            supportLevelExpiryDate: new Date('2025-03-31'),
            issuingAuthority: '北九州市'
          }
        };

        const result = await clientService.createClient(clientData);

        expect(result).toBeDefined();
        expect(result.firstName).toBe('太郎');
        expect(result.lastName).toBe('田中');
        expect(result.clientCode).toMatch(/^\d{11}$/);
        expect(result.disabilityInfo).toBeDefined();
        expect(result.disabilityInfo!.handbookType).toBe(HandbookType.INTELLECTUAL);
        expect(result.disabilityInfo!.supportLevel).toBe(4);

        testClientId = result.id;
      });

      it('重複するクライアントコードを生成しないこと', async () => {
        const clientData1 = {
          firstName: '花子',
          lastName: '佐藤',
          birthDate: new Date('1985-12-03'),
          gender: Gender.FEMALE
        };

        const clientData2 = {
          firstName: '次郎',
          lastName: '鈴木',
          birthDate: new Date('1988-08-20'),
          gender: Gender.MALE
        };

        const result1 = await clientService.createClient(clientData1);
        const result2 = await clientService.createClient(clientData2);

        expect(result1.clientCode).not.toBe(result2.clientCode);
        expect(result1.clientCode).toMatch(/^\d{11}$/);
        expect(result2.clientCode).toMatch(/^\d{11}$/);
      });

      it('無効なデータで作成が失敗すること', async () => {
        const invalidData = {
          firstName: '', // 空文字は無効
          lastName: '田中',
          birthDate: new Date('2030-01-01'), // 未来の日付は無効
          gender: Gender.MALE
        };

        await expect(clientService.createClient(invalidData)).rejects.toThrow();
      });
    });

    describe('getClient', () => {
      it('存在する対象者を取得できること', async () => {
        const result = await clientService.getClient(testClientId);

        expect(result).toBeDefined();
        expect(result!.id).toBe(testClientId);
        expect(result!.firstName).toBe('太郎');
        expect(result!.disabilityInfo).toBeDefined();
      });

      it('存在しない対象者でnullを返すこと', async () => {
        const result = await clientService.getClient('non-existent-id');
        expect(result).toBeNull();
      });
    });

    describe('updateClient', () => {
      it('対象者情報を更新できること', async () => {
        const updateData = {
          phone: '093-999-8888',
          emergencyContact: '093-999-9999'
        };

        const result = await clientService.updateClient(testClientId, updateData);

        expect(result).toBeDefined();
        expect(result.phone).toBe('093-999-8888');
        expect(result.emergencyContact).toBe('093-999-9999');
        expect(result.firstName).toBe('太郎'); // 他のフィールドは変更されない
      });

      it('障害情報を更新できること', async () => {
        const updateData = {
          disabilityInfo: {
            supportLevel: 5,
            medicalCondition: '更新された医学的状態'
          }
        };

        const result = await clientService.updateClient(testClientId, updateData);

        expect(result.disabilityInfo).toBeDefined();
        expect(result.disabilityInfo!.supportLevel).toBe(5);
        expect(result.disabilityInfo!.medicalCondition).toBe('更新された医学的状態');
      });
    });

    describe('searchClients', () => {
      it('名前で検索できること', async () => {
        const result = await clientService.searchClients({
          name: '太郎',
          page: 1,
          limit: 10
        });

        expect(result.clients.length).toBeGreaterThan(0);
        expect(result.clients[0].firstName).toContain('太郎');
        expect(result.total).toBeGreaterThan(0);
      });

      it('ページネーションが機能すること', async () => {
        const result = await clientService.searchClients({
          page: 1,
          limit: 2
        });

        expect(result.clients.length).toBeLessThanOrEqual(2);
        expect(result.page).toBe(1);
        expect(result.limit).toBe(2);
        expect(result.totalPages).toBeGreaterThanOrEqual(1);
      });

      it('ソートが機能すること', async () => {
        const result = await clientService.searchClients({
          sortBy: 'firstName',
          sortOrder: 'asc',
          page: 1,
          limit: 10
        });

        if (result.clients.length > 1) {
          expect(result.clients[0].firstName <= result.clients[1].firstName).toBe(true);
        }
      });
    });

    describe('getExpiryAlerts', () => {
      it('期限切れアラートを取得できること', async () => {
        // 期限切れ間近のテストデータを作成
        const expiringSoonClient = {
          firstName: '期限切れ',
          lastName: 'テスト',
          birthDate: new Date('1980-01-01'),
          gender: Gender.MALE,
          disabilityInfo: {
            handbookType: HandbookType.MENTAL,
            handbookGrade: '2級',
            handbookExpiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30日後
            supportLevel: 3,
            supportLevelExpiryDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000) // 15日後
          }
        };

        await clientService.createClient(expiringSoonClient);

        const alerts = await clientService.getExpiryAlerts(90);

        expect(alerts.length).toBeGreaterThan(0);
        
        const criticalAlerts = alerts.filter(alert => alert.severity === 'critical');
        expect(criticalAlerts.length).toBeGreaterThan(0);
      });
    });

    describe('getClientStatistics', () => {
      it('統計情報を取得できること', async () => {
        const stats = await clientService.getClientStatistics();

        expect(stats).toBeDefined();
        expect(stats.total).toBeGreaterThan(0);
        expect(stats.byHandbookType).toBeDefined();
        expect(stats.bySupportLevel).toBeDefined();
        expect(stats.byAgeGroup).toBeDefined();
        expect(typeof stats.recentlyAdded).toBe('number');
      });
    });
  });

  describe('SupportRecordService', () => {
    let testRecordId: string;

    describe('createRecord', () => {
      it('支援記録を作成できること', async () => {
        const recordData = {
          clientId: testClientId,
          date: new Date(),
          type: RecordType.POSITIVE,
          title: 'テスト記録',
          content: 'これはテスト用の支援記録です。',
          tags: ['テスト', '単体テスト'],
          createdBy: 'test-user'
        };

        const result = await supportRecordService.createRecord(recordData);

        expect(result).toBeDefined();
        expect(result.title).toBe('テスト記録');
        expect(result.type).toBe(RecordType.POSITIVE);
        expect(result.tags).toEqual(['テスト', '単体テスト']);

        testRecordId = result.id;
      });

      it('関連記録IDを設定できること', async () => {
        const responseRecord = {
          clientId: testClientId,
          date: new Date(),
          type: RecordType.RESPONSE,
          title: '対応記録',
          content: '問題に対する対応を実施しました。',
          tags: ['対応'],
          createdBy: 'test-user',
          relatedRecordId: testRecordId
        };

        const result = await supportRecordService.createRecord(responseRecord);

        expect(result.relatedRecordId).toBe(testRecordId);
      });
    });

    describe('getRecords', () => {
      it('対象者の記録を取得できること', async () => {
        const result = await supportRecordService.getRecords(testClientId, {
          page: 1,
          limit: 10
        });

        expect(result.records.length).toBeGreaterThan(0);
        expect(result.records[0].clientId).toBe(testClientId);
      });

      it('記録タイプでフィルタリングできること', async () => {
        const result = await supportRecordService.getRecords(testClientId, {
          type: RecordType.POSITIVE,
          page: 1,
          limit: 10
        });

        result.records.forEach(record => {
          expect(record.type).toBe(RecordType.POSITIVE);
        });
      });

      it('日付範囲でフィルタリングできること', async () => {
        const today = new Date();
        const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);

        const result = await supportRecordService.getRecords(testClientId, {
          startDate: yesterday,
          endDate: today,
          page: 1,
          limit: 10
        });

        result.records.forEach(record => {
          expect(record.date >= yesterday).toBe(true);
          expect(record.date <= today).toBe(true);
        });
      });
    });

    describe('searchRecords', () => {
      it('キーワードで検索できること', async () => {
        const result = await supportRecordService.searchRecords({
          keyword: 'テスト',
          page: 1,
          limit: 10
        });

        expect(result.records.length).toBeGreaterThan(0);
        result.records.forEach(record => {
          expect(
            record.title.includes('テスト') || 
            record.content.includes('テスト')
          ).toBe(true);
        });
      });

      it('タグで検索できること', async () => {
        const result = await supportRecordService.searchRecords({
          tags: ['テスト'],
          page: 1,
          limit: 10
        });

        expect(result.records.length).toBeGreaterThan(0);
        result.records.forEach(record => {
          expect(record.tags).toContain('テスト');
        });
      });
    });

    describe('updateRecord', () => {
      it('記録を更新できること', async () => {
        const updateData = {
          title: '更新されたテスト記録',
          content: '内容が更新されました。',
          tags: ['更新', 'テスト']
        };

        const result = await supportRecordService.updateRecord(testRecordId, updateData);

        expect(result.title).toBe('更新されたテスト記録');
        expect(result.content).toBe('内容が更新されました。');
        expect(result.tags).toEqual(['更新', 'テスト']);
      });
    });

    describe('getRecordHistory', () => {
      it('記録の編集履歴を取得できること', async () => {
        const history = await supportRecordService.getRecordHistory(testRecordId);

        expect(history.length).toBeGreaterThan(0);
        expect(history[0].recordId).toBe(testRecordId);
        expect(history[0].action).toBe('UPDATE');
      });
    });
  });

  describe('Neo4jService', () => {
    describe('executeQuery', () => {
      it('Cypherクエリを実行できること', async () => {
        const query = `
          CREATE (n:TestNode {
            id: $id,
            name: $name,
            testData: true
          })
          RETURN n
        `;
        const params = { id: 'test-node-1', name: 'テストノード' };

        const result = await neo4jService.executeQuery(query, params);

        expect(result).toBeDefined();
        expect(result.length).toBe(1);
        expect(result[0].n.properties.name).toBe('テストノード');
      });

      it('複雑なクエリを実行できること', async () => {
        // テストデータを作成
        await neo4jService.executeQuery(`
          CREATE (c:Client {id: 'client-test', name: 'テスト対象者', testData: true})
          CREATE (s:Supporter {id: 'supporter-test', name: 'テスト支援者', testData: true})
          CREATE (f:Facility {id: 'facility-test', name: 'テスト施設', testData: true})
          CREATE (c)-[:SUPPORTED_BY {since: '2024-01-01', testData: true}]->(s)
          CREATE (c)-[:USES_SERVICE {frequency: '週3回', testData: true}]->(f)
        `, {});

        // 関係性を検索
        const query = `
          MATCH (c:Client {id: 'client-test'})-[r1:SUPPORTED_BY]->(s:Supporter)
          MATCH (c)-[r2:USES_SERVICE]->(f:Facility)
          WHERE c.testData = true
          RETURN c.name as clientName, s.name as supporterName, f.name as facilityName, r2.frequency as frequency
        `;

        const result = await neo4jService.executeQuery(query, {});

        expect(result.length).toBe(1);
        expect(result[0].clientName).toBe('テスト対象者');
        expect(result[0].supporterName).toBe('テスト支援者');
        expect(result[0].facilityName).toBe('テスト施設');
        expect(result[0].frequency).toBe('週3回');
      });

      it('無効なクエリでエラーが発生すること', async () => {
        const invalidQuery = 'INVALID CYPHER SYNTAX';

        await expect(neo4jService.executeQuery(invalidQuery, {})).rejects.toThrow();
      });
    });

    describe('getSupportNetwork', () => {
      it('支援ネットワークを取得できること', async () => {
        const network = await neo4jService.getSupportNetwork('client-test');

        expect(network).toBeDefined();
        expect(network.nodes.length).toBeGreaterThan(0);
        expect(network.relationships.length).toBeGreaterThan(0);

        // クライアントノードが含まれることを確認
        const clientNode = network.nodes.find(node => node.type === 'client');
        expect(clientNode).toBeDefined();
      });
    });
  });

  describe('RedisService', () => {
    describe('caching', () => {
      it('データをキャッシュできること', async () => {
        const key = 'test-cache-key';
        const data = { message: 'テストデータ', timestamp: Date.now() };

        await redisService.set(key, JSON.stringify(data), 60);
        const cached = await redisService.get(key);

        expect(cached).toBeDefined();
        expect(JSON.parse(cached!)).toEqual(data);
      });

      it('TTLが機能すること', async () => {
        const key = 'test-ttl-key';
        const data = 'TTLテストデータ';

        await redisService.set(key, data, 1); // 1秒で期限切れ
        
        // すぐに取得できることを確認
        let cached = await redisService.get(key);
        expect(cached).toBe(data);

        // 2秒待って期限切れを確認
        await new Promise(resolve => setTimeout(resolve, 2000));
        cached = await redisService.get(key);
        expect(cached).toBeNull();
      });

      it('キーを削除できること', async () => {
        const key = 'test-delete-key';
        const data = '削除テストデータ';

        await redisService.set(key, data);
        await redisService.del(key);
        
        const cached = await redisService.get(key);
        expect(cached).toBeNull();
      });
    });

    describe('session management', () => {
      it('セッションを管理できること', async () => {
        const sessionId = 'test-session-123';
        const sessionData = {
          userId: 'user-123',
          role: 'supporter',
          loginTime: Date.now()
        };

        await redisService.setSession(sessionId, sessionData, 3600);
        const retrieved = await redisService.getSession(sessionId);

        expect(retrieved).toEqual(sessionData);
      });

      it('セッションを無効化できること', async () => {
        const sessionId = 'test-session-456';
        const sessionData = { userId: 'user-456' };

        await redisService.setSession(sessionId, sessionData, 3600);
        await redisService.invalidateSession(sessionId);
        
        const retrieved = await redisService.getSession(sessionId);
        expect(retrieved).toBeNull();
      });
    });
  });

  describe('AnalyticsService', () => {
    describe('getStatistics', () => {
      it('統計情報を取得できること', async () => {
        const stats = await analyticsService.getStatistics();

        expect(stats).toBeDefined();
        expect(stats.clientStats).toBeDefined();
        expect(stats.recordStats).toBeDefined();
        expect(stats.clientStats.total).toBeGreaterThanOrEqual(0);
        expect(stats.recordStats.total).toBeGreaterThanOrEqual(0);
      });
    });

    describe('getPeriodReport', () => {
      it('期間レポートを生成できること', async () => {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 30);
        const endDate = new Date();

        const report = await analyticsService.getPeriodReport(startDate, endDate);

        expect(report).toBeDefined();
        expect(report.summary).toBeDefined();
        expect(report.trends).toBeDefined();
        expect(report.period.start).toEqual(startDate);
        expect(report.period.end).toEqual(endDate);
      });
    });

    describe('getClientAnalytics', () => {
      it('対象者分析データを取得できること', async () => {
        const analytics = await analyticsService.getClientAnalytics(testClientId);

        expect(analytics).toBeDefined();
        expect(analytics.clientId).toBe(testClientId);
        expect(analytics.recordCount).toBeGreaterThanOrEqual(0);
        expect(analytics.recordsByType).toBeDefined();
      });
    });
  });

  describe('ReportExportService', () => {
    describe('exportToCSV', () => {
      it('CSVレポートを生成できること', async () => {
        const clients = await clientService.searchClients({ page: 1, limit: 10 });
        const csvData = await reportExportService.exportClientsToCSV(clients.clients);

        expect(csvData).toBeDefined();
        expect(typeof csvData).toBe('string');
        expect(csvData).toContain('firstName,lastName');
        expect(csvData).toContain('太郎');
      });
    });

    describe('generatePDFReport', () => {
      it('PDFレポートを生成できること', async () => {
        const reportData = {
          title: 'テストレポート',
          clientId: testClientId,
          includeRecords: true,
          period: {
            start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            end: new Date()
          }
        };

        const pdfBuffer = await reportExportService.generatePDFReport(reportData);

        expect(pdfBuffer).toBeDefined();
        expect(Buffer.isBuffer(pdfBuffer)).toBe(true);
        expect(pdfBuffer.length).toBeGreaterThan(0);
      });
    });
  });

  describe('AuditService', () => {
    describe('log', () => {
      it('監査ログを記録できること', async () => {
        const logData = {
          userId: 'test-user',
          action: 'CREATE_CLIENT',
          resource: 'client',
          resourceId: testClientId,
          details: { message: 'テスト対象者を作成しました' }
        };

        await auditLogger.log(logData);

        // ログが記録されたことを確認
        const logs = await prisma.auditLog.findMany({
          where: { userId: 'test-user' },
          orderBy: { createdAt: 'desc' },
          take: 1
        });

        expect(logs.length).toBe(1);
        expect(logs[0].action).toBe('CREATE_CLIENT');
        expect(logs[0].resourceId).toBe(testClientId);
      });

      it('複数の監査ログを記録できること', async () => {
        const actions = ['READ_CLIENT', 'UPDATE_CLIENT', 'DELETE_CLIENT'];
        
        for (const action of actions) {
          await auditLogger.log({
            userId: 'test-user',
            action,
            resource: 'client',
            resourceId: testClientId
          });
        }

        const logs = await prisma.auditLog.findMany({
          where: { userId: 'test-user' },
          orderBy: { createdAt: 'desc' }
        });

        expect(logs.length).toBeGreaterThanOrEqual(actions.length);
      });
    });

    describe('getAuditLogs', () => {
      it('監査ログを取得できること', async () => {
        const logs = await auditLogger.getAuditLogs({
          userId: 'test-user',
          page: 1,
          limit: 10
        });

        expect(logs.logs.length).toBeGreaterThan(0);
        expect(logs.total).toBeGreaterThan(0);
        expect(logs.logs[0].userId).toBe('test-user');
      });

      it('リソース別でフィルタリングできること', async () => {
        const logs = await auditLogger.getAuditLogs({
          resource: 'client',
          page: 1,
          limit: 10
        });

        logs.logs.forEach(log => {
          expect(log.resource).toBe('client');
        });
      });
    });
  });
});