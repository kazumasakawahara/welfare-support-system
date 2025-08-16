import request from 'supertest';
import { app } from '../index';
import { databaseService } from '../services/database.service';

// Mock the database service and analytics service
jest.mock('../services/database.service');
jest.mock('../services/analytics.service', () => ({
  analyticsService: {
    getRecordStatistics: jest.fn(),
    getIssueAnalysis: jest.fn(),
    getSupporterActivityReport: jest.fn(),
    getClientActivityReport: jest.fn(),
    getDashboardMetrics: jest.fn(),
  }
}));
jest.mock('../utils/logger');
jest.mock('../services/auditService');

describe('Analytics Routes', () => {
  const mockToken = 'mock-jwt-token';
  const mockUser = {
    id: 'user-123',
    username: 'testuser',
    role: 'ADMIN',
    permissions: ['RECORD:READ', 'USER:READ', 'CLIENT:READ']
  };

  beforeEach(() => {
    // Mock JWT verification
    jest.doMock('jsonwebtoken', () => ({
      verify: jest.fn().mockReturnValue(mockUser)
    }));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/analytics/records/statistics', () => {
    it('期間指定で記録統計情報を取得できる', async () => {
      const { analyticsService } = require('../services/analytics.service');
      
      const mockStatistics = {
        totalRecords: 100,
        recordsByType: {
          POSITIVE: 40,
          ISSUE: 30,
          RESPONSE: 20,
          GENERAL: 10
        },
        recordsByMonth: {
          '2024-01': 50,
          '2024-02': 50
        },
        recordsByWeek: {
          '2024-01-01': 25,
          '2024-01-08': 25,
          '2024-02-01': 25,
          '2024-02-08': 25
        },
        importantRecordsCount: 15,
        averageRecordsPerDay: 3.2,
        mostUsedTags: [
          { tag: '支援', count: 20 },
          { tag: '問題', count: 15 }
        ]
      };

      analyticsService.getRecordStatistics.mockResolvedValue(mockStatistics);

      const response = await request(app)
        .get('/api/analytics/records/statistics')
        .query({
          startDate: '2024-01-01T00:00:00.000Z',
          endDate: '2024-02-29T23:59:59.999Z'
        })
        .set('Authorization', `Bearer ${mockToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockStatistics);
      expect(response.body.message).toBe('記録統計情報を取得しました');
    });

    it('バリデーションエラーで400を返す', async () => {
      const response = await request(app)
        .get('/api/analytics/records/statistics')
        .query({
          startDate: 'invalid-date',
          endDate: '2024-02-29T23:59:59.999Z'
        })
        .set('Authorization', `Bearer ${mockToken}`)
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
    });
  });

  describe('GET /api/analytics/issues/analysis', () => {
    it('問題分析情報を取得できる', async () => {
      const { analyticsService } = require('../services/analytics.service');
      
      const mockAnalysis = {
        totalIssues: 30,
        issuesByMonth: {
          '2024-01': 15,
          '2024-02': 15
        },
        issueResolutionRate: 80.0,
        averageResolutionTime: 2.5,
        topIssueCategories: [
          { category: '行動問題', count: 10 },
          { category: 'コミュニケーション', count: 8 }
        ],
        unresolvedIssues: 6
      };

      analyticsService.getIssueAnalysis.mockResolvedValue(mockAnalysis);

      const response = await request(app)
        .get('/api/analytics/issues/analysis')
        .query({
          startDate: '2024-01-01T00:00:00.000Z',
          endDate: '2024-02-29T23:59:59.999Z'
        })
        .set('Authorization', `Bearer ${mockToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockAnalysis);
      expect(response.body.message).toBe('問題分析情報を取得しました');
    });
  });

  describe('GET /api/analytics/supporters/activity', () => {
    it('支援者別活動レポートを取得できる', async () => {
      const { analyticsService } = require('../services/analytics.service');
      
      const mockReports = [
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
      ];

      analyticsService.getSupporterActivityReport.mockResolvedValue(mockReports);

      const response = await request(app)
        .get('/api/analytics/supporters/activity')
        .query({
          startDate: '2024-01-01T00:00:00.000Z',
          endDate: '2024-02-29T23:59:59.999Z'
        })
        .set('Authorization', `Bearer ${mockToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockReports);
      expect(response.body.message).toBe('支援者別活動レポートを取得しました');
    });
  });

  describe('GET /api/analytics/clients/activity', () => {
    it('対象者別活動レポートを取得できる', async () => {
      const { analyticsService } = require('../services/analytics.service');
      
      const mockReports = [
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
          lastRecordDate: new Date('2024-02-28'),
          supportTrend: 'improving' as const
        }
      ];

      analyticsService.getClientActivityReport.mockResolvedValue(mockReports);

      const response = await request(app)
        .get('/api/analytics/clients/activity')
        .query({
          startDate: '2024-01-01T00:00:00.000Z',
          endDate: '2024-02-29T23:59:59.999Z'
        })
        .set('Authorization', `Bearer ${mockToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockReports);
      expect(response.body.message).toBe('対象者別活動レポートを取得しました');
    });
  });

  describe('GET /api/analytics/dashboard/metrics', () => {
    it('ダッシュボードメトリクスを取得できる', async () => {
      const { analyticsService } = require('../services/analytics.service');
      
      const mockMetrics = {
        totalClients: 50,
        totalRecords: 1000,
        totalSupporters: 10,
        activeClientsThisMonth: 30,
        newRecordsThisWeek: 25,
        pendingIssues: 5,
        expiringHandbooks: [
          {
            clientId: 'client-1',
            clientName: '田中 太郎',
            handbookType: '療育手帳',
            expiryDate: new Date('2024-03-15')
          }
        ],
        expiringSupportLevels: [
          {
            clientId: 'client-2',
            clientName: '佐藤 花子',
            supportLevel: 3,
            expiryDate: new Date('2024-03-20')
          }
        ]
      };

      analyticsService.getDashboardMetrics.mockResolvedValue(mockMetrics);

      const response = await request(app)
        .get('/api/analytics/dashboard/metrics')
        .set('Authorization', `Bearer ${mockToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockMetrics);
      expect(response.body.message).toBe('ダッシュボードメトリクスを取得しました');
    });
  });

  describe('GET /api/analytics/summary', () => {
    it('統計サマリーを取得できる', async () => {
      const { analyticsService } = require('../services/analytics.service');
      
      const mockStatistics = {
        totalRecords: 100,
        recordsByType: { POSITIVE: 40, ISSUE: 30, RESPONSE: 20, GENERAL: 10 },
        recordsByMonth: { '2024-01': 50, '2024-02': 50 },
        recordsByWeek: { '2024-01-01': 25, '2024-01-08': 25 },
        importantRecordsCount: 15,
        averageRecordsPerDay: 3.2,
        mostUsedTags: [{ tag: '支援', count: 20 }]
      };

      const mockAnalysis = {
        totalIssues: 30,
        issuesByMonth: { '2024-01': 15, '2024-02': 15 },
        issueResolutionRate: 80.0,
        averageResolutionTime: 2.5,
        topIssueCategories: [{ category: '行動問題', count: 10 }],
        unresolvedIssues: 6
      };

      analyticsService.getRecordStatistics.mockResolvedValue(mockStatistics);
      analyticsService.getIssueAnalysis.mockResolvedValue(mockAnalysis);
      analyticsService.getSupporterActivityReport.mockResolvedValue([]);
      analyticsService.getClientActivityReport.mockResolvedValue([]);

      const response = await request(app)
        .get('/api/analytics/summary')
        .query({
          startDate: '2024-01-01T00:00:00.000Z',
          endDate: '2024-02-29T23:59:59.999Z'
        })
        .set('Authorization', `Bearer ${mockToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.recordStatistics).toEqual(mockStatistics);
      expect(response.body.data.issueAnalysis).toEqual(mockAnalysis);
      expect(response.body.message).toBe('統計サマリーを取得しました');
    });
  });
});