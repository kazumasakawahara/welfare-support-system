import { Router, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { AuthenticatedRequest, authenticateToken } from '../middleware/auth';
import { requirePermission, Resource, Action } from '../middleware/rbac';
import { analyticsService } from '../services/analytics.service';
import { reportExportService, ReportData } from '../services/reportExport.service';
import { auditLogger } from '../services/auditService';
import { logger } from '../utils/logger';
import Joi from 'joi';

const router = Router();

// バリデーションスキーマ
const reportRequestSchema = Joi.object({
  templateId: Joi.string().required(),
  parameters: Joi.object().required(),
  outputFormat: Joi.string().valid('pdf', 'csv', 'excel').required(),
  includeCharts: Joi.boolean().default(true),
  customSections: Joi.array().items(Joi.string()).optional(),
});

const reportConfigSchema = Joi.object({
  period: Joi.object({
    startDate: Joi.date().required(),
    endDate: Joi.date().required(),
  }).required(),
  clientId: Joi.string().optional(),
  supporterId: Joi.string().optional(),
  wards: Joi.array().items(Joi.string()).optional(),
  template: Joi.string().valid('kitakyushu', 'standard').default('standard'),
});

/**
 * レポート設定一覧を取得
 */
router.get('/configs',
  authenticateToken,
  requirePermission(Resource.REPORT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    try {
      // 北九州市向けレポート設定
      const reportConfigs = [
        {
          id: 'monthly-summary',
          title: '月次サマリーレポート',
          description: '対象者数、記録数、アラート状況の月次まとめ',
          type: 'statistics',
          template: {
            id: 'monthly-summary-template',
            name: '月次サマリーテンプレート',
            description: '北九州市向け月次統計レポート',
            sections: [
              { id: 'overview', title: '概要', type: 'summary', order: 1, config: {}, isRequired: true, isCustomizable: false },
              { id: 'client-stats', title: '対象者統計', type: 'chart', order: 2, config: {}, isRequired: true, isCustomizable: true },
              { id: 'record-stats', title: '記録統計', type: 'chart', order: 3, config: {}, isRequired: true, isCustomizable: true },
              { id: 'alerts', title: 'アラート一覧', type: 'table', order: 4, config: {}, isRequired: false, isCustomizable: true },
            ],
            layout: 'portrait',
            pageSize: 'A4',
            includeCharts: true,
            includeTables: true,
          },
          parameters: [
            {
              id: 'period',
              name: 'period',
              label: '対象期間',
              type: 'dateRange',
              required: true,
            },
            {
              id: 'wards',
              name: 'wards',
              label: '対象区',
              type: 'multiSelect',
              required: false,
              options: [
                { value: '門司区', label: '門司区' },
                { value: '小倉北区', label: '小倉北区' },
                { value: '小倉南区', label: '小倉南区' },
                { value: '若松区', label: '若松区' },
                { value: '八幡東区', label: '八幡東区' },
                { value: '八幡西区', label: '八幡西区' },
                { value: '戸畑区', label: '戸畑区' },
              ],
            },
          ],
          outputFormats: ['pdf', 'csv', 'excel'],
          isCustomizable: true,
        },
        {
          id: 'client-detail',
          title: '対象者詳細レポート',
          description: '特定の対象者の詳細情報と支援履歴',
          type: 'client',
          template: {
            id: 'client-detail-template',
            name: '対象者詳細テンプレート',
            description: '個別対象者の詳細レポート',
            sections: [
              { id: 'basic-info', title: '基本情報', type: 'summary', order: 1, config: {}, isRequired: true, isCustomizable: false },
              { id: 'disability-info', title: '障害情報', type: 'table', order: 2, config: {}, isRequired: true, isCustomizable: false },
              { id: 'support-history', title: '支援履歴', type: 'table', order: 3, config: {}, isRequired: true, isCustomizable: true },
              { id: 'record-timeline', title: '記録タイムライン', type: 'chart', order: 4, config: {}, isRequired: false, isCustomizable: true },
            ],
            layout: 'portrait',
            pageSize: 'A4',
            includeCharts: true,
            includeTables: true,
          },
          parameters: [
            {
              id: 'clientId',
              name: 'clientId',
              label: '対象者',
              type: 'select',
              required: true,
            },
            {
              id: 'period',
              name: 'period',
              label: '記録対象期間',
              type: 'dateRange',
              required: true,
            },
          ],
          outputFormats: ['pdf', 'excel'],
          isCustomizable: true,
        },
        {
          id: 'ward-analysis',
          title: '区別分析レポート',
          description: '北九州市各区の対象者分布と支援状況分析',
          type: 'statistics',
          template: {
            id: 'ward-analysis-template',
            name: '区別分析テンプレート',
            description: '北九州市7区の詳細分析レポート',
            sections: [
              { id: 'ward-overview', title: '区別概要', type: 'chart', order: 1, config: {}, isRequired: true, isCustomizable: false },
              { id: 'demographic', title: '人口統計', type: 'table', order: 2, config: {}, isRequired: true, isCustomizable: true },
              { id: 'service-usage', title: 'サービス利用状況', type: 'chart', order: 3, config: {}, isRequired: true, isCustomizable: true },
              { id: 'facility-info', title: '施設情報', type: 'table', order: 4, config: {}, isRequired: false, isCustomizable: true },
            ],
            layout: 'landscape',
            pageSize: 'A4',
            includeCharts: true,
            includeTables: true,
          },
          parameters: [
            {
              id: 'targetWard',
              name: 'targetWard',
              label: '対象区',
              type: 'select',
              required: false,
              options: [
                { value: 'all', label: 'すべての区' },
                { value: '門司区', label: '門司区' },
                { value: '小倉北区', label: '小倉北区' },
                { value: '小倉南区', label: '小倉南区' },
                { value: '若松区', label: '若松区' },
                { value: '八幡東区', label: '八幡東区' },
                { value: '八幡西区', label: '八幡西区' },
                { value: '戸畑区', label: '戸畑区' },
              ],
              defaultValue: 'all',
            },
            {
              id: 'period',
              name: 'period',
              label: '分析期間',
              type: 'dateRange',
              required: true,
            },
          ],
          outputFormats: ['pdf', 'excel'],
          isCustomizable: true,
        },
        {
          id: 'activity-report',
          title: '活動実績レポート',
          description: '支援者の活動実績と記録作成状況',
          type: 'activity',
          template: {
            id: 'activity-report-template',
            name: '活動実績テンプレート',
            description: '支援者活動の詳細レポート',
            sections: [
              { id: 'activity-summary', title: '活動概要', type: 'summary', order: 1, config: {}, isRequired: true, isCustomizable: false },
              { id: 'supporter-ranking', title: '支援者別実績', type: 'table', order: 2, config: {}, isRequired: true, isCustomizable: true },
              { id: 'record-trends', title: '記録作成推移', type: 'chart', order: 3, config: {}, isRequired: true, isCustomizable: true },
              { id: 'category-analysis', title: '記録分類分析', type: 'chart', order: 4, config: {}, isRequired: false, isCustomizable: true },
            ],
            layout: 'portrait',
            pageSize: 'A4',
            includeCharts: true,
            includeTables: true,
          },
          parameters: [
            {
              id: 'period',
              name: 'period',
              label: '対象期間',
              type: 'dateRange',
              required: true,
            },
            {
              id: 'supporterId',
              name: 'supporterId',
              label: '対象支援者',
              type: 'select',
              required: false,
              options: [
                { value: 'all', label: 'すべての支援者' },
              ],
              defaultValue: 'all',
            },
          ],
          outputFormats: ['pdf', 'csv', 'excel'],
          isCustomizable: true,
        },
      ];

      await auditLogger.log({
        action: 'REPORT_CONFIGS_ACCESSED',
        resource: 'reports',
        userId: req.user!.id,
        details: {
          configCount: reportConfigs.length,
        },
        ipAddress: req.ip,
      });

      res.json({
        success: true,
        data: reportConfigs,
        message: 'レポート設定を取得しました',
      });
    } catch (error) {
      logger.error('レポート設定取得エラー', { error, userId: req.user?.id });
      throw error;
    }
  })
);

