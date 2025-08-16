import { Router, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { requirePermission, Resource, Action } from '../middleware/rbac';
import { asyncHandler } from '../middleware/errorHandler';
import { clientService } from '../services/client.service';
import { auditLogger } from '../services/auditService';
import { logger } from '../utils/logger';
import { 
  createClientSchema, 
  updateClientSchema, 
  searchClientsSchema, 
  uuidSchema,
  validateRequest 
} from '../utils/validation';

const router = Router();

/**
 * 対象者一覧取得・検索
 * GET /api/clients
 */
router.get('/', 
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // クエリパラメータをバリデーション
    const { error, value: searchCriteria } = validateRequest(searchClientsSchema, req.query);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    const result = await clientService.searchClients(searchCriteria!);

    await auditLogger.log({
      userId: req.user!.id,
      action: 'CLIENT_SEARCH',
      resource: Resource.CLIENT,
      details: {
        searchCriteria,
        resultCount: result.clients.length,
        total: result.total
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      data: result,
      message: '対象者一覧を取得しました'
    });
  })
);

/**
 * 対象者詳細取得
 * GET /api/clients/:id
 */
router.get('/:id',
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // IDをバリデーション
    const { error: idError } = validateRequest(uuidSchema, req.params.id);
    
    if (idError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: idError
      });
    }

    const client = await clientService.getClient(req.params.id);

    if (!client) {
      return res.status(404).json({
        error: 'Not Found',
        message: '対象者が見つかりません'
      });
    }

    await auditLogger.log({
      userId: req.user!.id,
      action: 'CLIENT_VIEW',
      resource: Resource.CLIENT,
      resourceId: client.id,
      details: {
        clientCode: client.clientCode,
        clientName: `${client.lastName} ${client.firstName}`
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      data: client,
      message: '対象者詳細を取得しました'
    });
  })
);

/**
 * 対象者作成
 * POST /api/clients
 */
router.post('/',
  requirePermission(Resource.CLIENT, Action.CREATE),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // リクエストボディをバリデーション
    const { error, value: clientData } = validateRequest(createClientSchema, req.body);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    const client = await clientService.createClient(clientData!);

    await auditLogger.log({
      userId: req.user!.id,
      action: 'CLIENT_CREATE',
      resource: Resource.CLIENT,
      resourceId: client.id,
      details: {
        clientCode: client.clientCode,
        clientName: `${client.lastName} ${client.firstName}`,
        hasDisabilityInfo: !!client.disabilityInfo
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    logger.info('対象者作成成功', {
      userId: req.user!.id,
      clientId: client.id,
      clientCode: client.clientCode
    });

    res.status(201).json({
      success: true,
      data: client,
      message: '対象者を作成しました'
    });
  })
);

/**
 * 対象者更新
 * PUT /api/clients/:id
 */
router.put('/:id',
  requirePermission(Resource.CLIENT, Action.UPDATE),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // IDをバリデーション
    const { error: idError } = validateRequest(uuidSchema, req.params.id);
    
    if (idError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: idError
      });
    }

    // リクエストボディをバリデーション
    const { error, value: updateData } = validateRequest(updateClientSchema, req.body);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    try {
      const client = await clientService.updateClient(req.params.id, updateData!);

      await auditLogger.log({
        userId: req.user!.id,
        action: 'CLIENT_UPDATE',
        resource: Resource.CLIENT,
        resourceId: client.id,
        details: {
          clientCode: client.clientCode,
          clientName: `${client.lastName} ${client.firstName}`,
          updatedFields: Object.keys(updateData!)
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      logger.info('対象者更新成功', {
        userId: req.user!.id,
        clientId: client.id,
        updatedFields: Object.keys(updateData!)
      });

      res.json({
        success: true,
        data: client,
        message: '対象者情報を更新しました'
      });
    } catch (error) {
      if (error instanceof Error && error.message === '対象者が見つかりません') {
        return res.status(404).json({
          error: 'Not Found',
          message: error.message
        });
      }
      throw error;
    }
  })
);

/**
 * 対象者削除
 * DELETE /api/clients/:id
 */
router.delete('/:id',
  requirePermission(Resource.CLIENT, Action.DELETE),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // IDをバリデーション
    const { error: idError } = validateRequest(uuidSchema, req.params.id);
    
    if (idError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: idError
      });
    }

    // 削除前に対象者情報を取得（監査ログ用）
    const client = await clientService.getClient(req.params.id);
    
    if (!client) {
      return res.status(404).json({
        error: 'Not Found',
        message: '対象者が見つかりません'
      });
    }

    try {
      await clientService.deleteClient(req.params.id);

      await auditLogger.log({
        userId: req.user!.id,
        action: 'CLIENT_DELETE',
        resource: Resource.CLIENT,
        resourceId: client.id,
        details: {
          clientCode: client.clientCode,
          clientName: `${client.lastName} ${client.firstName}`
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      logger.info('対象者削除成功', {
        userId: req.user!.id,
        clientId: client.id,
        clientCode: client.clientCode
      });

      res.json({
        success: true,
        message: '対象者を削除しました'
      });
    } catch (error) {
      if (error instanceof Error && error.message === '対象者が見つかりません') {
        return res.status(404).json({
          error: 'Not Found',
          message: error.message
        });
      }
      throw error;
    }
  })
);

/**
 * 有効期限アラート取得
 * GET /api/clients/alerts/expiry
 */
router.get('/alerts/expiry',
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const daysAhead = parseInt(req.query.days as string) || 90;
    
    if (daysAhead < 1 || daysAhead > 365) {
      return res.status(400).json({
        error: 'Validation Error',
        message: '日数は1から365の間で指定してください'
      });
    }

    const alerts = await clientService.getExpiryAlerts(daysAhead);

    await auditLogger.log({
      userId: req.user!.id,
      action: 'EXPIRY_ALERTS_VIEW',
      resource: Resource.CLIENT,
      details: {
        daysAhead,
        alertCount: alerts.length,
        criticalCount: alerts.filter(a => a.severity === 'critical').length
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      data: {
        alerts,
        summary: {
          total: alerts.length,
          critical: alerts.filter(a => a.severity === 'critical').length,
          warning: alerts.filter(a => a.severity === 'warning').length,
          info: alerts.filter(a => a.severity === 'info').length
        }
      },
      message: '有効期限アラートを取得しました'
    });
  })
);

/**
 * 対象者統計情報取得
 * GET /api/clients/statistics
 */
router.get('/statistics',
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const statistics = await clientService.getClientStatistics();

    await auditLogger.log({
      userId: req.user!.id,
      action: 'CLIENT_STATISTICS_VIEW',
      resource: Resource.CLIENT,
      details: {
        totalClients: statistics.total
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      data: statistics,
      message: '対象者統計情報を取得しました'
    });
  })
);

export default router;