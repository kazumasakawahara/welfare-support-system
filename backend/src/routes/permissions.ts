import express from 'express';
import { authenticateToken, AuthenticatedRequest } from '../middleware/auth';
import { requirePermission, Resource, Action, getUserPermissions, checkUserPermissions, ROLE_PERMISSIONS } from '../middleware/rbac';
import { logger } from '../utils/logger';
import { auditLogger } from '../services/auditService';

const router = express.Router();

/**
 * GET /api/permissions/me
 * 現在のユーザーの権限一覧取得
 */
router.get('/me', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: '認証が必要です'
      });
    }

    const permissions = getUserPermissions(req.user.role);
    
    res.json({
      user: {
        id: req.user.id,
        username: req.user.username,
        role: req.user.role,
        districtId: req.user.districtId
      },
      permissions,
      roleDefinition: ROLE_PERMISSIONS[req.user.role] || []
    });

  } catch (error) {
    logger.error('権限情報取得エラー', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      userId: req.user?.id,
      ip: req.ip
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: '権限情報の取得中にエラーが発生しました'
    });
  }
});

/**
 * POST /api/permissions/check
 * 特定の権限チェック
 */
router.post('/check', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: '認証が必要です'
      });
    }

    const { checks } = req.body;

    if (!Array.isArray(checks)) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'checks配列が必要です'
      });
    }

    // 権限チェック実行
    const results = checkUserPermissions(req.user.role, checks);

    res.json({
      userId: req.user.id,
      userRole: req.user.role,
      results
    });

  } catch (error) {
    logger.error('権限チェックエラー', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      userId: req.user?.id,
      ip: req.ip
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: '権限チェック中にエラーが発生しました'
    });
  }
});

/**
 * GET /api/permissions/roles
 * 全ロール定義取得（管理者のみ）
 */
router.get('/roles', 
  authenticateToken, 
  requirePermission(Resource.SYSTEM, Action.MANAGE),
  async (req: AuthenticatedRequest, res) => {
    try {
      await auditLogger.log({
        userId: req.user!.id,
        action: 'ROLE_DEFINITIONS_ACCESS',
        resource: 'system',
        details: {
          path: req.path
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        roles: Object.keys(ROLE_PERMISSIONS),
        definitions: ROLE_PERMISSIONS,
        resources: Object.values(Resource),
        actions: Object.values(Action)
      });

    } catch (error) {
      logger.error('ロール定義取得エラー', {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        userId: req.user?.id,
        ip: req.ip
      });

      res.status(500).json({
        error: 'Internal Server Error',
        message: 'ロール定義の取得中にエラーが発生しました'
      });
    }
  }
);

/**
 * GET /api/permissions/user/:userId
 * 特定ユーザーの権限情報取得（管理者のみ）
 */
router.get('/user/:userId',
  authenticateToken,
  requirePermission(Resource.USER, Action.READ),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { userId } = req.params;

      // ユーザー情報を取得（実際の実装では Prisma を使用）
      // ここでは簡略化
      const targetUser = {
        id: userId,
        role: 'supporter' // 実際にはDBから取得
      };

      const permissions = getUserPermissions(targetUser.role);

      await auditLogger.log({
        userId: req.user!.id,
        action: 'USER_PERMISSIONS_ACCESS',
        resource: 'user',
        resourceId: userId,
        details: {
          targetUserId: userId,
          path: req.path
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        user: targetUser,
        permissions,
        roleDefinition: ROLE_PERMISSIONS[targetUser.role] || []
      });

    } catch (error) {
      logger.error('ユーザー権限情報取得エラー', {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        userId: req.user?.id,
        targetUserId: req.params.userId,
        ip: req.ip
      });

      res.status(500).json({
        error: 'Internal Server Error',
        message: 'ユーザー権限情報の取得中にエラーが発生しました'
      });
    }
  }
);

/**
 * GET /api/permissions/audit
 * 権限関連の監査ログ取得（管理者のみ）
 */
router.get('/audit',
  authenticateToken,
  requirePermission(Resource.AUDIT, Action.READ),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { startDate, endDate, limit = 50, offset = 0 } = req.query;

      const filters: any = {
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      };

      if (startDate) {
        filters.startDate = new Date(startDate as string);
      }
      if (endDate) {
        filters.endDate = new Date(endDate as string);
      }

      // 権限関連のアクションのみフィルタ
      const securityActions = [
        'PERMISSION_DENIED',
        'UNAUTHORIZED_ACCESS',
        'OWNERSHIP_DENIED',
        'DISTRICT_ACCESS_DENIED',
        'ROLE_DEFINITIONS_ACCESS',
        'USER_PERMISSIONS_ACCESS'
      ];

      const auditLogs = await auditLogger.getLogs({
        ...filters,
        action: securityActions.join('|') // 実際の実装では IN クエリを使用
      });

      await auditLogger.log({
        userId: req.user!.id,
        action: 'AUDIT_LOG_ACCESS',
        resource: 'audit',
        details: {
          filters,
          resultCount: auditLogs.logs.length,
          path: req.path
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json(auditLogs);

    } catch (error) {
      logger.error('監査ログ取得エラー', {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        userId: req.user?.id,
        ip: req.ip
      });

      res.status(500).json({
        error: 'Internal Server Error',
        message: '監査ログの取得中にエラーが発生しました'
      });
    }
  }
);

export default router;