import { reportExportService, ReportData, ExportOptions } from '../services/reportExport.service';
import * as fs from 'fs';
import * as path from 'path';

// Mock dependencies
jest.mock('puppeteer', () => ({
  launch: jest.fn()
}));
jest.mock('../utils/logger');

describe('ReportExportService', () => {
  const mockReportData: ReportData = {
    title: 'テストレポート',
    period: {
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-01-31')
    },
    recordStatistics: {
      totalRecords: 100,
      recordsByType: {
        POSITIVE: 40,
        ISSUE: 30,
        RESPONSE: 20,
        GENERAL: 10
      },
      recordsByMonth: {
        '2024-01': 100
      },
      recordsByWeek: {
        '2024-01-01': 25,
        '2024-01-08': 25,
        '2024-01-15': 25,
        '2024-01-22': 25
      },
      importantRecordsCount: 15,
      averageRecordsPerDay: 3.2,
      mostUsedTags: [
        { tag: '支援', count: 20 },
        { tag: '問題', count: 15 }
      ]
    },
    issueAnalysis: {
      totalIssues: 30,
      issuesByMonth: {
        '2024-01': 30
      },
      issueResolutionRate: 80.0,
      averageResolutionTime: 2.5,
      topIssueCategories: [
        { category: '行動問題', count: 10 },
        { category: 'コミュニケーション', count: 8 }
      ],
      unresolvedIssues: 6
    },
    supporterReports: [
      {
        supporterId: 'supporter-1',
        supporterName: '田中 太郎',
        totalRecords: 50,
        recordsByType: {
          POSITIVE: 20,
          ISSUE: 15,
          RESPONSE: 10,
          GENERAL: 5
        },
        clientsSupported: 10,
        averageRecordsPerClient: 5.0,
        mostActiveMonth: '2024-01',
        responseTime: 1.5
      }
    ],
    clientReports: [
      {
        clientId: 'client-1',
        clientName: '佐藤 花子',
        clientCode: 'C001',
        totalRecords: 25,
        recordsByType: {
          POSITIVE: 10,
          ISSUE: 8,
          RESPONSE: 5,
          GENERAL: 2
        },
        supportersInvolved: 3,
        issueCount: 8,
        positiveCount: 10,
        lastRecordDate: new Date('2024-01-31'),
        supportTrend: 'improving' as const
      }
    ]
  };

  afterEach(() => {
    // テスト後にエクスポートファイルをクリーンアップ
    const exportDir = path.join(process.cwd(), 'exports');
    if (fs.existsSync(exportDir)) {
      const files = fs.readdirSync(exportDir);
      files.forEach(file => {
        const filePath = path.join(exportDir, file);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      });
    }
  });

  describe('exportToCSV', () => {
    it('CSVファイルを正しく生成する', async () => {
      const options: ExportOptions = { format: 'csv' };
      
      const filePath = await reportExportService.exportToCSV(mockReportData, options);
      
      expect(fs.existsSync(filePath)).toBe(true);
      expect(path.extname(filePath)).toBe('.csv');
      
      const content = fs.readFileSync(filePath, 'utf8');
      expect(content).toContain('項目,値,期間');
      expect(content).toContain('総記録数,100');
      expect(content).toContain('ポジティブ記録数,40');
    });

    it('支援者レポートのCSVファイルを生成する', async () => {
      const options: ExportOptions = { format: 'csv' };
      
      await reportExportService.exportToCSV(mockReportData, options);
      
      const exportDir = path.join(process.cwd(), 'exports');
      const files = fs.readdirSync(exportDir);
      const supporterFile = files.find(file => file.includes('supporter_activity'));
      
      expect(supporterFile).toBeDefined();
      
      if (supporterFile) {
        const content = fs.readFileSync(path.join(exportDir, supporterFile), 'utf8');
        expect(content).toContain('支援者名,総記録数');
        expect(content).toContain('田中 太郎,50');
      }
    });

    it('対象者レポートのCSVファイルを生成する', async () => {
      const options: ExportOptions = { format: 'csv' };
      
      await reportExportService.exportToCSV(mockReportData, options);
      
      const exportDir = path.join(process.cwd(), 'exports');
      const files = fs.readdirSync(exportDir);
      const clientFile = files.find(file => file.includes('client_activity'));
      
      expect(clientFile).toBeDefined();
      
      if (clientFile) {
        const content = fs.readFileSync(path.join(exportDir, clientFile), 'utf8');
        expect(content).toContain('対象者名,対象者コード');
        expect(content).toContain('佐藤 花子,C001');
      }
    });
  });

  describe('exportToPDF', () => {
    it('PDFファイル生成時にHTMLコンテンツを正しく生成する', async () => {
      // Puppeteerをモック
      const mockPage = {
        setContent: jest.fn().mockResolvedValue(undefined),
        pdf: jest.fn().mockResolvedValue(undefined),
      };
      
      const mockBrowser = {
        newPage: jest.fn().mockResolvedValue(mockPage),
        close: jest.fn().mockResolvedValue(undefined)
      };

      const puppeteer = require('puppeteer');
      (puppeteer.launch as jest.Mock).mockResolvedValue(mockBrowser);

      const options: ExportOptions = { 
        format: 'pdf',
        template: 'kitakyushu'
      };
      
      const filePath = await reportExportService.exportToPDF(mockReportData, options);
      
      expect(puppeteer.launch).toHaveBeenCalledWith({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });
      expect(mockBrowser.newPage).toHaveBeenCalled();
      expect(mockPage.setContent).toHaveBeenCalled();
      expect(mockPage.pdf).toHaveBeenCalled();
      expect(mockBrowser.close).toHaveBeenCalled();
      expect(path.extname(filePath)).toBe('.pdf');
    });
  });

  describe('deleteExportFile', () => {
    it('存在するファイルを正しく削除する', async () => {
      // テスト用ファイルを作成
      const exportDir = path.join(process.cwd(), 'exports');
      if (!fs.existsSync(exportDir)) {
        fs.mkdirSync(exportDir, { recursive: true });
      }
      
      const testFilePath = path.join(exportDir, 'test-file.txt');
      fs.writeFileSync(testFilePath, 'test content');
      
      expect(fs.existsSync(testFilePath)).toBe(true);
      
      await reportExportService.deleteExportFile(testFilePath);
      
      expect(fs.existsSync(testFilePath)).toBe(false);
    });

    it('存在しないファイルの削除でエラーが発生しない', async () => {
      const nonExistentPath = path.join(process.cwd(), 'exports', 'non-existent.txt');
      
      await expect(reportExportService.deleteExportFile(nonExistentPath))
        .resolves.not.toThrow();
    });
  });

  describe('cleanupOldExports', () => {
    it('古いファイルを正しく削除する', async () => {
      const exportDir = path.join(process.cwd(), 'exports');
      if (!fs.existsSync(exportDir)) {
        fs.mkdirSync(exportDir, { recursive: true });
      }
      
      // 古いファイルを作成（8日前）
      const oldFilePath = path.join(exportDir, 'old-file.txt');
      fs.writeFileSync(oldFilePath, 'old content');
      
      // ファイルの更新日時を8日前に設定
      const eightDaysAgo = new Date();
      eightDaysAgo.setDate(eightDaysAgo.getDate() - 8);
      fs.utimesSync(oldFilePath, eightDaysAgo, eightDaysAgo);
      
      // 新しいファイルを作成
      const newFilePath = path.join(exportDir, 'new-file.txt');
      fs.writeFileSync(newFilePath, 'new content');
      
      expect(fs.existsSync(oldFilePath)).toBe(true);
      expect(fs.existsSync(newFilePath)).toBe(true);
      
      await reportExportService.cleanupOldExports();
      
      expect(fs.existsSync(oldFilePath)).toBe(false);
      expect(fs.existsSync(newFilePath)).toBe(true);
    });
  });
});