import { MockPrismaClient, MockNeo4jDriver, MockRedisClient, createTestUser, createTestClient, createAuthHeaders } from './test-setup';

describe('テストセットアップ検証', () => {
  it('MockPrismaClientが正常に動作すること', () => {
    const mockPrisma = new MockPrismaClient();
    
    expect(mockPrisma.user.create).toBeDefined();
    expect(mockPrisma.client.findMany).toBeDefined();
    expect(mockPrisma.$connect).toBeDefined();
    
    // Mock function calls
    mockPrisma.user.create.mockResolvedValue({ id: 'test-user' });
    expect(mockPrisma.user.create).toHaveBeenCalledTimes(0);
  });

  it('MockNeo4jDriverが正常に動作すること', () => {
    const mockNeo4j = new MockNeo4jDriver();
    
    expect(mockNeo4j.session).toBeDefined();
    expect(mockNeo4j.close).toBeDefined();
    
    const session = mockNeo4j.session();
    expect(session.run).toBeDefined();
    expect(session.close).toBeDefined();
  });

  it('MockRedisClientが正常に動作すること', () => {
    const mockRedis = new MockRedisClient();
    
    expect(mockRedis.get).toBeDefined();
    expect(mockRedis.set).toBeDefined();
    expect(mockRedis.connect).toBeDefined();
    
    mockRedis.get.mockResolvedValue('test-value');
    expect(mockRedis.get).toHaveBeenCalledTimes(0);
  });

  it('テストデータファクトリが正常に動作すること', () => {
    const user = createTestUser();
    expect(user.id).toBe('test-user-1');
    expect(user.username).toBe('testuser');
    expect(user.role).toBe('supporter');
    
    const client = createTestClient();
    expect(client.id).toBe('test-client-1');
    expect(client.firstName).toBe('太郎');
    expect(client.lastName).toBe('田中');
    
    const customUser = createTestUser({ role: 'admin', username: 'admin' });
    expect(customUser.role).toBe('admin');
    expect(customUser.username).toBe('admin');
  });

  it('認証ヘッダーが正常に生成されること', () => {
    const headers = createAuthHeaders();
    expect(headers.Authorization).toContain('Bearer ');
    expect(headers['Content-Type']).toBe('application/json');
    
    const customHeaders = createAuthHeaders({ role: 'admin' });
    expect(customHeaders.Authorization).toContain('Bearer ');
  });

  it('環境変数が正しく設定されること', () => {
    expect(process.env.NODE_ENV).toBe('test');
    expect(process.env.JWT_SECRET).toBe('test-jwt-secret-key-for-testing-purposes-only');
    expect(process.env.DATABASE_URL).toContain('postgresql://');
  });
});