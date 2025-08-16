import './setup';
import { Response, NextFunction } from 'express';
import { 
  hasPermission, 
  requirePermission, 
  requireAnyPermission,
  requireOwnershipOrAdmin,
  requireDistrictAccess,
  getUserPermissions,
  checkUserPermissions,
  Resource, 
  Action,
  ROLE_PERMISSIONS
} from '../middleware/rbac';
import { AuthenticatedRequest } from '../middleware/auth';

// Mock audit service
jest.mock('../services/auditService', () => ({
  auditLogger: {
    log: jest.fn().mockResolvedValue(undefined)
  }
}));

describe('RBAC システム', () => {
  describe('hasPermission', () => {
    it('管理者が全ての権限を持つこと', () => {
      expect(hasPermission('admin', Resource.USER, Action.CREATE)).toBe(true);
      expect(hasPermission('admin', Resource.USER, Action.DELETE)).toBe(true);
      expect(hasPermission('admin', Resource.CLIENT, Action.DELETE)).toBe(true);
      expect(hasPermission('admin', Resource.AUDIT, Action.READ)).toBe(true);
    });

    it('支援者が適切な権限を持つこと', () => {
      expect(hasPermission('supporter', Resource.CLIENT, Action.CREATE)).toBe(true);
      expect(hasPermission('supporter', Resource.CLIENT, Action.READ)).toBe(true);
      expect(hasPermission('supporter', Resource.CLIENT, Action.UPDATE)).toBe(true);
      expect(hasPermission('supporter', Resource.CLIENT, Action.DELETE)).toBe(false);
      expect(hasPermission('supporter', Resource.USER, Action.CREATE)).toBe(false);
      expect(hasPermission('supporter', Resource.AUDIT, Action.READ)).toBe(false);
    });

    it('閲覧者が読み取り権限のみ持つこと', () => {
      expect(hasPermission('viewer', Resource.CLIENT, Action.READ)).toBe(true);
      expect(hasPermission('viewer', Resource.RECORD, Action.READ)).toBe(true);
      expect(hasPermission('viewer', Resource.CLIENT, Action.CREATE)).toBe(false);
      expect(hasPermission('viewer', Resource.CLIENT, Action.UPDATE)).toBe(false);
      expect(hasPermission('viewer', Resource.CLIENT, Action.DELETE)).toBe(false);
    });

    it('条件付き権限が正しく動作すること', () => {
      // 自分の記録の場合（record の userId が現在のユーザーと同じ）
      const selfContext = { 
        userId: 'current-user',  // 現在のユーザーID（middleware で設定される）
        recordUserId: 'current-user'  // 記録の作成者ID
      };
      
      // 支援者は自分の記録のみ更新可能
      expect(hasPermission('supporter', Resource.RECORD, Action.UPDATE, selfContext)).toBe(true);
      expect(hasPermission('supporter', Resource.RECORD, Action.DELETE, selfContext)).toBe(true);
      
      // 他人の記録は更新不可（record の userId が異なる）
      const otherContext = { 
        userId: 'current-user',  // 現在のユーザーID
        recordUserId: 'other-user'  // 記録の作成者ID
      };
      expect(hasPermission('supporter', Resource.RECORD, Action.UPDATE, otherContext)).toBe(false);
    });

    it('存在しないロールで権限が拒否されること', () => {
      expect(hasPermission('unknown', Resource.CLIENT, Action.READ)).toBe(false);
    });
  });

  describe('requirePermission ミドルウェア', () => {
    let mockRequest: Partial<AuthenticatedRequest>;
    let mockResponse: Partial<Response>;
    let nextFunction: NextFunction;

    beforeEach(() => {
      mockRequest = {
        user: {
          id: 'user-123',
          username: 'testuser',
          role: 'supporter',
          permissions: [],
          districtId: 'district-1'
        },
        params: {},
        query: {},
        path: '/test',
        method: 'GET',
        ip: '127.0.0.1',
        get: jest.fn().mockReturnValue('test-user-agent')
      };
      mockResponse = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis()
      };
      nextFunction = jest.fn();
    });

    it('適切な権限でアクセスが許可されること', async () => {
      const middleware = requirePermission(Resource.CLIENT, Action.READ);
      await middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(nextFunction).toHaveBeenCalled();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('不適切な権限でアクセスが拒否されること', async () => {
      const middleware = requirePermission(Resource.USER, Action.CREATE);
      await middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Forbidden',
        message: 'このリソースにアクセスする権限がありません'
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('認証されていないユーザーでアクセスが拒否されること', async () => {
      mockRequest.user = undefined;
      const middleware = requirePermission(Resource.CLIENT, Action.READ);
      await middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(nextFunction).not.toHaveBeenCalled();
    });
  });

  describe('requireAnyPermission ミドルウェア', () => {
    let mockRequest: Partial<AuthenticatedRequest>;
    let mockResponse: Partial<Response>;
    let nextFunction: NextFunction;

    beforeEach(() => {
      mockRequest = {
        user: {
          id: 'user-123',
          username: 'testuser',
          role: 'supporter',
          permissions: [],
          districtId: 'district-1'
        },
        params: {},
        query: {},
        path: '/test',
        method: 'GET',
        ip: '127.0.0.1',
        get: jest.fn().mockReturnValue('test-user-agent')
      };
      mockResponse = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis()
      };
      nextFunction = jest.fn();
    });

    it('いずれかの権限でアクセスが許可されること', async () => {
      const permissions = [
        { resource: Resource.USER, action: Action.CREATE }, // 持っていない権限
        { resource: Resource.CLIENT, action: Action.READ }   // 持っている権限
      ];
      
      const middleware = requireAnyPermission(permissions);
      await middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(nextFunction).toHaveBeenCalled();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('全ての権限がない場合にアクセスが拒否されること', async () => {
      const permissions = [
        { resource: Resource.USER, action: Action.CREATE },
        { resource: Resource.USER, action: Action.DELETE }
      ];
      
      const middleware = requireAnyPermission(permissions);
      await middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(nextFunction).not.toHaveBeenCalled();
    });
  });

  describe('requireOwnershipOrAdmin ミドルウェア', () => {
    let mockRequest: Partial<AuthenticatedRequest>;
    let mockResponse: Partial<Response>;
    let nextFunction: NextFunction;

    beforeEach(() => {
      mockRequest = {
        user: {
          id: 'user-123',
          username: 'testuser',
          role: 'supporter',
          permissions: [],
          districtId: 'district-1'
        },
        params: { id: 'user-123' },
        path: '/test',
        method: 'GET',
        ip: '127.0.0.1',
        get: jest.fn().mockReturnValue('test-user-agent')
      };
      mockResponse = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis()
      };
      nextFunction = jest.fn();
    });

    it('自分のリソースにアクセスできること', async () => {
      const middleware = requireOwnershipOrAdmin();
      await middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(nextFunction).toHaveBeenCalled();
    });

    it('管理者が他人のリソースにアクセスできること', async () => {
      mockRequest.user!.role = 'admin';
      mockRequest.params = { id: 'other-user' };
      
      const middleware = requireOwnershipOrAdmin();
      await middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(nextFunction).toHaveBeenCalled();
    });

    it('一般ユーザーが他人のリソースにアクセスできないこと', async () => {
      mockRequest.params = { id: 'other-user' };
      
      const middleware = requireOwnershipOrAdmin();
      await middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(nextFunction).not.toHaveBeenCalled();
    });
  });

  describe('requireDistrictAccess ミドルウェア', () => {
    let mockRequest: Partial<AuthenticatedRequest>;
    let mockResponse: Partial<Response>;
    let nextFunction: NextFunction;

    beforeEach(() => {
      mockRequest = {
        user: {
          id: 'user-123',
          username: 'testuser',
          role: 'supporter',
          permissions: [],
          districtId: 'district-1'
        },
        params: { districtId: 'district-1' },
        body: {},
        path: '/test',
        method: 'GET',
        ip: '127.0.0.1',
        get: jest.fn().mockReturnValue('test-user-agent')
      };
      mockResponse = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis()
      };
      nextFunction = jest.fn();
    });

    it('同じ地域のデータにアクセスできること', async () => {
      const middleware = requireDistrictAccess();
      await middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(nextFunction).toHaveBeenCalled();
    });

    it('管理者が全地域にアクセスできること', async () => {
      mockRequest.user!.role = 'admin';
      mockRequest.params = { districtId: 'other-district' };
      
      const middleware = requireDistrictAccess();
      await middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(nextFunction).toHaveBeenCalled();
    });

    it('異なる地域のデータにアクセスできないこと', async () => {
      mockRequest.params = { districtId: 'other-district' };
      
      const middleware = requireDistrictAccess();
      await middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('地域未設定ユーザーがアクセスできないこと', async () => {
      mockRequest.user!.districtId = undefined;
      
      const middleware = requireDistrictAccess();
      await middleware(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(nextFunction).not.toHaveBeenCalled();
    });
  });

  describe('ユーティリティ関数', () => {
    it('getUserPermissions が正しい権限リストを返すこと', () => {
      const adminPermissions = getUserPermissions('admin');
      expect(adminPermissions).toContain('user:create');
      expect(adminPermissions).toContain('user:delete');
      expect(adminPermissions).toContain('audit:read');

      const supporterPermissions = getUserPermissions('supporter');
      expect(supporterPermissions).toContain('client:create');
      expect(supporterPermissions).not.toContain('user:create');
      expect(supporterPermissions).not.toContain('audit:read');

      const viewerPermissions = getUserPermissions('viewer');
      expect(viewerPermissions).toContain('client:read');
      expect(viewerPermissions).not.toContain('client:create');
    });

    it('checkUserPermissions が正しいチェック結果を返すこと', () => {
      const checks = [
        { resource: Resource.CLIENT, action: Action.READ },
        { resource: Resource.CLIENT, action: Action.CREATE },
        { resource: Resource.USER, action: Action.DELETE }
      ];

      const supporterResults = checkUserPermissions('supporter', checks);
      expect(supporterResults).toEqual([
        { resource: Resource.CLIENT, action: Action.READ, allowed: true },
        { resource: Resource.CLIENT, action: Action.CREATE, allowed: true },
        { resource: Resource.USER, action: Action.DELETE, allowed: false }
      ]);

      const viewerResults = checkUserPermissions('viewer', checks);
      expect(viewerResults).toEqual([
        { resource: Resource.CLIENT, action: Action.READ, allowed: true },
        { resource: Resource.CLIENT, action: Action.CREATE, allowed: false },
        { resource: Resource.USER, action: Action.DELETE, allowed: false }
      ]);
    });
  });

  describe('ロール定義', () => {
    it('全てのロールが定義されていること', () => {
      expect(ROLE_PERMISSIONS).toHaveProperty('admin');
      expect(ROLE_PERMISSIONS).toHaveProperty('supporter');
      expect(ROLE_PERMISSIONS).toHaveProperty('viewer');
    });

    it('管理者が最も多くの権限を持つこと', () => {
      const adminPermissions = ROLE_PERMISSIONS.admin;
      const supporterPermissions = ROLE_PERMISSIONS.supporter;
      const viewerPermissions = ROLE_PERMISSIONS.viewer;

      expect(adminPermissions.length).toBeGreaterThan(supporterPermissions.length);
      expect(supporterPermissions.length).toBeGreaterThan(viewerPermissions.length);
    });

    it('各ロールが適切なリソースアクセス権を持つこと', () => {
      // 管理者のみがユーザー削除権限を持つ
      const hasUserDelete = (role: string) => 
        ROLE_PERMISSIONS[role]?.some(p => p.resource === Resource.USER && p.action === Action.DELETE);
      
      expect(hasUserDelete('admin')).toBe(true);
      expect(hasUserDelete('supporter')).toBe(false);
      expect(hasUserDelete('viewer')).toBe(false);

      // 管理者のみが監査ログ読み取り権限を持つ
      const hasAuditRead = (role: string) =>
        ROLE_PERMISSIONS[role]?.some(p => p.resource === Resource.AUDIT && p.action === Action.READ);
      
      expect(hasAuditRead('admin')).toBe(true);
      expect(hasAuditRead('supporter')).toBe(false);
      expect(hasAuditRead('viewer')).toBe(false);
    });
  });
});