import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth';
import { logger } from '../utils/logger';
import { auditLogger } from '../services/auditService';

// リソース定義
export enum Resource {
  USER = 'user',
  CLIENT = 'client',
  RECORD = 'record',
  GRAPH = 'graph',
  REPORT = 'report',
  AUDIT = 'audit',
  SYSTEM = 'system'
}

// アクション定義
export enum Action {
  CREATE = 'create',
  READ = 'read',
  UPDATE = 'update',
  DELETE = 'delete',
  EXPORT = 'export',
  MANAGE = 'manage'
}

// 権限定義
export interface Permission {
  resource: Resource;
  action: Action;
  conditions?: PermissionCondition[];
}

// 権限条件
export interface PermissionCondition {
  field: string;
  operator: 'equals' | 'in' | 'not_equals' | 'not_in';
  value: any;
}

// ロール別権限マッピング
export const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  admin: [
    // ユーザー管理
    { resource: Resource.USER, action: Action.CREATE },
    { resource: Resource.USER, action: Action.READ },
    { resource: Resource.USER, action: Action.UPDATE },
    { resource: Resource.USER, action: Action.DELETE },
    
    // 対象者管理
    { resource: Resource.CLIENT, action: Action.CREATE },
    { resource: Resource.CLIENT, action: Action.READ },
    { resource: Resource.CLIENT, action: Action.UPDATE },
    { resource: Resource.CLIENT, action: Action.DELETE },
    
    // 記録管理
    { resource: Resource.RECORD, action: Action.CREATE },
    { resource: Resource.RECORD, action: Action.READ },
    { resource: Resource.RECORD, action: Action.UPDATE },
    { resource: Resource.RECORD, action: Action.DELETE },
    
    // グラフ管理
    { resource: Resource.GRAPH, action: Action.READ },
    { resource: Resource.GRAPH, action: Action.UPDATE },
    
    // レポート
    { resource: Resource.REPORT, action: Action.READ },
    { resource: Resource.REPORT, action: Action.EXPORT },
    
    // 監査ログ
    { resource: Resource.AUDIT, action: Action.READ },
    
    // システム管理
    { resource: Resource.SYSTEM, action: Action.MANAGE }
  ],
  
  supporter: [
    // 対象者管理（作成・読み取り・更新のみ）
    { resource: Resource.CLIENT, action: Action.CREATE },
    { resource: Resource.CLIENT, action: Action.READ },
    { resource: Resource.CLIENT, action: Action.UPDATE },
    
    // 記録管理（自分が作成した記録のみ更新・削除可能）
    { resource: Resource.RECORD, action: Action.CREATE },
    { resource: Resource.RECORD, action: Action.READ },
    { 
      resource: Resource.RECORD, 
      action: Action.UPDATE,
      conditions: [{ field: 'recordUserId', operator: 'equals', value: 'self' }]
    },
    { 
      resource: Resource.RECORD, 
      action: Action.DELETE,
      conditions: [{ field: 'recordUserId', operator: 'equals', value: 'self' }]
    },
    
    // グラフ（読み取り・更新）
    { resource: Resource.GRAPH, action: Action.READ },
    { resource: Resource.GRAPH, action: Action.UPDATE },
    
    // レポート（読み取りのみ）
    { resource: Resource.REPORT, action: Action.READ }
  ],
  
  viewer: [
    // 対象者（読み取りのみ）
    { resource: Resource.CLIENT, action: Action.READ },
    
    // 記録（読み取りのみ）
    { resource: Resource.RECORD, action: Action.READ },
    
    // グラフ（読み取りのみ）
    { resource: Resource.GRAPH, action: Action.READ },
    
    // レポート（読み取りのみ）
    { resource: Resource.REPORT, action: Action.READ }
  ]
};

/**
 * 権限チェック関数
 */
export function hasPermission(
  userRole: string,
  resource: Resource,
  action: Action,
  context?: any
): boolean {
  const permissions = ROLE_PERMISSIONS[userRole] || [];
  
  for (const permission of permissions) {
    if (permission.resource === resource && permission.action === action) {
      // 条件がない場合は許可
      if (!permission.conditions || permission.conditions.length === 0) {
        return true;
      }
      
      // 条件をチェック
      if (context && checkConditions(permission.conditions, context)) {
        return true;
      }
    }
  }
  
  return false;
}

/**
 * 権限条件チェック
 */
function checkConditions(conditions: PermissionCondition[], context: any): boolean {
  return conditions.every(condition => {
    const contextValue = context[condition.field];
    // 'self' means the current user's ID from context
    const conditionValue = condition.value === 'self' ? context.userId : condition.value;
    
    switch (condition.operator) {
      case 'equals':
        return contextValue === conditionValue;
      case 'not_equals':
        return contextValue !== conditionValue;
      case 'in':
        return Array.isArray(conditionValue) && conditionValue.includes(contextValue);
      case 'not_in':
        return Array.isArray(conditionValue) && !conditionValue.includes(contextValue);
      default:
        return false;
    }
  });
}

/**
 * リソース別権限チェックミドルウェア
 */