/**
 * レポートを生成
 */
router.post('/generate',
  authenticateToken,
  requirePermission(Resource.REPORT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { error, value } = reportRequestSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: 'リクエストデータが無効です',
          errors: error.details.map(d => d.message),
        });
      }

      const { templateId, parameters, outputFormat, includeCharts } = value;

      // パラメータから期間を抽出
      const period = {
        startDate: new Date(parameters.period_start || parameters.startDate),
        endDate: new Date(parameters.period_end || parameters.endDate),
      };

      const clientId = parameters.clientId;
      const supporterId = parameters.supporterId;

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
        title: getReportTitle(templateId, parameters),
        period,
        recordStatistics,
        issueAnalysis,
        supporterReports,
        clientReports,
        dashboardMetrics
      };

      // レポートを生成してレスポンス
      const reportResponse = {
        id: `report-${Date.now()}`,
        title: reportData.title,
        generatedAt: new Date(),
        parameters,
        sections: generateReportSections(templateId, reportData, includeCharts),
        metadata: {
          recordCount: recordStatistics.totalRecords,
          generatedBy: req.user!.username,
          period,
        },
      };

      await auditLogger.log({
        action: 'REPORT_GENERATED',
        resource: 'reports',
        userId: req.user!.id,
        details: {
          templateId,
          outputFormat,
          period,
          recordCount: recordStatistics.totalRecords,
        },
        ipAddress: req.ip,
      });

      res.json({
        success: true,
        data: reportResponse,
        message: 'レポートを生成しました',
      });
    } catch (error) {
      logger.error('レポート生成エラー', { error, userId: req.user?.id });
      throw error;
    }
  })
);

/**
 * レポートをエクスポート
 */
