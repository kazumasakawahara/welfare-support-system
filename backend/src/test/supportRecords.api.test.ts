import './setup';
import request from 'supertest';
import express from 'express';
import { RecordType } from '@prisma/client';
import supportRecordsRoutes from '../routes/supportRecords';

// Mock the services
jest.mock('../services/supportRecord.service');
jest.mock('../services/auditService');
jest.mock('../middleware/rbac', () => ({
  requirePermission: jest.fn(() => (req: any, res: any, next: any) => next()),
  Resource: {
    RECORD: 'record'
  },
  Action: {
    READ: 'read',
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete'
  }
}));

import { supportRecordService } from '../services/supportRecord.service';

const mockSupportRecordService = supportRecordService as jest.Mocked<typeof supportRecordService>;

// Create test app
const app = express();
app.use(express.json());

// Mock authentication middleware
app.use((req: any, res, next) => {
  req.user = {
    id: 'test-user-id',
    username: 'testuser',
    role: 'supporter',
    permissions: ['record:read', 'record:create', 'record:update', 'record:delete']
  };
  next();
});

app.use('/api/support-records', supportRecordsRoutes);

describe('Support Records API Routes', () => {
  beforeAll(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  describe('GET /api/support-records', () => {
    it('支援記録一覧を取得できること', async () => {
      const mockRecords = {
        records: [
          {
            id: 'record-1',
            clientId: 'client-1',
            date: new Date('2024-01-15'),
            type: RecordType.POSITIVE,
            title: '作業に集中して取り組めた',
            content: '今日は朝から集中して作業に取り組むことができました。',
            tags: ['作業', '集中力', '良好'],
            createdBy: 'supporter-1',
            createdAt: new Date(),
            updatedAt: new Date(),
            attachments: [],
            client: {
              firstName: '太郎',
              lastName: '田中'
            },
            creator: {
              firstName: '花子',
              lastName: '佐藤'
            }
          }
        ],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1
      };

      mockSupportRecordService.getRecords.mockResolvedValue(mockRecords);

      const response = await request(app)
        .get('/api/support-records?clientId=client-1')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.records).toHaveLength(1);
      expect(response.body.data.records[0].title).toBe('作業に集中して取り組めた');
    });

    it('フィルタリングパラメータが正しく処理されること', async () => {
      const mockRecords = {
        records: [],
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0
      };

      mockSupportRecordService.getRecords.mockResolvedValue(mockRecords);

      await request(app)
        .get('/api/support-records?clientId=client-1&type=POSITIVE&startDate=2024-01-01&endDate=2024-01-31&tags=作業,集中力')
        .expect(200);

      expect(mockSupportRecordService.getRecords).toHaveBeenCalledWith({
        clientId: 'client-1',
        type: RecordType.POSITIVE,
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31'),
        tags: ['作業', '集中力'],
        page: 1,
        limit: 20,
        sortBy: 'date',
        sortOrder: 'desc'
      });
    });
  });

  describe('GET /api/support-records/:id', () => {
    it('支援記録詳細を取得できること', async () => {
      const mockRecord = {
        id: 'record-1',
        clientId: 'client-1',
        date: new Date('2024-01-15'),
        type: RecordType.ISSUE,
        title: '体調不良による欠席',
        content: '朝から体調が優れず、作業所を欠席しました。家族に連絡を取り、様子を確認。',
        tags: ['体調不良', '欠席', '家族連絡'],
        createdBy: 'supporter-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        attachments: [
          {
            id: 'attachment-1',
            filename: '体温記録.jpg',
            originalName: '体温記録.jpg',
            mimeType: 'image/jpeg',
            size: 1024000,
            path: '/uploads/attachments/体温記録.jpg'
          }
        ],
        client: {
          firstName: '太郎',
          lastName: '田中'
        },
        creator: {
          firstName: '花子',
          lastName: '佐藤'
        },
        history: [
          {
            id: 'history-1',
            action: 'CREATE',
            changedBy: 'supporter-1',
            changedAt: new Date(),
            changes: {}
          }
        ]
      };

      mockSupportRecordService.getRecord.mockResolvedValue(mockRecord);

      const response = await request(app)
        .get('/api/support-records/record-1')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe('体調不良による欠席');
      expect(response.body.data.attachments).toHaveLength(1);
      expect(response.body.data.history).toHaveLength(1);
    });

    it('存在しない記録で404エラーが返されること', async () => {
      mockSupportRecordService.getRecord.mockResolvedValue(null);

      const response = await request(app)
        .get('/api/support-records/non-existent-id')
        .expect(404);

      expect(response.body.error).toBe('Not Found');
    });
  });

  describe('POST /api/support-records', () => {
    it('支援記録を作成できること', async () => {
      const newRecord = {
        clientId: 'client-1',
        date: '2024-01-16',
        type: RecordType.RESPONSE,
        title: '体調不良への対応',
        content: '昨日の体調不良について、本日家族と面談を実施。今後の健康管理について相談。',
        tags: ['家族面談', '健康管理', '対応']
      };

      const mockCreatedRecord = {
        id: 'record-2',
        ...newRecord,
        date: new Date(newRecord.date),
        createdBy: 'test-user-id',
        createdAt: new Date(),
        updatedAt: new Date(),
        attachments: []
      };

      mockSupportRecordService.createRecord.mockResolvedValue(mockCreatedRecord);

      const response = await request(app)
        .post('/api/support-records')
        .send(newRecord)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe('体調不良への対応');
      expect(response.body.data.id).toBe('record-2');
    });

    it('バリデーションエラーで400エラーが返されること', async () => {
      const invalidRecord = {
        clientId: '',
        date: 'invalid-date',
        type: 'INVALID_TYPE',
        title: '',
        content: ''
      };

      const response = await request(app)
        .post('/api/support-records')
        .send(invalidRecord)
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
    });
  });

  describe('PUT /api/support-records/:id', () => {
    it('支援記録を更新できること', async () => {
      const updateData = {
        title: '体調不良への対応（更新）',
        content: '昨日の体調不良について、本日家族と面談を実施。今後の健康管理について相談。医師との連携も検討。',
        tags: ['家族面談', '健康管理', '対応', '医療連携']
      };

      const mockUpdatedRecord = {
        id: 'record-2',
        clientId: 'client-1',
        date: new Date('2024-01-16'),
        type: RecordType.RESPONSE,
        ...updateData,
        createdBy: 'test-user-id',
        createdAt: new Date(),
        updatedAt: new Date(),
        attachments: []
      };

      mockSupportRecordService.updateRecord.mockResolvedValue(mockUpdatedRecord);

      const response = await request(app)
        .put('/api/support-records/record-2')
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe('体調不良への対応（更新）');
      expect(response.body.data.tags).toContain('医療連携');
    });
  });

  describe('DELETE /api/support-records/:id', () => {
    it('支援記録を削除できること', async () => {
      const mockRecord = {
        id: 'record-2',
        clientId: 'client-1',
        createdBy: 'test-user-id'
      };

      mockSupportRecordService.getRecord.mockResolvedValue(mockRecord as any);
      mockSupportRecordService.deleteRecord.mockResolvedValue(undefined);

      const response = await request(app)
        .delete('/api/support-records/record-2')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('支援記録を削除しました');
    });

    it('他人の記録削除が拒否されること', async () => {
      const mockRecord = {
        id: 'record-1',
        clientId: 'client-1',
        createdBy: 'other-user-id'
      };

      mockSupportRecordService.getRecord.mockResolvedValue(mockRecord as any);

      const response = await request(app)
        .delete('/api/support-records/record-1')
        .expect(403);

      expect(response.body.error).toBe('Forbidden');
    });
  });

  describe('GET /api/support-records/search', () => {
    it('記録を検索できること', async () => {
      const mockSearchResults = {
        records: [
          {
            id: 'record-1',
            clientId: 'client-1',
            title: '作業に集中して取り組めた',
            content: '今日は朝から集中して作業に取り組むことができました。',
            type: RecordType.POSITIVE,
            date: new Date('2024-01-15'),
            tags: ['作業', '集中力'],
            relevanceScore: 0.95
          }
        ],
        total: 1,
        query: '作業 集中',
        searchTime: 45
      };

      mockSupportRecordService.searchRecords.mockResolvedValue(mockSearchResults);

      const response = await request(app)
        .get('/api/support-records/search?q=作業 集中&clientId=client-1')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.records).toHaveLength(1);
      expect(response.body.data.query).toBe('作業 集中');
    });
  });

  describe('GET /api/support-records/tags', () => {
    it('タグ一覧を取得できること', async () => {
      const mockTags = [
        { tag: '作業', count: 25, category: 'activity' },
        { tag: '体調不良', count: 15, category: 'health' },
        { tag: '家族連絡', count: 12, category: 'communication' },
        { tag: '集中力', count: 8, category: 'behavior' }
      ];

      mockSupportRecordService.getPopularTags.mockResolvedValue(mockTags);

      const response = await request(app)
        .get('/api/support-records/tags?clientId=client-1&limit=10')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(4);
      expect(response.body.data[0].tag).toBe('作業');
      expect(response.body.data[0].count).toBe(25);
    });
  });

  describe('GET /api/support-records/statistics', () => {
    it('記録統計を取得できること', async () => {
      const mockStats = {
        totalRecords: 150,
        recordsByType: {
          [RecordType.POSITIVE]: 60,
          [RecordType.ISSUE]: 35,
          [RecordType.RESPONSE]: 40,
          [RecordType.GENERAL]: 15
        },
        recordsByMonth: [
          { month: '2024-01', count: 45 },
          { month: '2024-02', count: 52 },
          { month: '2024-03', count: 53 }
        ],
        topTags: [
          { tag: '作業', count: 25 },
          { tag: '体調管理', count: 18 },
          { tag: '家族連携', count: 15 }
        ],
        averageRecordsPerDay: 2.3,
        issueResolutionRate: 0.87
      };

      mockSupportRecordService.getRecordStatistics.mockResolvedValue(mockStats);

      const response = await request(app)
        .get('/api/support-records/statistics?clientId=client-1&period=3months')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.totalRecords).toBe(150);
      expect(response.body.data.issueResolutionRate).toBe(0.87);
    });
  });
});