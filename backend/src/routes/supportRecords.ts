import { Router, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { requirePermission, Resource, Action } from '../middleware/rbac';
import { asyncHandler } from '../middleware/errorHandler';
import { supportRecordService } from '../services/supportRecord.service';
import { auditLogger } from '../services/auditService';
import { logger } from '../utils/logger';
import { 
  createSupportRecordSchema, 
  updateSupportRecordSchema, 
  searchSupportRecordsSchema, 
  uuidSchema,
  validateRequest 
} from '../utils/validation';

const router = Router();

/**
 * 支援記録一覧取得・検索
 * GET /api/support-records
 */
router.get('/', 
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // クエリパラメータをバリデーション
    const { error, value: searchCriteria } = validateRequest(searchSupportRecordsSchema, req.query);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    const result = await supportRecordService.searchSupportRecords(searchCriteria!);

    await auditLogger.log({
      userId: req.user!.id,
      action: 'SUPPORT_RECORD_SEARCH',
      resource: Resource.RECORD,
      details: {
        searchCriteria,
        resultCount: result.records.length,
        total: result.total
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      data: result,
      message: '支援記録一覧を取得しました'
    });
  })
);

/**
 * 支援記録詳細取得
 * GET /api/support-records/:id
 */
router.get('/:id',
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // IDをバリデーション
    const { error: idError } = validateRequest(uuidSchema, req.params.id);
    
    if (idError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: idError
      });
    }

    const record = await supportRecordService.getSupportRecord(req.params.id);

    if (!record) {
      return res.status(404).json({
        error: 'Not Found',
        message: '支援記録が見つかりません'
      });
    }

    await auditLogger.log({
      userId: req.user!.id,
      action: 'SUPPORT_RECORD_VIEW',
      resource: Resource.RECORD,
      resourceId: record.id,
      details: {
        clientId: record.clientId,
        recordType: record.recordType,
        title: record.title
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      data: record,
      message: '支援記録詳細を取得しました'
    });
  })
);

/**
 * 支援記録作成
 * POST /api/support-records
 */
router.post('/',
  requirePermission(Resource.RECORD, Action.CREATE),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // リクエストボディをバリデーション
    const { error, value: recordData } = validateRequest(createSupportRecordSchema, req.body);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    const record = await supportRecordService.createSupportRecord(recordData!, req.user!.id);

    await auditLogger.log({
      userId: req.user!.id,
      action: 'SUPPORT_RECORD_CREATE',
      resource: Resource.RECORD,
      resourceId: record.id,
      details: {
        clientId: record.clientId,
        recordType: record.recordType,
        title: record.title,
        isImportant: record.isImportant,
        tagCount: record.tags.length
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    logger.info('支援記録作成成功', {
      userId: req.user!.id,
      recordId: record.id,
      clientId: record.clientId,
      recordType: record.recordType
    });

    res.status(201).json({
      success: true,
      data: record,
      message: '支援記録を作成しました'
    });
  })
);

/**
 * 支援記録更新
 * PUT /api/support-records/:id
 */
router.put('/:id',
  requirePermission(Resource.RECORD, Action.UPDATE),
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
    const { error, value: updateData } = validateRequest(updateSupportRecordSchema, req.body);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    try {
      const record = await supportRecordService.updateSupportRecord(
        req.params.id, 
        updateData!, 
        req.user!.id
      );

      await auditLogger.log({
        userId: req.user!.id,
        action: 'SUPPORT_RECORD_UPDATE',
        resource: Resource.RECORD,
        resourceId: record.id,
        details: {
          clientId: record.clientId,
          recordType: record.recordType,
          title: record.title,
          updatedFields: Object.keys(updateData!)
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      logger.info('支援記録更新成功', {
        userId: req.user!.id,
        recordId: record.id,
        updatedFields: Object.keys(updateData!)
      });

      res.json({
        success: true,
        data: record,
        message: '支援記録を更新しました'
      });
    } catch (error) {
      if (error instanceof Error && error.message === '支援記録が見つかりません') {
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
 * 支援記録削除
 * DELETE /api/support-records/:id
 */
router.delete('/:id',
  requirePermission(Resource.RECORD, Action.DELETE),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // IDをバリデーション
    const { error: idError } = validateRequest(uuidSchema, req.params.id);
    
    if (idError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: idError
      });
    }

    // 削除前に記録情報を取得（監査ログ用）
    const record = await supportRecordService.getSupportRecord(req.params.id);
    
    if (!record) {
      return res.status(404).json({
        error: 'Not Found',
        message: '支援記録が見つかりません'
      });
    }

    try {
      await supportRecordService.deleteSupportRecord(req.params.id, req.user!.id);

      await auditLogger.log({
        userId: req.user!.id,
        action: 'SUPPORT_RECORD_DELETE',
        resource: Resource.RECORD,
        resourceId: record.id,
        details: {
          clientId: record.clientId,
          recordType: record.recordType,
          title: record.title
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      logger.info('支援記録削除成功', {
        userId: req.user!.id,
        recordId: record.id,
        clientId: record.clientId
      });

      res.json({
        success: true,
        message: '支援記録を削除しました'
      });
    } catch (error) {
      if (error instanceof Error && error.message === '支援記録が見つかりません') {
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
 * タグ一覧取得
 * GET /api/support-records/tags/all
 */
router.get('/tags/all',
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const tags = await supportRecordService.getAllTags();

    await auditLogger.log({
      userId: req.user!.id,
      action: 'SUPPORT_RECORD_TAGS_VIEW',
      resource: Resource.RECORD,
      details: {
        tagCount: tags.length
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      data: tags,
      message: 'タグ一覧を取得しました'
    });
  })
);

/**
 * 支援記録統計情報取得
 * GET /api/support-records/statistics
 */
router.get('/statistics',
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const clientId = req.query.clientId as string;
    
    // clientIdが指定されている場合はバリデーション
    if (clientId) {
      const { error: idError } = validateRequest(uuidSchema, clientId);
      
      if (idError) {
        return res.status(400).json({
          error: 'Validation Error',
          message: idError
        });
      }
    }

    const statistics = await supportRecordService.getRecordStatistics(clientId);

    await auditLogger.log({
      userId: req.user!.id,
      action: 'SUPPORT_RECORD_STATISTICS_VIEW',
      resource: Resource.RECORD,
      details: {
        clientId,
        totalRecords: statistics.total
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      data: statistics,
      message: '支援記録統計情報を取得しました'
    });
  })
);

/**
 * 支援記録履歴取得
 * GET /api/support-records/:id/history
 */
router.get('/:id/history',
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // IDをバリデーション
    const { error: idError } = validateRequest(uuidSchema, req.params.id);
    
    if (idError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: idError
      });
    }

    // 支援記録の存在確認
    const record = await supportRecordService.getSupportRecord(req.params.id);
    
    if (!record) {
      return res.status(404).json({
        error: 'Not Found',
        message: '支援記録が見つかりません'
      });
    }

    const { recordHistoryService } = await import('../services/recordHistory.service');
    const history = await recordHistoryService.getRecordHistoryById(req.params.id);

    await auditLogger.log({
      userId: req.user!.id,
      action: 'SUPPORT_RECORD_HISTORY_VIEW',
      resource: Resource.RECORD,
      resourceId: req.params.id,
      details: {
        historyCount: history.length
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      data: history,
      message: '支援記録履歴を取得しました'
    });
  })
);

export default router;