router.post('/export',
  authenticateToken,
  requirePermission(Resource.REPORT, Action.EXPORT),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { error, value } = reportConfigSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: 'リクエストデータが無効です',
          errors: error.details.map(d => d.message),
        });
      }

      const { period, clientId, supporterId, template } = value;
      const format = req.query.format as string || 'pdf';

      if (!['pdf', 'csv'].includes(format)) {
        return res.status(400).json({
          success: false,
          message: 'サポートされていない出力形式です',
        });
      }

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

      // エクスポートオプション
      const exportOptions = {
        format: format as 'csv' | 'pdf',
        template: template as 'kitakyushu' | 'standard',
        includeCharts: format === 'pdf',
      };

      // ファイルを生成
      let filePath: string;
      if (format === 'csv') {
        filePath = await reportExportService.exportToCSV(reportData, exportOptions);
      } else {
        filePath = await reportExportService.exportToPDF(reportData, exportOptions);
      }

      await auditLogger.log({
        action: 'REPORT_EXPORTED',
        resource: 'reports',
        userId: req.user!.id,
        details: {
          format,
          template,
          period,
          clientId,
          supporterId,
        },
        ipAddress: req.ip,
      });

      // ファイルをダウンロード
      res.download(filePath, (err) => {
        if (err) {
          logger.error('ファイルダウンロードエラー', { error: err, filePath });
        }
        
        // ダウンロード完了後にファイルを削除（非同期）
        setTimeout(() => {
          reportExportService.deleteExportFile(filePath).catch(deleteErr => {
            logger.error('エクスポートファイル削除エラー', { error: deleteErr, filePath });
          });
        }, 5000);
      });
    } catch (error) {
      logger.error('レポートエクスポートエラー', { error, userId: req.user?.id });
      throw error;
    }
  })
);

/**
 * レポート履歴を取得
 */
router.get('/history',
  authenticateToken,
  requirePermission(Resource.REPORT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    try {
      // 実際の実装では、データベースからレポート履歴を取得
      // ここではモックデータを返す
      const mockHistory = [
        {
          id: 'report-1',
          title: '2024年1月 月次サマリーレポート',
          templateName: '月次サマリーテンプレート',
          generatedAt: new Date('2024-02-01T09:00:00'),
          generatedBy: req.user!.username,
          parameters: {
            period_start: '2024-01-01',
            period_end: '2024-01-31',
            wards: ['小倉北区', '八幡西区'],
          },
          outputFormat: 'pdf',
          fileSize: 2048576,
          status: 'completed',
        },
      ];

      await auditLogger.log({
        action: 'REPORT_HISTORY_ACCESSED',
        resource: 'reports',
        userId: req.user!.id,
        details: {
          historyCount: mockHistory.length,
        },
        ipAddress: req.ip,
      });

      res.json({
        success: true,
        data: mockHistory,
        message: 'レポート履歴を取得しました',
      });
    } catch (error) {
      logger.error('レポート履歴取得エラー', { error, userId: req.user?.id });
      throw error;
    }
  })
);

// ヘルパー関数
function getReportTitle(templateId: string, parameters: any): string {
  switch (templateId) {
    case 'monthly-summary':
      return '月次サマリーレポート';
    case 'client-detail':
      return '対象者詳細レポート';
    case 'ward-analysis':
      return '区別分析レポート';
    case 'activity-report':
      return '活動実績レポート';
    default:
      return 'カスタムレポート';
  }
}

function generateReportSections(templateId: string, reportData: ReportData, includeCharts: boolean): any[] {
  const sections = [];

  // 概要セクション
  sections.push({
    id: 'overview',
    title: '概要',
    type: 'summary',
    data: {
      '総対象者数': reportData.dashboardMetrics?.totalClients || 0,
      '総記録数': reportData.recordStatistics?.totalRecords || 0,
      '総支援者数': reportData.dashboardMetrics?.totalSupporters || 0,
      'アクティブ対象者': reportData.dashboardMetrics?.activeClientsThisMonth || 0,
    },
  });

  // 記録統計チャート
  if (includeCharts && reportData.recordStatistics) {
    sections.push({
      id: 'record-stats',
      title: '記録統計',
      type: 'chart',
      data: {},
      chartConfig: {
        type: 'bar',
        data: {
          labels: ['ポジティブ', '問題', '対応', '一般'],
          datasets: [{
            label: '件数',
            data: [
              reportData.recordStatistics.recordsByType.POSITIVE,
              reportData.recordStatistics.recordsByType.ISSUE,
              reportData.recordStatistics.recordsByType.RESPONSE,
              reportData.recordStatistics.recordsByType.GENERAL,
            ],
          }]
        },
      },
    });
  }

  // 支援者活動テーブル
  if (reportData.supporterReports && reportData.supporterReports.length > 0) {
    sections.push({
      id: 'supporter-activity',
      title: '支援者別活動',
      type: 'table',
      data: {
        headers: ['支援者名', '総記録数', '支援対象者数', '平均対応時間'],
        rows: reportData.supporterReports.slice(0, 10).map(report => [
          report.supporterName,
          report.totalRecords,
          report.clientsSupported,
          `${Math.round(report.responseTime * 100) / 100}日`,
        ]),
      },
    });
  }

  return sections;
}

export default router;