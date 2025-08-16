import { Router, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { requirePermission, Resource, Action } from '../middleware/rbac';
import { asyncHandler } from '../middleware/errorHandler';
import { analyticsService, AnalyticsPeriod } from '../services/analytics.service';
import { reportExportService, ExportOptions, ReportData } from '../services/reportExport.service';
import { auditLogger } from '../services/auditService';
import { logger } from '../utils/logger';
import { validateRequest, uuidSchema } from '../utils/validation';
import Joi from 'joi';
import * as fs from 'fs';
import * as path from 'path';

const router = Router();

// バリデーションスキーマ
const analyticsPeriodSchema = Joi.object({
  startDate: Joi.date().iso().required().messages({
    'date.base': '開始日は有効な日付である必要があります',
    'date.iso': '開始日はISO形式である必要があります',
    'any.required': '開始日は必須です'
  }),
  endDate: Joi.date().iso().min(Joi.ref('startDate')).required().messages({
    'date.base': '終了日は有効な日付である必要があります',
    'date.iso': '終了日はISO形式である必要があります',
    'date.min': '終了日は開始日以降である必要があります',
    'any.required': '終了日は必須です'
  })
});

const analyticsQuerySchema = Joi.object({
  startDate: Joi.date().iso().required(),
  endDate: Joi.date().iso().min(Joi.ref('startDate')).required(),
  clientId: Joi.string().uuid().optional(),
  supporterId: Joi.string().uuid().optional()
});

const exportQuerySchema = Joi.object({
  startDate: Joi.date().iso().required(),
  endDate: Joi.date().iso().min(Joi.ref('startDate')).required(),
  format: Joi.string().valid('csv', 'pdf').required(),
  template: Joi.string().valid('kitakyushu', 'standard').optional().default('standard'),
  includeCharts: Joi.boolean().optional().default(false),
  clientId: Joi.string().uuid().optional(),
  supporterId: Joi.string().uuid().optional()
});

/**
 * 記録統計情報取得
 * GET /api/analytics/records/statistics
 */
router.get('/records/statistics',
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // クエリパラメータをバリデーション
    const { error, value: queryParams } = validateRequest(analyticsQuerySchema, req.query);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    const { startDate, endDate, clientId, supporterId } = queryParams!;
    const period: AnalyticsPeriod = {
      startDate: new Date(startDate),
      endDate: new Date(endDate)
    };

    const statistics = await analyticsService.getRecordStatistics(
      period,
      clientId,
      supporterId
    );

    await auditLogger.log({
      userId: req.user!.id,
      action: 'ANALYTICS_RECORD_STATISTICS_VIEW',
      resource: Resource.RECORD,
      details: {
        period,
        clientId,
        supporterId,
        totalRecords: statistics.totalRecords
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    logger.info('記録統計情報取得成功', {
      userId: req.user!.id,
      period,
      clientId,
      supporterId,
      totalRecords: statistics.totalRecords
    });

    res.json({
      success: true,
      data: statistics,
      message: '記録統計情報を取得しました'
    });
  })
);

/**
 * 問題分析情報取得
 * GET /api/analytics/issues/analysis
 */
router.get('/issues/analysis',
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // クエリパラメータをバリデーション
    const querySchema = Joi.object({
      startDate: Joi.date().iso().required(),
      endDate: Joi.date().iso().min(Joi.ref('startDate')).required(),
      clientId: Joi.string().uuid().optional()
    });

    const { error, value: queryParams } = validateRequest(querySchema, req.query);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    const { startDate, endDate, clientId } = queryParams!;
    const period: AnalyticsPeriod = {
      startDate: new Date(startDate),
      endDate: new Date(endDate)
    };

    const analysis = await analyticsService.getIssueAnalysis(period, clientId);

    await auditLogger.log({
      userId: req.user!.id,
      action: 'ANALYTICS_ISSUE_ANALYSIS_VIEW',
      resource: Resource.RECORD,
      details: {
        period,
        clientId,
        totalIssues: analysis.totalIssues,
        resolutionRate: analysis.issueResolutionRate
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    logger.info('問題分析情報取得成功', {
      userId: req.user!.id,
      period,
      clientId,
      totalIssues: analysis.totalIssues
    });

    res.json({
      success: true,
      data: analysis,
      message: '問題分析情報を取得しました'
    });
  })
);

/**
 * 支援者別活動レポート取得
 * GET /api/analytics/supporters/activity
 */
router.get('/supporters/activity',
  requirePermission(Resource.USER, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // クエリパラメータをバリデーション
    const querySchema = Joi.object({
      startDate: Joi.date().iso().required(),
      endDate: Joi.date().iso().min(Joi.ref('startDate')).required(),
      supporterId: Joi.string().uuid().optional()
    });

    const { error, value: queryParams } = validateRequest(querySchema, req.query);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    const { startDate, endDate, supporterId } = queryParams!;
    const period: AnalyticsPeriod = {
      startDate: new Date(startDate),
      endDate: new Date(endDate)
    };

    const reports = await analyticsService.getSupporterActivityReport(period, supporterId);

    await auditLogger.log({
      userId: req.user!.id,
      action: 'ANALYTICS_SUPPORTER_ACTIVITY_VIEW',
      resource: Resource.USER,
      details: {
        period,
        supporterId,
        reportCount: reports.length
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    logger.info('支援者活動レポート取得成功', {
      userId: req.user!.id,
      period,
      supporterId,
      reportCount: reports.length
    });

    res.json({
      success: true,
      data: reports,
      message: '支援者別活動レポートを取得しました'
    });
  })
);

/**
 * 対象者別活動レポート取得
 * GET /api/analytics/clients/activity
 */
router.get('/clients/activity',
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // クエリパラメータをバリデーション
    const querySchema = Joi.object({
      startDate: Joi.date().iso().required(),
      endDate: Joi.date().iso().min(Joi.ref('startDate')).required(),
      clientId: Joi.string().uuid().optional()
    });

    const { error, value: queryParams } = validateRequest(querySchema, req.query);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    const { startDate, endDate, clientId } = queryParams!;
    const period: AnalyticsPeriod = {
      startDate: new Date(startDate),
      endDate: new Date(endDate)
    };

    const reports = await analyticsService.getClientActivityReport(period, clientId);

    await auditLogger.log({
      userId: req.user!.id,
      action: 'ANALYTICS_CLIENT_ACTIVITY_VIEW',
      resource: Resource.CLIENT,
      details: {
        period,
        clientId,
        reportCount: reports.length
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    logger.info('対象者活動レポート取得成功', {
      userId: req.user!.id,
      period,
      clientId,
      reportCount: reports.length
    });

    res.json({
      success: true,
      data: reports,
      message: '対象者別活動レポートを取得しました'
    });
  })
);

/**
 * ダッシュボードメトリクス取得
 * GET /api/analytics/dashboard/metrics
 */
router.get('/dashboard/metrics',
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const metrics = await analyticsService.getDashboardMetrics();

    await auditLogger.log({
      userId: req.user!.id,
      action: 'ANALYTICS_DASHBOARD_METRICS_VIEW',
      resource: Resource.RECORD,
      details: {
        totalClients: metrics.totalClients,
        totalRecords: metrics.totalRecords,
        pendingIssues: metrics.pendingIssues
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    logger.info('ダッシュボードメトリクス取得成功', {
      userId: req.user!.id,
      totalClients: metrics.totalClients,
      totalRecords: metrics.totalRecords
    });

    res.json({
      success: true,
      data: metrics,
      message: 'ダッシュボードメトリクスを取得しました'
    });
  })
);

/**
 * 期間別統計サマリー取得
 * GET /api/analytics/summary
 */
router.get('/summary',
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // クエリパラメータをバリデーション
    const { error, value: queryParams } = validateRequest(analyticsQuerySchema, req.query);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    const { startDate, endDate, clientId, supporterId } = queryParams!;
    const period: AnalyticsPeriod = {
      startDate: new Date(startDate),
      endDate: new Date(endDate)
    };

    // 複数の分析結果を並行取得
    const [
      recordStatistics,
      issueAnalysis,
      supporterReports,
      clientReports
    ] = await Promise.all([
      analyticsService.getRecordStatistics(period, clientId, supporterId),
      analyticsService.getIssueAnalysis(period, clientId),
      analyticsService.getSupporterActivityReport(period, supporterId),
      analyticsService.getClientActivityReport(period, clientId)
    ]);

    const summary = {
      period,
      recordStatistics,
      issueAnalysis,
      supporterActivity: {
        totalSupporters: supporterReports.length,
        reports: supporterReports.slice(0, 10) // 上位10名のみ
      },
      clientActivity: {
        totalClients: clientReports.length,
        reports: clientReports.slice(0, 10) // 上位10名のみ
      }
    };

    await auditLogger.log({
      userId: req.user!.id,
      action: 'ANALYTICS_SUMMARY_VIEW',
      resource: Resource.RECORD,
      details: {
        period,
        clientId,
        supporterId,
        totalRecords: recordStatistics.totalRecords,
        totalIssues: issueAnalysis.totalIssues
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    logger.info('統計サマリー取得成功', {
      userId: req.user!.id,
      period,
      totalRecords: recordStatistics.totalRecords
    });

    res.json({
      success: true,
      data: summary,
      message: '統計サマリーを取得しました'
    });
  })
);

/**
 * レポートエクスポート（CSV/PDF）
 * POST /api/analytics/export
 */
router.post('/export',
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // リクエストボディをバリデーション
    const { error, value: exportParams } = validateRequest(exportQuerySchema, req.body);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    const { 
      startDate, 
      endDate, 
      format, 
      template, 
      includeCharts, 
      clientId, 
      supporterId 
    } = exportParams!;

    const period: AnalyticsPeriod = {
      startDate: new Date(startDate),
      endDate: new Date(endDate)
    };

    try {
      // 分析データを取得
      const [
        recordStatistics,
        issueAnalysis,
        supporterReports,
        clientReports,
        dashboardMetrics
      ] = await Promise.all([
        analyticsService.getRecordStatistics(period, clientId, supporterId),
        analyticsService.getIssueAnalysis(period, clientId),
        analyticsService.getSupporterActivityReport(period, supporterId),
        analyticsService.getClientActivityReport(period, clientId),
        analyticsService.getDashboardMetrics()
      ]);

      // レポートデータを構築
      const reportData: ReportData = {
        title: `支援記録分析レポート`,
        period,
        recordStatistics,
        issueAnalysis,
        supporterReports,
        clientReports,
        dashboardMetrics
      };

      const exportOptions: ExportOptions = {
        format: format as 'csv' | 'pdf',
        template: template as 'kitakyushu' | 'standard',
        includeCharts
      };

      // エクスポート実行
      let filePath: string;
      if (format === 'csv') {
        filePath = await reportExportService.exportToCSV(reportData, exportOptions);
      } else {
        filePath = await reportExportService.exportToPDF(reportData, exportOptions);
      }

      // ファイル情報を取得
      const stats = fs.statSync(filePath);
      const fileName = path.basename(filePath);

      await auditLogger.log({
        userId: req.user!.id,
        action: 'ANALYTICS_EXPORT',
        resource: Resource.RECORD,
        details: {
          period,
          format,
          template,
          clientId,
          supporterId,
          fileName,
          fileSize: stats.size
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      logger.info('レポートエクスポート成功', {
        userId: req.user!.id,
        format,
        fileName,
        fileSize: stats.size
      });

      // ファイルをダウンロード用に送信
      res.download(filePath, fileName, (err) => {
        if (err) {
          logger.error('ファイルダウンロードエラー', { error: err, filePath });
        } else {
          // ダウンロード完了後にファイルを削除（非同期）
          setTimeout(() => {
            reportExportService.deleteExportFile(filePath).catch(deleteErr => {
              logger.error('エクスポートファイル削除エラー', { error: deleteErr, filePath });
            });
          }, 5000); // 5秒後に削除
        }
      });
    } catch (exportError) {
      logger.error('レポートエクスポートエラー', { 
        error: exportError, 
        userId: req.user!.id,
        format,
        period 
      });

      res.status(500).json({
        error: 'Export Error',
        message: 'レポートのエクスポートに失敗しました'
      });
    }
  })
);

/**
 * ダッシュボード用データ集計API
 * GET /api/analytics/dashboard/aggregated
 */
router.get('/dashboard/aggregated',
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // クエリパラメータをバリデーション
    const querySchema = Joi.object({
      period: Joi.string().valid('week', 'month', 'quarter', 'year').optional().default('month')
    });

    const { error, value: queryParams } = validateRequest(querySchema, req.query);
    
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error
      });
    }

    const { period: periodType } = queryParams!;

    // 期間を計算
    const now = new Date();
    let startDate: Date;
    
    switch (periodType) {
      case 'week':
        startDate = new Date(now);
        startDate.setDate(now.getDate() - 7);
        break;
      case 'quarter':
        startDate = new Date(now);
        startDate.setMonth(now.getMonth() - 3);
        break;
      case 'year':
        startDate = new Date(now);
        startDate.setFullYear(now.getFullYear() - 1);
        break;
      default: // month
        startDate = new Date(now);
        startDate.setMonth(now.getMonth() - 1);
        break;
    }

    const analyticsPeriod: AnalyticsPeriod = {
      startDate,
      endDate: now
    };

    try {
      // ダッシュボード用の集計データを取得
      const [
        dashboardMetrics,
        recordStatistics,
        issueAnalysis
      ] = await Promise.all([
        analyticsService.getDashboardMetrics(),
        analyticsService.getRecordStatistics(analyticsPeriod),
        analyticsService.getIssueAnalysis(analyticsPeriod)
      ]);

      const aggregatedData = {
        period: {
          type: periodType,
          startDate,
          endDate: now
        },
        metrics: dashboardMetrics,
        recordTrends: {
          totalRecords: recordStatistics.totalRecords,
          recordsByType: recordStatistics.recordsByType,
          recordsByMonth: recordStatistics.recordsByMonth,
          averageRecordsPerDay: recordStatistics.averageRecordsPerDay
        },
        issueMetrics: {
          totalIssues: issueAnalysis.totalIssues,
          resolutionRate: issueAnalysis.issueResolutionRate,
          averageResolutionTime: issueAnalysis.averageResolutionTime,
          unresolvedIssues: issueAnalysis.unresolvedIssues
        },
        alerts: {
          expiringHandbooks: dashboardMetrics.expiringHandbooks.length,
          expiringSupportLevels: dashboardMetrics.expiringSupportLevels.length,
          pendingIssues: dashboardMetrics.pendingIssues
        }
      };

      await auditLogger.log({
        userId: req.user!.id,
        action: 'ANALYTICS_DASHBOARD_AGGREGATED_VIEW',
        resource: Resource.RECORD,
        details: {
          periodType,
          totalRecords: recordStatistics.totalRecords,
          totalIssues: issueAnalysis.totalIssues
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      logger.info('ダッシュボード集計データ取得成功', {
        userId: req.user!.id,
        periodType,
        totalRecords: recordStatistics.totalRecords
      });

      res.json({
        success: true,
        data: aggregatedData,
        message: 'ダッシュボード用集計データを取得しました'
      });
    } catch (aggregationError) {
      logger.error('ダッシュボード集計データ取得エラー', { 
        error: aggregationError, 
        userId: req.user!.id,
        periodType 
      });

      res.status(500).json({
        error: 'Aggregation Error',
        message: 'ダッシュボード用データの集計に失敗しました'
      });
    }
  })
);

/**
 * エクスポートファイルクリーンアップ（管理者用）
 * POST /api/analytics/cleanup
 */
router.post('/cleanup',
  requirePermission(Resource.RECORD, Action.DELETE),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    try {
      await reportExportService.cleanupOldExports();

      await auditLogger.log({
        userId: req.user!.id,
        action: 'ANALYTICS_CLEANUP',
        resource: Resource.RECORD,
        details: {
          action: 'cleanup_old_exports'
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      logger.info('エクスポートファイルクリーンアップ完了', {
        userId: req.user!.id
      });

      res.json({
        success: true,
        message: '古いエクスポートファイルをクリーンアップしました'
      });
    } catch (cleanupError) {
      logger.error('エクスポートファイルクリーンアップエラー', { 
        error: cleanupError, 
        userId: req.user!.id 
      });

      res.status(500).json({
        error: 'Cleanup Error',
        message: 'エクスポートファイルのクリーンアップに失敗しました'
      });
    }
  })
);

export default router;