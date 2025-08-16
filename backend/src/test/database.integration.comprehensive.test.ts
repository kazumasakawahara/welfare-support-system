import { MockPrismaClient, MockNeo4jDriver, MockRedisClient } from './test-setup';
import { DatabaseService } from '../services/database.service';
import { Neo4jService } from '../services/neo4j.service';
import { RedisService } from '../services/redis.service';

// Mock the database services
const mockPrisma = new MockPrismaClient();
const mockNeo4j = new MockNeo4jDriver();
const mockRedis = new MockRedisClient();

jest.mock('../config/database', () => ({
  prisma: mockPrisma
}));

jest.mock('neo4j-driver', () => ({
  driver: jest.fn(() => mockNeo4j),
  auth: { basic: jest.fn() }
}));

jest.mock('redis', () => ({
  createClient: jest.fn(() => mockRedis)
}));

describe('データベース統合テスト', () => {
  let databaseService: DatabaseService;
  let neo4jService: Neo4jService;
  let redisService: RedisService;

  beforeEach(() => {
    databaseService = new DatabaseService();
    neo4jService = new Neo4jService();
    redisService = new RedisService();
    jest.clearAllMocks();
  });

  describe('PostgreSQL 統合テスト', () => {
    it('データベース接続が正常に確立されること', async () => {
      mockPrisma.$connect.mockResolvedValue(undefined);

      await expect(databaseService.connect()).resolves.not.toThrow();
      expect(mockPrisma.$connect).toHaveBeenCalled();
    });

    it('トランザクション処理が正常に動作すること', async () => {
      const mockTransaction = jest.fn().mockResolvedValue('transaction-result');
      mockPrisma.$transaction.mockImplementation(mockTransaction);

      const operations = [
        mockPrisma.client.create({ data: { firstName: '太郎' } }),
        mockPrisma.supportRecord.create({ data: { title: 'テスト記録' } })
      ];

      const result = await databaseService.executeTransaction(operations);

      expect(mockPrisma.$transaction).toHaveBeenCalledWith(operations);
      expect(result).toBe('transaction-result');
    });

    it('データベースエラーが適切にハンドリングされること', async () => {
      const dbError = new Error('Database connection failed');
      (dbError as any).code = 'P1001';
      mockPrisma.$connect.mockRejectedValue(dbError);

      await expect(databaseService.connect()).rejects.toThrow('Database connection failed');
    });

    it('重複データエラーが適切にハンドリングされること', async () => {
      const duplicateError = new Error('Unique constraint failed');
      (duplicateError as any).code = 'P2002';
      mockPrisma.client.create.mockRejectedValue(duplicateError);

      await expect(
        databaseService.createClient({ firstName: '太郎', lastName: '田中' })
      ).rejects.toThrow('データの重複エラーが発生しました');
    });
  });

  describe('Neo4j 統合テスト', () => {
    it('Neo4jドライバーが正常に初期化されること', async () => {
      await expect(neo4jService.connect()).resolves.not.toThrow();
      expect(mockNeo4j.session).toBeDefined();
    });

    it('Cypherクエリが正常に実行されること', async () => {
      const mockSession = {
        run: jest.fn().mockResolvedValue({
          records: [
            {
              get: jest.fn().mockReturnValue({
                properties: { id: 'client-1', name: '田中太郎' }
              })
            }
          ],
          summary: { counters: { nodesCreated: 1 } }
        }),
        close: jest.fn()
      };

      mockNeo4j.session.mockReturnValue(mockSession);

      const query = 'CREATE (c:Client {id: $id, name: $name}) RETURN c';
      const params = { id: 'client-1', name: '田中太郎' };

      const result = await neo4jService.runQuery(query, params);

      expect(mockSession.run).toHaveBeenCalledWith(query, params);
      expect(result.records).toHaveLength(1);
      expect(mockSession.close).toHaveBeenCalled();
    });

    it('支援ネットワークグラフが正常に作成されること', async () => {
      const mockSession = {
        run: jest.fn().mockResolvedValue({
          records: [],
          summary: { counters: { nodesCreated: 3, relationshipsCreated: 2 } }
        }),
        close: jest.fn()
      };

      mockNeo4j.session.mockReturnValue(mockSession);

      const networkData = {
        clientId: 'client-1',
        supporters: ['supporter-1', 'supporter-2'],
        services: ['service-1']
      };

      await neo4jService.createSupportNetwork(networkData);

      expect(mockSession.run).toHaveBeenCalledTimes(3); // Client, Supporters, Services
      expect(mockSession.close).toHaveBeenCalled();
    });

    it('Neo4jクエリエラーが適切にハンドリングされること', async () => {
      const syntaxError = new Error('Invalid syntax');
      (syntaxError as any).code = 'Neo.ClientError.Statement.SyntaxError';

      const mockSession = {
        run: jest.fn().mockRejectedValue(syntaxError),
        close: jest.fn()
      };

      mockNeo4j.session.mockReturnValue(mockSession);

      await expect(
        neo4jService.runQuery('INVALID CYPHER QUERY')
      ).rejects.toThrow('クエリの構文エラーです');

      expect(mockSession.close).toHaveBeenCalled();
    });

    it('複雑な関係性検索が正常に動作すること', async () => {
      const mockSession = {
        run: jest.fn().mockResolvedValue({
          records: [
            {
              get: jest.fn()
                .mockReturnValueOnce({ properties: { id: 'client-1', name: '田中太郎' } })
                .mockReturnValueOnce({ properties: { id: 'supporter-1', name: '佐藤花子' } })
                .mockReturnValueOnce({ type: 'SUPPORTS', properties: { since: '2023-01-01' } })
            }
          ],
          summary: {}
        }),
        close: jest.fn()
      };

      mockNeo4j.session.mockReturnValue(mockSession);

      const query = `
        MATCH (c:Client {id: $clientId})-[r:SUPPORTS]-(s:Supporter)
        RETURN c, s, r
      `;

      const result = await neo4jService.getSupportNetwork('client-1');

      expect(mockSession.run).toHaveBeenCalledWith(
        expect.stringContaining('MATCH'),
        { clientId: 'client-1' }
      );
      expect(result.nodes).toBeDefined();
      expect(result.relationships).toBeDefined();
    });
  });

  describe('Redis 統合テスト', () => {
    it('Redis接続が正常に確立されること', async () => {
      mockRedis.connect.mockResolvedValue(undefined);

      await expect(redisService.connect()).resolves.not.toThrow();
      expect(mockRedis.connect).toHaveBeenCalled();
    });

    it('キャッシュの設定と取得が正常に動作すること', async () => {
      const key = 'client:client-1';
      const value = { id: 'client-1', name: '田中太郎' };
      const serializedValue = JSON.stringify(value);

      mockRedis.set.mockResolvedValue('OK');
      mockRedis.get.mockResolvedValue(serializedValue);

      await redisService.set(key, value, 3600);
      const result = await redisService.get(key);

      expect(mockRedis.set).toHaveBeenCalledWith(key, serializedValue, { EX: 3600 });
      expect(mockRedis.get).toHaveBeenCalledWith(key);
      expect(result).toEqual(value);
    });

    it('キャッシュの削除が正常に動作すること', async () => {
      const key = 'client:client-1';
      mockRedis.del.mockResolvedValue(1);

      const result = await redisService.delete(key);

      expect(mockRedis.del).toHaveBeenCalledWith(key);
      expect(result).toBe(true);
    });

    it('セッション管理が正常に動作すること', async () => {
      const sessionId = 'session-123';
      const sessionData = {
        userId: 'user-1',
        role: 'supporter',
        loginTime: new Date().toISOString()
      };

      mockRedis.set.mockResolvedValue('OK');
      mockRedis.get.mockResolvedValue(JSON.stringify(sessionData));
      mockRedis.expire.mockResolvedValue(1);

      await redisService.setSession(sessionId, sessionData);
      const result = await redisService.getSession(sessionId);

      expect(mockRedis.set).toHaveBeenCalledWith(
        `session:${sessionId}`,
        JSON.stringify(sessionData)
      );
      expect(mockRedis.expire).toHaveBeenCalledWith(`session:${sessionId}`, 86400);
      expect(result).toEqual(sessionData);
    });

    it('Redis接続エラーが適切にハンドリングされること', async () => {
      const connectionError = new Error('Redis connection failed');
      mockRedis.connect.mockRejectedValue(connectionError);

      await expect(redisService.connect()).rejects.toThrow('Redis connection failed');
    });
  });

  describe('データベース間連携テスト', () => {
    it('PostgreSQLとNeo4jの同期処理が正常に動作すること', async () => {
      // PostgreSQLに対象者を作成
      const clientData = {
        id: 'client-1',
        firstName: '太郎',
        lastName: '田中',
        districtId: 'kitakyushu-kokura-kita'
      };

      mockPrisma.client.create.mockResolvedValue(clientData);

      // Neo4jにノードを作成
      const mockSession = {
        run: jest.fn().mockResolvedValue({
          records: [],
          summary: { counters: { nodesCreated: 1 } }
        }),
        close: jest.fn()
      };

      mockNeo4j.session.mockReturnValue(mockSession);

      // 統合処理実行
      await databaseService.createClientWithGraph(clientData);

      expect(mockPrisma.client.create).toHaveBeenCalledWith({ data: clientData });
      expect(mockSession.run).toHaveBeenCalledWith(
        expect.stringContaining('CREATE'),
        expect.objectContaining({ id: clientData.id })
      );
    });

    it('データベース間の整合性エラーが適切にハンドリングされること', async () => {
      const clientData = { id: 'client-1', firstName: '太郎' };

      // PostgreSQLは成功
      mockPrisma.client.create.mockResolvedValue(clientData);

      // Neo4jでエラー
      const mockSession = {
        run: jest.fn().mockRejectedValue(new Error('Neo4j error')),
        close: jest.fn()
      };

      mockNeo4j.session.mockReturnValue(mockSession);

      // ロールバック処理
      mockPrisma.client.delete.mockResolvedValue(clientData);

      await expect(
        databaseService.createClientWithGraph(clientData)
      ).rejects.toThrow('Neo4j error');

      // ロールバックが実行されることを確認
      expect(mockPrisma.client.delete).toHaveBeenCalledWith({
        where: { id: clientData.id }
      });
    });

    it('キャッシュ無効化が適切に動作すること', async () => {
      const clientId = 'client-1';
      const updateData = { firstName: '次郎' };

      mockPrisma.client.update.mockResolvedValue({ id: clientId, ...updateData });
      mockRedis.del.mockResolvedValue(1);

      await databaseService.updateClientWithCacheInvalidation(clientId, updateData);

      expect(mockPrisma.client.update).toHaveBeenCalled();
      expect(mockRedis.del).toHaveBeenCalledWith(`client:${clientId}`);
    });
  });

  describe('北九州市特有のデータベース機能', () => {
    it('北九州市の行政区データが正しく管理されること', async () => {
      const kitakyushuDistricts = [
        { id: 'kitakyushu-moji', name: '門司区' },
        { id: 'kitakyushu-kokura-kita', name: '小倉北区' },
        { id: 'kitakyushu-kokura-minami', name: '小倉南区' },
        { id: 'kitakyushu-wakamatsu', name: '若松区' },
        { id: 'kitakyushu-yahata-higashi', name: '八幡東区' },
        { id: 'kitakyushu-yahata-nishi', name: '八幡西区' },
        { id: 'kitakyushu-tobata', name: '戸畑区' }
      ];

      mockPrisma.district = {
        findMany: jest.fn().mockResolvedValue(kitakyushuDistricts)
      };

      const result = await databaseService.getKitakyushuDistricts();

      expect(result).toHaveLength(7);
      expect(result).toEqual(kitakyushuDistricts);
    });

    it('北九州市の障害福祉サービス事業所データが正しく管理されること', async () => {
      const mockSession = {
        run: jest.fn().mockResolvedValue({
          records: [
            {
              get: jest.fn().mockReturnValue({
                properties: {
                  id: 'facility-1',
                  name: 'あおぞら作業所',
                  type: '就労継続支援B型',
                  district: '小倉北区'
                }
              })
            }
          ],
          summary: {}
        }),
        close: jest.fn()
      };

      mockNeo4j.session.mockReturnValue(mockSession);

      const result = await neo4jService.getKitakyushuFacilities();

      expect(mockSession.run).toHaveBeenCalledWith(
        expect.stringContaining('MATCH (f:Facility)'),
        expect.objectContaining({ city: '北九州市' })
      );
      expect(result).toHaveLength(1);
    });
  });
});