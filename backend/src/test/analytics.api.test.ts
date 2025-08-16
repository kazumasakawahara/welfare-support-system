import './setup';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import analyticsRoutes from '../routes/analytics';

// Mock the services
jest.mock('../services/analytics.service');
jest.mock('../services/auditService');
jest.mock('../middleware/rbac', () => ({
  requirePermission: jest.fn(() => (req: any, res: any, next: any) => next()),
  Resource: {
    ANALYTICS: 'analytics'
  },
  Action: {
    READ: 'read'
  }
}));

import { analyticsService } from '../services/analytics.service';

const mockAnalyticsService = analyticsService as jest.Mocked<typeof analyticsService>;

// Create test app
const app = express();
app.use(express.json());

// Mock authentication middleware
app.use((req: any, res, next) => {
  req.user = {
    id: 'test-user-id',
    username: 'testuser',
    role: 'supporter',
    permissions: ['analytics:read']
  };
  next();
});

app.use('/api/analytics', analyticsRoutes);

describe('Analytics API Routes', () => {
  beforeAll(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  describe('GET /api/analytics/dashboard', () => {
    it('ダッシュボード統計を取得できること', async () => {
      const mockDashboardData = {
        totalClients: 150,
        activeSupports: 89,
        recentRecords: 45,
        expiringDocuments: 12,
        recordsByType: {
          positive: 25,
          issue: 15,
          response: 20,
          general: 30
        },
        supportLevelDistribution: {
          '区分1': 10,
          '区分2': 20,
          '区分3': 35,
          '区分4': 40,
          '区分5': 25,
          '区分6': 20
        },
        monthlyTrends: [
          { month: '2024-01', records: 120, clients: 145 },
          { month: '2024-02', records: 135, clients: 148 },
          { month: '2024-03', records: 142, clients: 150 }
        ]
      };

      mockAnalyticsService.getDashboardStats.mockResolvedValue(mockDashboardData);

      const response = await request(app)
        .get('/api/analytics/dashboard')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.totalClients).toBe(150);
      expect(response.body.data.recordsByType.positive).toBe(25);
    });
  });

  describe('GET /api/analytics/records', () => {
    it('記録分析データを取得できること', async () => {
      const mockRecordAnalytics = {
        totalRecords: 500,
        recordsByPeriod: [
          { date: '2024-01-01', count: 15 },
          { date: '2024-01-02', count: 18 },
          { date: '2024-01-03', count: 12 }
        ],
        recordsByType: {
          positive: 180,
          issue: 120,
          response: 150,
          general: 50
        },
        topTags: [
          { tag: '生活支援', count: 45 },
          { tag: '就労支援', count: 38 },
          { tag: '医療連携', count: 32 }
        ],
        issueResolutionRate: 0.85,
        averageResponseTime: 2.5
      };

      mockAnalyticsService.getRecordAnalytics.mockResolvedValue(mockRecordAnalytics);

      const response = await request(app)
        .get('/api/analytics/records?startDate=2024-01-01&endDate=2024-01-31')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.totalRecords).toBe(500);
      expect(response.body.data.issueResolutionRate).toBe(0.85);
    });
  });

  describe('GET /api/analytics/clients/:clientId', () => {
    it('対象者別分析データを取得できること', async () => {
      const mockClientAnalytics = {
        clientId: 'client-1',
        totalRecords: 45,
        recordsByMonth: [
          { month: '2024-01', count: 12 },
          { month: '2024-02', count: 15 },
          { month: '2024-03', count: 18 }
        ],
        recordsByType: {
          positive: 20,
          issue: 10,
          response: 12,
          general: 3
        },
        frequentTags: [
          { tag: '生活支援', count: 15 },
          { tag: '健康管理', count: 8 }
        ],
        supportEffectiveness: 0.78,
        riskFactors: [
          { factor: '体調不良', frequency: 5, severity: 'medium' },
          { factor: '環境変化', frequency: 3, severity: 'low' }
        ]
      };

      mockAnalyticsService.getClientAnalytics.mockResolvedValue(mockClientAnalytics);

      const response = await request(app)
        .get('/api/analytics/clients/client-1?period=3months')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.clientId).toBe('client-1');
      expect(response.body.data.supportEffectiveness).toBe(0.78);
    });

    it('存在しない対象者で404エラーが返されること', async () => {
      mockAnalyticsService.getClientAnalytics.mockResolvedValue(null);

      const response = await request(app)
        .get('/api/analytics/clients/non-existent-id')
        .expect(404);

      expect(response.body.error).toBe('Not Found');
    });
  });

  describe('GET /api/analytics/trends', () => {
    it('トレンド分析データを取得できること', async () => {
      const mockTrendData = {
        clientGrowth: [
          { period: '2024-Q1', count: 140 },
          { period: '2024-Q2', count: 145 },
          { period: '2024-Q3', count: 150 }
        ],
        recordVolume: [
          { period: '2024-01', count: 380 },
          { period: '2024-02', count: 420 },
          { period: '2024-03', count: 450 }
        ],
        issueTypes: [
          { type: '健康問題', trend: 'increasing', change: 0.15 },
          { type: '生活環境', trend: 'stable', change: 0.02 },
          { type: '人間関係', trend: 'decreasing', change: -0.08 }
        ],
        supportEffectiveness: {
          overall: 0.82,
          byType: {
            '生活支援': 0.85,
            '就労支援': 0.78,
            '医療連携': 0.88
          }
        }
      };

      mockAnalyticsService.getTrendAnalysis.mockResolvedValue(mockTrendData);

      const response = await request(app)
        .get('/api/analytics/trends?period=6months')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.supportEffectiveness.overall).toBe(0.82);
    });
  });

  describe('GET /api/analytics/export', () => {
    it('分析データをエクスポートできること', async () => {
      const mockExportData = Buffer.from('CSV data content');

      mockAnalyticsService.exportAnalyticsData.mockResolvedValue(mockExportData);

      const response = await request(app)
        .get('/api/analytics/export?format=csv&type=dashboard&startDate=2024-01-01&endDate=2024-03-31')
        .expect(200);

      expect(response.headers['content-type']).toContain('text/csv');
      expect(response.headers['content-disposition']).toContain('attachment');
    });

    it('無効なフォーマットで400エラーが返されること', async () => {
      const response = await request(app)
        .get('/api/analytics/export?format=invalid')
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
    });
  });
});