import './setup';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { authenticateToken, requireRole, requirePermission, AuthenticatedRequest } from '../middleware/auth';
import { Response, NextFunction } from 'express';

// Mock Prisma
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    auditLog: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    $disconnect: jest.fn(),
  })),
  UserRole: {
    ADMIN: 'ADMIN',
    SUPPORTER: 'SUPPORTER',
    VIEWER: 'VIEWER',
  },
}));

describe('認証ミドルウェア', () => {
  let mockRequest: Partial<AuthenticatedRequest>;
  let mockResponse: Partial<Response>;
  let nextFunction: NextFunction;

  beforeEach(() => {
    mockRequest = {
      headers: {},
      ip: '127.0.0.1',
      path: '/test',
      get: jest.fn().mockReturnValue('test-user-agent'),
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    nextFunction = jest.fn();
  });

  describe('authenticateToken', () => {
    it('有効なトークンで認証が成功すること', () => {
      const testPayload = {
        id: 'user-123',
        username: 'testuser',
        role: 'SUPPORTER',
        permissions: ['clients:read']
      };

      const token = jwt.sign(testPayload, process.env.JWT_SECRET!);
      mockRequest.headers = {
        authorization: `Bearer ${token}`
      };

      authenticateToken(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(nextFunction).toHaveBeenCalled();
      expect(mockRequest.user).toEqual(testPayload);
    });

    it('トークンがない場合に401エラーが返されること', () => {
      authenticateToken(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Unauthorized',
        message: '認証トークンが必要です'
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('無効なトークンで401エラーが返されること', () => {
      mockRequest.headers = {
        authorization: 'Bearer invalid-token'
      };

      authenticateToken(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Invalid Token',
        message: '無効な認証トークンです'
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('期限切れトークンで401エラーが返されること', () => {
      const expiredToken = jwt.sign(
        { id: 'user-123', username: 'testuser', role: 'supporter' },
        process.env.JWT_SECRET!,
        { expiresIn: '-1h' } // 1時間前に期限切れ
      );

      mockRequest.headers = {
        authorization: `Bearer ${expiredToken}`
      };

      authenticateToken(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Token Expired',
        message: '認証トークンの有効期限が切れています'
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });
  });

  describe('requireRole', () => {
    beforeEach(() => {
      mockRequest.user = {
        id: 'user-123',
        username: 'testuser',
        role: 'supporter',
        permissions: ['clients:read']
      };
    });

    it('適切なロールでアクセスが許可されること', () => {
      const middleware = requireRole(['supporter', 'admin']);
      middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(nextFunction).toHaveBeenCalled();
    });

    it('不適切なロールでアクセスが拒否されること', () => {
      const middleware = requireRole(['admin']);
      middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Forbidden',
        message: 'このリソースにアクセスする権限がありません'
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('認証されていないユーザーでアクセスが拒否されること', () => {
      mockRequest.user = undefined;
      const middleware = requireRole(['supporter']);
      middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(nextFunction).not.toHaveBeenCalled();
    });
  });

  describe('requirePermission', () => {
    beforeEach(() => {
      mockRequest.user = {
        id: 'user-123',
        username: 'testuser',
        role: 'supporter',
        permissions: ['clients:read', 'records:create']
      };
    });

    it('適切な権限でアクセスが許可されること', () => {
      const middleware = requirePermission('clients:read');
      middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(nextFunction).toHaveBeenCalled();
    });

    it('不適切な権限でアクセスが拒否されること', () => {
      const middleware = requirePermission('users:delete');
      middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Forbidden',
        message: 'このリソースにアクセスする権限がありません'
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('認証されていないユーザーでアクセスが拒否されること', () => {
      mockRequest.user = undefined;
      const middleware = requirePermission('clients:read');
      middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(nextFunction).not.toHaveBeenCalled();
    });
  });
});

describe('パスワードハッシュ化', () => {
  it('パスワードが正しくハッシュ化されること', async () => {
    const password = 'TestPassword123!';
    const hashedPassword = await bcrypt.hash(password, 12);

    expect(hashedPassword).not.toBe(password);
    expect(hashedPassword.length).toBeGreaterThan(50);
  });

  it('ハッシュ化されたパスワードが正しく検証されること', async () => {
    const password = 'TestPassword123!';
    const hashedPassword = await bcrypt.hash(password, 12);

    const isValid = await bcrypt.compare(password, hashedPassword);
    expect(isValid).toBe(true);

    const isInvalid = await bcrypt.compare('WrongPassword', hashedPassword);
    expect(isInvalid).toBe(false);
  });
});

describe('JWTトークン', () => {
  const testPayload = {
    id: 'user-123',
    username: 'testuser',
    role: 'supporter',
    permissions: ['clients:read']
  };

  it('JWTトークンが正しく生成されること', () => {
    const token = jwt.sign(testPayload, process.env.JWT_SECRET!);
    expect(typeof token).toBe('string');
    expect(token.split('.')).toHaveLength(3);
  });

  it('JWTトークンが正しく検証されること', () => {
    const token = jwt.sign(testPayload, process.env.JWT_SECRET!);
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;

    expect(decoded.id).toBe(testPayload.id);
    expect(decoded.username).toBe(testPayload.username);
    expect(decoded.role).toBe(testPayload.role);
  });

  it('無効なシークレットでトークン検証が失敗すること', () => {
    const token = jwt.sign(testPayload, process.env.JWT_SECRET!);

    expect(() => {
      jwt.verify(token, 'wrong-secret');
    }).toThrow();
  });
});