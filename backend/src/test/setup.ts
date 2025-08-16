import dotenv from 'dotenv';
import { setupTestEnvironment, MockPrismaClient, MockNeo4jDriver, MockRedisClient } from './test-setup';

// Load test environment variables
dotenv.config({ path: '.env.test' });

// Setup test environment
setupTestEnvironment();

// Mock database clients globally
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => new MockPrismaClient())
}));

jest.mock('neo4j-driver', () => ({
  driver: jest.fn().mockImplementation(() => new MockNeo4jDriver()),
  auth: {
    basic: jest.fn()
  }
}));

jest.mock('redis', () => ({
  createClient: jest.fn().mockImplementation(() => new MockRedisClient())
}));

// Mock JWT verification for tests
jest.mock('jsonwebtoken', () => ({
  sign: jest.fn().mockReturnValue('mock-jwt-token'),
  verify: jest.fn().mockImplementation((token: string) => {
    if (token === 'invalid-token') {
      throw new Error('Invalid token');
    }
    if (token === 'expired-token') {
      const error = new Error('Token expired');
      error.name = 'TokenExpiredError';
      throw error;
    }
    // Decode base64 token for testing
    try {
      const payload = JSON.parse(Buffer.from(token, 'base64').toString());
      return payload;
    } catch {
      return {
        id: 'test-user-1',
        username: 'testuser',
        role: 'supporter',
        permissions: ['client:read', 'client:write', 'record:read', 'record:write'],
        districtId: 'kitakyushu-kokura-kita'
      };
    }
  }),
  TokenExpiredError: class extends Error {
    name = 'TokenExpiredError';
  },
  JsonWebTokenError: class extends Error {
    name = 'JsonWebTokenError';
  }
}));

// Mock bcrypt for password hashing
jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('hashed-password'),
  compare: jest.fn().mockImplementation((password: string, hash: string) => {
    return Promise.resolve(password === 'correct-password');
  })
}));