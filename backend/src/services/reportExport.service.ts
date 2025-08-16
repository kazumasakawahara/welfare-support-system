import * as fs from 'fs';
import * as path from 'path';
import { createObjectCsvWriter } from 'csv-writer';
import puppeteer from 'puppeteer';
import ExcelJS from 'exceljs';
import { 
  RecordStatistics, 
  IssueAnalysis, 
  SupporterActivityReport, 
  ClientActivityReport,
  DashboardMetrics 
} from './analytics.service';
import { logger } from '../utils/logger';

export interface ExportOptions {
  format: 'csv' | 'pdf' | 'excel';
  template?: 'kitakyushu' | 'standard';
  includeCharts?: boolean;
}

export interface ReportData {
  title: string;
  period: {
    startDate: Date;
    endDate: Date;
  };
  recordStatistics?: RecordStatistics;
  issueAnalysis?: IssueAnalysis;
  supporterReports?: SupporterActivityReport[];
  clientReports?: ClientActivityReport[];
  dashboardMetrics?: DashboardMetrics;
}

class ReportExportService {
  private readonly exportDir: string;

  constructor() {
    this.exportDir = path.join(process.cwd(), 'exports');
    this.ensureExportDirectory();
  }

  private ensureExportDirectory(): void {
    if (!fs.existsSync(this.exportDir)) {
      fs.mkdirSync(this.exportDir, { recursive: true });
    }
  }

  /**
   * CSV形式でレポートをエクスポート
   */
  async exportToCSV(data: ReportData, options: ExportOptions = { format: 'csv' }): Promise<string> {
    try {
      logger.info('CSVエクスポート開始', { title: data.title, format: options.format });

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const fileName = `${data.title.replace(/\s+/g, '_')}_${timestamp}.csv`;
      const filePath = path.join(this.exportDir, fileName);

      // 記録統計データをCSV形式に変換
      if (data.recordStatistics) {
        await this.exportRecordStatisticsToCSV(data.recordStatistics, data.period, filePath);
      }

      // 支援者レポートをCSV形式に変換
      if (data.supporterReports && data.supporterReports.length > 0) {
        const supporterFileName = `supporter_activity_${timestamp}.csv`;
        const supporterFilePath = path.join(this.exportDir, supporterFileName);
        await this.exportSupporterReportsToCSV(data.supporterReports, supporterFilePath);
      }

      // 対象者レポートをCSV形式に変換
      if (data.clientReports && data.clientReports.length > 0) {
        const clientFileName = `client_activity_${timestamp}.csv`;
        const clientFilePath = path.join(this.exportDir, clientFileName);
        await this.exportClientReportsToCSV(data.clientReports, clientFilePath);
      }

      logger.info('CSVエクスポート完了', { filePath });
      return filePath;
    } catch (error) {
      logger.error('CSVエクスポートエラー', { error, title: data.title });
      throw error;
    }
  }

  /**
   * PDF形式でレポートをエクスポート
   */
  async exportToPDF(data: ReportData, options: ExportOptions = { format: 'pdf' }): Promise<string> {
    try {
      logger.info('PDFエクスポート開始', { title: data.title, template: options.template });

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const fileName = `${data.title.replace(/\s+/g, '_')}_${timestamp}.pdf`;
      const filePath = path.join(this.exportDir, fileName);

      // HTMLテンプレートを生成
      const htmlContent = this.generateHTMLReport(data, options);

      // PuppeteerでPDF生成
      const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });

      const page = await browser.newPage();
      await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

      await page.pdf({
        path: filePath,
        format: 'A4',
        printBackground: true,
        margin: {
          top: '20mm',
          right: '15mm',
          bottom: '20mm',
          left: '15mm'
        }
      });

      await browser.close();