export function requirePermission(resource: Resource, action: Action) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      await auditLogger.log({
        action: 'UNAUTHORIZED_ACCESS',
        resource: resource,
        details: {
          requiredPermission: `${resource}:${action}`,
          path: req.path,
          method: req.method
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      return res.status(401).json({
        error: 'Unauthorized',
        message: '認証が必要です'
      });
    }

    // 権限チェック用のコンテキスト作成
    const context = {
      userId: req.user.id,
      userRole: req.user.role,
      ...req.params,
      ...req.query
    };

    const allowed = hasPermission(req.user.role, resource, action, context);

    if (!allowed) {
      logger.warn('権限不足でアクセス拒否', {
        userId: req.user.id,
        userRole: req.user.role,
        resource,
        action,
        path: req.path,
        method: req.method
      });

      await auditLogger.log({
        userId: req.user.id,
        action: 'PERMISSION_DENIED',
        resource: resource,
        details: {
          requiredPermission: `${resource}:${action}`,
          userRole: req.user.role,
          path: req.path,
          method: req.method
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      return res.status(403).json({
        error: 'Forbidden',
        message: 'このリソースにアクセスする権限がありません'
      });
    }

    // 権限チェック成功をログに記録
    logger.debug('権限チェック成功', {
      userId: req.user.id,
      userRole: req.user.role,
      resource,
      action,
      path: req.path
    });

    next();
  };
}

/**
 * 複数権限チェックミドルウェア（OR条件）
 */
export function requireAnyPermission(permissions: Array<{ resource: Resource; action: Action }>) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      await auditLogger.log({
        action: 'UNAUTHORIZED_ACCESS',
        resource: 'multiple',
        details: {
          requiredPermissions: permissions.map(p => `${p.resource}:${p.action}`),
          path: req.path,
          method: req.method
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      return res.status(401).json({
        error: 'Unauthorized',
        message: '認証が必要です'
      });
    }

    const context = {
      userId: req.user.id,
      userRole: req.user.role,
      ...req.params,
      ...req.query
    };

    const hasAnyPermission = permissions.some(({ resource, action }) =>
      hasPermission(req.user!.role, resource, action, context)
    );

    if (!hasAnyPermission) {
      logger.warn('権限不足でアクセス拒否（複数権限チェック）', {
        userId: req.user.id,
        userRole: req.user.role,
        requiredPermissions: permissions,
        path: req.path,
        method: req.method
      });

      await auditLogger.log({
        userId: req.user.id,
        action: 'PERMISSION_DENIED',
        resource: 'multiple',
        details: {
          requiredPermissions: permissions.map(p => `${p.resource}:${p.action}`),
          userRole: req.user.role,
          path: req.path,
          method: req.method
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      return res.status(403).json({
        error: 'Forbidden',
        message: 'このリソースにアクセスする権限がありません'
      });
    }

    next();
  };
}

/**
 * 管理者専用ミドルウェア
 */
export function requireAdmin() {
  return requirePermission(Resource.SYSTEM, Action.MANAGE);
}

/**
 * 自分のリソースまたは管理者権限チェック
 */
export function requireOwnershipOrAdmin(resourceIdParam: string = 'id') {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: '認証が必要です'
      });
    }

    const resourceId = req.params[resourceIdParam];
    const isAdmin = req.user.role === 'admin';
    const isOwner = resourceId === req.user.id;

    if (!isAdmin && !isOwner) {
      logger.warn('所有権または管理者権限不足でアクセス拒否', {
        userId: req.user.id,
        userRole: req.user.role,
        resourceId,
        path: req.path,
        method: req.method
      });

      await auditLogger.log({
        userId: req.user.id,
        action: 'OWNERSHIP_DENIED',
        resource: 'ownership',
        resourceId,
        details: {
          userRole: req.user.role,
          path: req.path,
          method: req.method
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      return res.status(403).json({
        error: 'Forbidden',
        message: '自分のリソースまたは管理者権限が必要です'
      });
    }

    next();
  };
}

/**
 * 地域制限チェック（北九州市の行政区別アクセス制御）
 */
export function requireDistrictAccess() {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: '認証が必要です'
      });
    }

    // 管理者は全地域アクセス可能
    if (req.user.role === 'admin') {
      return next();
    }

    const requestedDistrictId = req.params.districtId || req.body.districtId;
    const userDistrictId = req.user.districtId;

    // ユーザーに地域が設定されていない場合は拒否
    if (!userDistrictId) {
      logger.warn('地域未設定ユーザーのアクセス拒否', {
        userId: req.user.id,
        path: req.path
      });

      return res.status(403).json({
        error: 'Forbidden',
        message: '地域が設定されていないため、アクセスできません'
      });
    }

    // 異なる地域へのアクセスは拒否
    if (requestedDistrictId && requestedDistrictId !== userDistrictId) {
      logger.warn('地域制限によるアクセス拒否', {
        userId: req.user.id,
        userDistrictId,
        requestedDistrictId,
        path: req.path
      });

      await auditLogger.log({
        userId: req.user.id,
        action: 'DISTRICT_ACCESS_DENIED',
        resource: 'district',
        details: {
          userDistrictId,
          requestedDistrictId,
          path: req.path,
          method: req.method
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      return res.status(403).json({
        error: 'Forbidden',
        message: '他の地域のデータにはアクセスできません'
      });
    }

    next();
  };
}

/**
 * ユーザー権限情報取得
 */
export function getUserPermissions(userRole: string): string[] {
  const permissions = ROLE_PERMISSIONS[userRole] || [];
  return permissions.map(p => `${p.resource}:${p.action}`);
}

/**
 * 権限チェック結果取得（API用）
 */
export function checkUserPermissions(userRole: string, checks: Array<{ resource: Resource; action: Action }>) {
  return checks.map(({ resource, action }) => ({
    resource,
    action,
    allowed: hasPermission(userRole, resource, action)
  }));
}