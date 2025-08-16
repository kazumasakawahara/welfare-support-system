import { PrismaClient } from '@prisma/client';
import { Driver } from 'neo4j-driver';
import { createClient } from 'redis';

// Mock implementations for testing
export class MockPrismaClient {
  user = {
    create: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  };

  client = {
    create: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  };

  supportRecord = {
    create: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  };

  auditLog = {
    create: jest.fn(),
    findMany: jest.fn(),
    deleteMany: jest.fn(),
  };

  attachment = {
    create: jest.fn(),
    findMany: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  };

  $connect = jest.fn().mockResolvedValue(undefined);
  $disconnect = jest.fn().mockResolvedValue(undefined);
  $transaction = jest.fn();
}

export class MockNeo4jDriver {
  session = jest.fn().mockReturnValue({
    run: jest.fn().mockResolvedValue({
      records: [],
      summary: { counters: {} }
    }),
    close: jest.fn().mockResolvedValue(undefined)
  });

  close = jest.fn().mockResolvedValue(undefined);
}

export class MockRedisClient {
  get = jest.fn();
  set = jest.fn();
  del = jest.fn();
  exists = jest.fn();
  expire = jest.fn();
  connect = jest.fn().mockResolvedValue(undefined);
  disconnect = jest.fn().mockResolvedValue(undefined);
  isOpen = true;
}

// Global test setup
export const setupTestEnvironment = () => {
  // Mock environment variables
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing-purposes-only';
  process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test_db';
  process.env.NEO4J_URI = 'bolt://localhost:7687';
  process.env.NEO4J_USERNAME = 'neo4j';
  process.env.NEO4J_PASSWORD = 'test';
  process.env.REDIS_URL = 'redis://localhost:6379';

  // Mock console methods to reduce noise
  global.console = {
    ...console,
    log: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };
};

// Test data factories
export const createTestUser = (overrides = {}) => ({
  id: 'test-user-1',
  username: 'testuser',
  email: 'test@example.com',
  role: 'supporter' as const,
  isActive: true,
  districtId: 'kitakyushu-kokura-kita',
  permissions: ['client:read', 'client:write', 'record:read', 'record:write'],
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides
});

export const createTestClient = (overrides = {}) => ({
  id: 'test-client-1',
  firstName: '太郎',
  lastName: '田中',
  firstNameKana: 'タロウ',
  lastNameKana: 'タナカ',
  dateOfBirth: new Date('1995-01-01'),
  gender: 'male' as const,
  address: '福岡県北九州市小倉北区',
  phoneNumber: '093-123-4567',
  emergencyContact: '093-123-4568',
  districtId: 'kitakyushu-kokura-kita',
  handbookType: 'intellectual' as const,
  handbookGrade: 'B1',
  handbookExpiry: new Date('2025-12-31'),
  supportLevel: 3,
  supportLevelExpiry: new Date('2025-06-30'),
  issuingAuthority: '北九州市',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides
});

export const createTestSupportRecord = (overrides = {}) => ({
  id: 'test-record-1',
  clientId: 'test-client-1',
  date: new Date(),
  type: 'general' as const,
  title: 'テスト記録',
  content: 'テスト用の支援記録です',
  tags: ['テスト', '日常'],
  createdBy: 'test-user-1',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides
});

// Mock JWT token for testing
export const createTestJWT = (payload = {}) => {
  const defaultPayload = {
    id: 'test-user-1',
    username: 'testuser',
    role: 'supporter',
    permissions: ['client:read', 'client:write', 'record:read', 'record:write'],
    districtId: 'kitakyushu-kokura-kita',
    ...payload
  };

  // For testing, we'll use a simple base64 encoded token
  return 'Bearer ' + Buffer.from(JSON.stringify(defaultPayload)).toString('base64');
};

// Helper to create authenticated request headers
export const createAuthHeaders = (userOverrides = {}) => ({
  'Authorization': createTestJWT(userOverrides),
  'Content-Type': 'application/json'
});