      logger.info('PDFエクスポート完了', { filePath });
      return filePath;
    } catch (error) {
      logger.error('PDFエクスポートエラー', { error, title: data.title });
      throw error;
    }
  }

  /**
   * 記録統計データをCSVに出力
   */
  private async exportRecordStatisticsToCSV(
    statistics: RecordStatistics, 
    period: { startDate: Date; endDate: Date },
    filePath: string
  ): Promise<void> {
    const csvWriter = createObjectCsvWriter({
      path: filePath,
      header: [
        { id: 'metric', title: '項目' },
        { id: 'value', title: '値' },
        { id: 'period', title: '期間' }
      ],
      encoding: 'utf8'
    });

    const records = [
      {
        metric: '総記録数',
        value: statistics.totalRecords,
        period: `${period.startDate.toLocaleDateString('ja-JP')} - ${period.endDate.toLocaleDateString('ja-JP')}`
      },
      {
        metric: 'ポジティブ記録数',
        value: statistics.recordsByType.POSITIVE,
        period: `${period.startDate.toLocaleDateString('ja-JP')} - ${period.endDate.toLocaleDateString('ja-JP')}`
      },
      {
        metric: '問題記録数',
        value: statistics.recordsByType.ISSUE,
        period: `${period.startDate.toLocaleDateString('ja-JP')} - ${period.endDate.toLocaleDateString('ja-JP')}`
      },
      {
        metric: '対応記録数',
        value: statistics.recordsByType.RESPONSE,
        period: `${period.startDate.toLocaleDateString('ja-JP')} - ${period.endDate.toLocaleDateString('ja-JP')}`
      },
      {
        metric: '一般記録数',
        value: statistics.recordsByType.GENERAL,
        period: `${period.startDate.toLocaleDateString('ja-JP')} - ${period.endDate.toLocaleDateString('ja-JP')}`
      },
      {
        metric: '重要記録数',
        value: statistics.importantRecordsCount,
        period: `${period.startDate.toLocaleDateString('ja-JP')} - ${period.endDate.toLocaleDateString('ja-JP')}`
      },
      {
        metric: '1日平均記録数',
        value: Math.round(statistics.averageRecordsPerDay * 100) / 100,
        period: `${period.startDate.toLocaleDateString('ja-JP')} - ${period.endDate.toLocaleDateString('ja-JP')}`
      }
    ];

    await csvWriter.writeRecords(records);
  }

  /**
   * 支援者レポートをCSVに出力
   */
  private async exportSupporterReportsToCSV(
    reports: SupporterActivityReport[],
    filePath: string
  ): Promise<void> {
    const csvWriter = createObjectCsvWriter({
      path: filePath,
      header: [
        { id: 'supporterName', title: '支援者名' },
        { id: 'totalRecords', title: '総記録数' },
        { id: 'positiveRecords', title: 'ポジティブ記録' },
        { id: 'issueRecords', title: '問題記録' },
        { id: 'responseRecords', title: '対応記録' },
        { id: 'generalRecords', title: '一般記録' },
        { id: 'clientsSupported', title: '支援対象者数' },
        { id: 'averageRecordsPerClient', title: '対象者あたり平均記録数' },
        { id: 'mostActiveMonth', title: '最も活動的な月' },
        { id: 'responseTime', title: '平均対応時間（日）' }
      ],
      encoding: 'utf8'
    });

    const records = reports.map(report => ({
      supporterName: report.supporterName,
      totalRecords: report.totalRecords,
      positiveRecords: report.recordsByType.POSITIVE,
      issueRecords: report.recordsByType.ISSUE,
      responseRecords: report.recordsByType.RESPONSE,
      generalRecords: report.recordsByType.GENERAL,
      clientsSupported: report.clientsSupported,
      averageRecordsPerClient: Math.round(report.averageRecordsPerClient * 100) / 100,
      mostActiveMonth: report.mostActiveMonth,
      responseTime: Math.round(report.responseTime * 100) / 100
    }));

    await csvWriter.writeRecords(records);
  }

  /**
   * 対象者レポートをCSVに出力
   */
  private async exportClientReportsToCSV(
    reports: ClientActivityReport[],
    filePath: string
  ): Promise<void> {
    const csvWriter = createObjectCsvWriter({
      path: filePath,
      header: [
        { id: 'clientName', title: '対象者名' },
        { id: 'clientCode', title: '対象者コード' },
        { id: 'totalRecords', title: '総記録数' },
        { id: 'positiveRecords', title: 'ポジティブ記録' },
        { id: 'issueRecords', title: '問題記録' },
        { id: 'responseRecords', title: '対応記録' },
        { id: 'generalRecords', title: '一般記録' },
        { id: 'supportersInvolved', title: '関与支援者数' },
        { id: 'issueCount', title: '問題数' },
        { id: 'positiveCount', title: 'ポジティブ数' },
        { id: 'lastRecordDate', title: '最新記録日' },
        { id: 'supportTrend', title: '支援傾向' }
      ],
      encoding: 'utf8'
    });

    const records = reports.map(report => ({
      clientName: report.clientName,
      clientCode: report.clientCode,
      totalRecords: report.totalRecords,
      positiveRecords: report.recordsByType.POSITIVE,
      issueRecords: report.recordsByType.ISSUE,
      responseRecords: report.recordsByType.RESPONSE,
      generalRecords: report.recordsByType.GENERAL,
      supportersInvolved: report.supportersInvolved,
      issueCount: report.issueCount,
      positiveCount: report.positiveCount,
      lastRecordDate: report.lastRecordDate.toLocaleDateString('ja-JP'),
      supportTrend: report.supportTrend === 'improving' ? '改善' : 
                   report.supportTrend === 'declining' ? '悪化' : '安定'
    }));

    await csvWriter.writeRecords(records);
  }

  /**
   * HTMLレポートテンプレートを生成
   */
  private generateHTMLReport(data: ReportData, options: ExportOptions): string {
    const isKitakyushuTemplate = options.template === 'kitakyushu';
    
    return `
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${data.title}</title>
    <style>
        body {
            font-family: 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', sans-serif;
            margin: 0;
            padding: 20px;
            color: #333;
            line-height: 1.6;
        }
        
        .header {
            text-align: center;
            margin-bottom: 30px;
            border-bottom: 2px solid #0066cc;
            padding-bottom: 20px;
        }
        
        .header h1 {
            color: #0066cc;
            margin: 0;
            font-size: 24px;
        }
        
        .header .period {
            color: #666;
            margin-top: 10px;
            font-size: 14px;
        }
        
        ${isKitakyushuTemplate ? `
        .header::before {
            content: "北九州市障害者支援システム";
            display: block;
            font-size: 16px;
            color: #0066cc;
            margin-bottom: 10px;
            font-weight: bold;
        }
        ` : ''}
        
        .section {
            margin-bottom: 30px;
            page-break-inside: avoid;
        }
        
        .section h2 {
            color: #0066cc;
            border-left: 4px solid #0066cc;
            padding-left: 10px;
            margin-bottom: 15px;
            font-size: 18px;
        }
        
        .metrics-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin-bottom: 20px;
        }
        
        .metric-card {
            background: #f8f9fa;
            padding: 15px;
            border-radius: 8px;
            border-left: 4px solid #0066cc;
        }
        
        .metric-card .label {
            font-size: 12px;
            color: #666;
            margin-bottom: 5px;
        }
        
        .metric-card .value {
            font-size: 24px;
            font-weight: bold;
            color: #0066cc;
        }
        
        .table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
        }
        
        .table th,
        .table td {
            border: 1px solid #ddd;
            padding: 8px;
            text-align: left;
            font-size: 12px;
        }
        
        .table th {
            background-color: #f2f2f2;
            font-weight: bold;
        }
        
        .table tr:nth-child(even) {
            background-color: #f9f9f9;
        }
        
        .footer {
            margin-top: 40px;
            text-align: center;
            font-size: 12px;
            color: #666;
            border-top: 1px solid #ddd;
            padding-top: 20px;
        }
        
        @media print {
            body { margin: 0; }
            .section { page-break-inside: avoid; }
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>${data.title}</h1>
        <div class="period">
            期間: ${data.period.startDate.toLocaleDateString('ja-JP')} - ${data.period.endDate.toLocaleDateString('ja-JP')}
        </div>
    </div>

    ${data.recordStatistics ? this.generateRecordStatisticsHTML(data.recordStatistics) : ''}
    ${data.issueAnalysis ? this.generateIssueAnalysisHTML(data.issueAnalysis) : ''}
    ${data.supporterReports ? this.generateSupporterReportsHTML(data.supporterReports) : ''}
    ${data.clientReports ? this.generateClientReportsHTML(data.clientReports) : ''}
    ${data.dashboardMetrics ? this.generateDashboardMetricsHTML(data.dashboardMetrics) : ''}

    <div class="footer">
        <p>生成日時: ${new Date().toLocaleString('ja-JP')}</p>
        ${isKitakyushuTemplate ? '<p>北九州市障害者支援システム</p>' : ''}
    </div>
</body>
</html>`;
  }

  private generateRecordStatisticsHTML(statistics: RecordStatistics): string {
    return `
    <div class="section">
        <h2>記録統計情報</h2>
        <div class="metrics-grid">
            <div class="metric-card">
                <div class="label">総記録数</div>
                <div class="value">${statistics.totalRecords}</div>
            </div>
            <div class="metric-card">
                <div class="label">ポジティブ記録</div>
                <div class="value">${statistics.recordsByType.POSITIVE}</div>
            </div>
            <div class="metric-card">
                <div class="label">問題記録</div>
                <div class="value">${statistics.recordsByType.ISSUE}</div>
            </div>
            <div class="metric-card">
                <div class="label">対応記録</div>
                <div class="value">${statistics.recordsByType.RESPONSE}</div>
            </div>
            <div class="metric-card">
                <div class="label">重要記録</div>
                <div class="value">${statistics.importantRecordsCount}</div>
            </div>
            <div class="metric-card">
                <div class="label">1日平均記録数</div>
                <div class="value">${Math.round(statistics.averageRecordsPerDay * 100) / 100}</div>
            </div>
        </div>
        
        <h3>よく使用されるタグ</h3>
        <table class="table">
            <thead>
                <tr>
                    <th>タグ</th>
                    <th>使用回数</th>
                </tr>
            </thead>
            <tbody>
                ${statistics.mostUsedTags.map(tag => `
                    <tr>
                        <td>${tag.tag}</td>
                        <td>${tag.count}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    </div>`;
  }

  private generateIssueAnalysisHTML(analysis: IssueAnalysis): string {
    return `
    <div class="section">
        <h2>問題分析</h2>
        <div class="metrics-grid">
            <div class="metric-card">
                <div class="label">総問題数</div>
                <div class="value">${analysis.totalIssues}</div>
            </div>
            <div class="metric-card">
                <div class="label">解決率</div>
                <div class="value">${Math.round(analysis.issueResolutionRate)}%</div>
            </div>
            <div class="metric-card">
                <div class="label">平均解決時間</div>
                <div class="value">${Math.round(analysis.averageResolutionTime * 100) / 100}日</div>
            </div>
            <div class="metric-card">
                <div class="label">未解決問題</div>
                <div class="value">${analysis.unresolvedIssues}</div>
            </div>
        </div>
        
        <h3>主な問題カテゴリ</h3>
        <table class="table">
            <thead>
                <tr>
                    <th>カテゴリ</th>
                    <th>発生回数</th>
                </tr>
            </thead>
            <tbody>
                ${analysis.topIssueCategories.map(category => `
                    <tr>
                        <td>${category.category}</td>
                        <td>${category.count}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    </div>`;
  }

  private generateSupporterReportsHTML(reports: SupporterActivityReport[]): string {
    return `
    <div class="section">
        <h2>支援者別活動レポート</h2>
        <table class="table">
            <thead>
                <tr>
                    <th>支援者名</th>
                    <th>総記録数</th>
                    <th>支援対象者数</th>
                    <th>平均対応時間</th>
                    <th>最も活動的な月</th>
                </tr>
            </thead>
            <tbody>
                ${reports.slice(0, 10).map(report => `
                    <tr>
                        <td>${report.supporterName}</td>
                        <td>${report.totalRecords}</td>
                        <td>${report.clientsSupported}</td>
                        <td>${Math.round(report.responseTime * 100) / 100}日</td>
                        <td>${report.mostActiveMonth}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    </div>`;
  }

  private generateClientReportsHTML(reports: ClientActivityReport[]): string {
    return `
    <div class="section">
        <h2>対象者別活動レポート</h2>
        <table class="table">
            <thead>
                <tr>
                    <th>対象者名</th>
                    <th>対象者コード</th>
                    <th>総記録数</th>
                    <th>関与支援者数</th>
                    <th>支援傾向</th>
                    <th>最新記録日</th>
                </tr>
            </thead>
            <tbody>
                ${reports.slice(0, 10).map(report => `
                    <tr>
                        <td>${report.clientName}</td>
                        <td>${report.clientCode}</td>
                        <td>${report.totalRecords}</td>
                        <td>${report.supportersInvolved}</td>
                        <td>${report.supportTrend === 'improving' ? '改善' : 
                             report.supportTrend === 'declining' ? '悪化' : '安定'}</td>
                        <td>${report.lastRecordDate.toLocaleDateString('ja-JP')}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    </div>`;
  }

  private generateDashboardMetricsHTML(metrics: DashboardMetrics): string {
    return `
    <div class="section">
        <h2>ダッシュボードメトリクス</h2>
        <div class="metrics-grid">
            <div class="metric-card">
                <div class="label">総対象者数</div>
                <div class="value">${metrics.totalClients}</div>
            </div>
            <div class="metric-card">
                <div class="label">総記録数</div>
                <div class="value">${metrics.totalRecords}</div>
            </div>
            <div class="metric-card">
                <div class="label">総支援者数</div>
                <div class="value">${metrics.totalSupporters}</div>
            </div>
            <div class="metric-card">
                <div class="label">今月アクティブ対象者</div>
                <div class="value">${metrics.activeClientsThisMonth}</div>
            </div>
            <div class="metric-card">
                <div class="label">今週の新規記録</div>
                <div class="value">${metrics.newRecordsThisWeek}</div>
            </div>
            <div class="metric-card">
                <div class="label">未解決問題</div>
                <div class="value">${metrics.pendingIssues}</div>
            </div>
        </div>
    </div>`;
  }

  /**
   * エクスポートファイルを削除
   */
  async deleteExportFile(filePath: string): Promise<void> {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        logger.info('エクスポートファイル削除完了', { filePath });
      }
    } catch (error) {
      logger.error('エクスポートファイル削除エラー', { error, filePath });
      throw error;
    }
  }

  /**
   * エクスポートディレクトリのクリーンアップ（7日以上古いファイルを削除）
   */
  async cleanupOldExports(): Promise<void> {
    try {
      const files = fs.readdirSync(this.exportDir);
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      for (const file of files) {
        const filePath = path.join(this.exportDir, file);
        const stats = fs.statSync(filePath);
        
        if (stats.mtime < sevenDaysAgo) {
          fs.unlinkSync(filePath);
          logger.info('古いエクスポートファイル削除', { filePath });
        }
      }
    } catch (error) {
      logger.error('エクスポートファイルクリーンアップエラー', { error });
    }
  }
}

export const reportExportService = new ReportExportService();