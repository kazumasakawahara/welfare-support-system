import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import { Gender, HandbookType } from '@prisma/client';

// Mock the database and services for API testing
jest.mock('../services/client.service');
jest.mock('../services/auditService');

// Mock RBAC middleware to return a function that calls next()
jest.mock('../middleware/rbac', () => ({
  requirePermission: jest.fn(() => (req: any, res: any, next: any) => next()),
  Resource: {
    CLIENT: 'client'
  },
  Action: {
    READ: 'read',
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete'
  }
}));

// Mock audit service
jest.mock('../services/auditService', () => ({
  auditLogger: {
    log: jest.fn().mockResolvedValue(undefined)
  }
}));

import { clientService } from '../services/client.service';
import clientRoutes from '../routes/clients';

const mockClientService = clientService as jest.Mocked<typeof clientService>;

// Create test app
const app = express();
app.use(express.json());

// Mock authentication middleware
app.use((req: any, res, next) => {
  req.user = {
    id: 'test-user-id',
    username: 'testuser',
    role: 'supporter',
    permissions: ['client:read', 'client:create', 'client:update', 'client:delete']
  };
  next();
});

app.use('/api/clients', clientRoutes);

describe('Client API Routes', () => {
  beforeAll(() => {
    // Reset all mocks
    jest.clearAllMocks();
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  describe('GET /api/clients', () => {
    it('対象者一覧を取得できること', async () => {
      const mockResult = {
        clients: [
          {
            id: 'client-1',
            clientCode: '20241201001',
            firstName: '太郎',
            lastName: '田中',
            birthDate: new Date('1990-01-01'),
            gender: Gender.MALE,
            age: 34,
            disabilityInfo: null,
            address: null,
            phone: null,
            emergencyContact: null,
            guardianName: null,
            guardianRelation: null,
            guardianPhone: null,
            firstNameKana: null,
            lastNameKana: null,
            createdAt: new Date(),
            updatedAt: new Date()
          }
        ],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1
      };

      mockClientService.searchClients.mockResolvedValue(mockResult);

      const response = await request(app)
        .get('/api/clients')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.clients).toHaveLength(1);
      expect(response.body.data.clients[0].firstName).toBe('太郎');
    });

    it('検索パラメータが正しく処理されること', async () => {
      const mockResult = {
        clients: [],
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0
      };

      mockClientService.searchClients.mockResolvedValue(mockResult);

      await request(app)
        .get('/api/clients?name=田中&page=1&limit=10')
        .expect(200);

      expect(mockClientService.searchClients).toHaveBeenCalledWith({
        name: '田中',
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc'
      });
    });
  });

  describe('GET /api/clients/:id', () => {
    it('対象者詳細を取得できること', async () => {
      const mockClient = {
        id: 'client-1',
        clientCode: '20241201001',
        firstName: '太郎',
        lastName: '田中',
        birthDate: new Date('1990-01-01'),
        gender: Gender.MALE,
        age: 34,
        disabilityInfo: {
          id: 'disability-1',
          clientId: 'client-1',
          handbookType: HandbookType.INTELLECTUAL,
          handbookGrade: 'A',
          handbookNumber: 'A123456',
          handbookIssueDate: new Date('2020-01-01'),
          handbookExpiryDate: new Date('2025-12-31'),
          supportLevel: 3,
          supportLevelIssueDate: new Date('2020-01-01'),
          supportLevelExpiryDate: new Date('2023-12-31'),
          issuingAuthority: '北九州市',
          medicalCondition: null,
          specialNeeds: null,
          createdAt: new Date(),
          updatedAt: new Date()
        },
        address: null,
        phone: null,
        emergencyContact: null,
        guardianName: null,
        guardianRelation: null,
        guardianPhone: null,
        firstNameKana: null,
        lastNameKana: null,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockClientService.getClient.mockResolvedValue(mockClient);

      const response = await request(app)
        .get('/api/clients/client-1')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.firstName).toBe('太郎');
      expect(response.body.data.disabilityInfo.handbookType).toBe(HandbookType.INTELLECTUAL);
    });

    it('存在しない対象者で404エラーが返されること', async () => {
      mockClientService.getClient.mockResolvedValue(null);

      const response = await request(app)
        .get('/api/clients/non-existent-id')
        .expect(404);

      expect(response.body.error).toBe('Not Found');
      expect(response.body.message).toBe('対象者が見つかりません');
    });

    it('無効なIDで400エラーが返されること', async () => {
      const response = await request(app)
        .get('/api/clients/invalid-id')
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
    });
  });

  describe('POST /api/clients', () => {
    it('対象者を作成できること', async () => {
      const newClient = {
        firstName: '花子',
        lastName: '佐藤',
        birthDate: '1985-05-15',
        gender: Gender.FEMALE,
        disabilityInfo: {
          handbookType: HandbookType.MENTAL,
          handbookGrade: '2級',
          handbookIssueDate: '2020-01-01',
          supportLevel: 4,
          supportLevelIssueDate: '2020-01-01',
          supportLevelExpiryDate: '2023-12-31'
        }
      };

      const mockCreatedClient = {
        id: 'client-2',
        clientCode: '20241201002',
        ...newClient,
        birthDate: new Date(newClient.birthDate),
        age: 39,
        disabilityInfo: {
          id: 'disability-2',
          clientId: 'client-2',
          ...newClient.disabilityInfo,
          handbookIssueDate: new Date(newClient.disabilityInfo.handbookIssueDate),
          supportLevelIssueDate: new Date(newClient.disabilityInfo.supportLevelIssueDate),
          supportLevelExpiryDate: new Date(newClient.disabilityInfo.supportLevelExpiryDate),
          handbookNumber: null,
          handbookExpiryDate: null,
          issuingAuthority: null,
          medicalCondition: null,
          specialNeeds: null,
          createdAt: new Date(),
          updatedAt: new Date()
        },
        address: null,
        phone: null,
        emergencyContact: null,
        guardianName: null,
        guardianRelation: null,
        guardianPhone: null,
        firstNameKana: null,
        lastNameKana: null,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockClientService.createClient.mockResolvedValue(mockCreatedClient);

      const response = await request(app)
        .post('/api/clients')
        .send(newClient)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.firstName).toBe('花子');
      expect(response.body.data.clientCode).toBe('20241201002');
    });

    it('バリデーションエラーで400エラーが返されること', async () => {
      const invalidClient = {
        firstName: '', // 空文字は無効
        lastName: '佐藤',
        birthDate: 'invalid-date', // 無効な日付
        gender: 'INVALID_GENDER' // 無効な性別
      };

      const response = await request(app)
        .post('/api/clients')
        .send(invalidClient)
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
    });
  });

  describe('PUT /api/clients/:id', () => {
    it('対象者を更新できること', async () => {
      const updateData = {
        firstName: '次郎',
        phone: '093-999-8888'
      };

      const mockUpdatedClient = {
        id: 'client-1',
        clientCode: '20241201001',
        firstName: '次郎',
        lastName: '田中',
        birthDate: new Date('1990-01-01'),
        gender: Gender.MALE,
        phone: '093-999-8888',
        age: 34,
        disabilityInfo: null,
        address: null,
        emergencyContact: null,
        guardianName: null,
        guardianRelation: null,
        guardianPhone: null,
        firstNameKana: null,
        lastNameKana: null,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockClientService.updateClient.mockResolvedValue(mockUpdatedClient);

      const response = await request(app)
        .put('/api/clients/client-1')
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.firstName).toBe('次郎');
      expect(response.body.data.phone).toBe('093-999-8888');
    });
  });

  describe('DELETE /api/clients/:id', () => {
    it('対象者を削除できること', async () => {
      const mockClient = {
        id: 'client-1',
        clientCode: '20241201001',
        firstName: '太郎',
        lastName: '田中',
        birthDate: new Date('1990-01-01'),
        gender: Gender.MALE,
        age: 34,
        disabilityInfo: null,
        address: null,
        phone: null,
        emergencyContact: null,
        guardianName: null,
        guardianRelation: null,
        guardianPhone: null,
        firstNameKana: null,
        lastNameKana: null,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockClientService.getClient.mockResolvedValue(mockClient);
      mockClientService.deleteClient.mockResolvedValue(undefined);

      const response = await request(app)
        .delete('/api/clients/client-1')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('対象者を削除しました');
    });
  });

  describe('GET /api/clients/alerts/expiry', () => {
    it('有効期限アラートを取得できること', async () => {
      const mockAlerts = [
        {
          clientId: 'client-1',
          clientName: '田中 太郎',
          alertType: 'handbook' as const,
          expiryDate: new Date('2024-12-31'),
          daysUntilExpiry: 30,
          severity: 'critical' as const
        }
      ];

      mockClientService.getExpiryAlerts.mockResolvedValue(mockAlerts);

      const response = await request(app)
        .get('/api/clients/alerts/expiry?days=90')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.alerts).toHaveLength(1);
      expect(response.body.data.summary.critical).toBe(1);
    });
  });

  describe('GET /api/clients/statistics', () => {
    it('統計情報を取得できること', async () => {
      const mockStats = {
        total: 10,
        byHandbookType: {
          [HandbookType.INTELLECTUAL]: 6,
          [HandbookType.MENTAL]: 3,
          [HandbookType.PHYSICAL]: 1
        },
        bySupportLevel: {
          '区分1': 1,
          '区分2': 2,
          '区分3': 3,
          '区分4': 2,
          '区分5': 1,
          '区分6': 1
        },
        byAgeGroup: {
          '0-17': 2,
          '18-39': 4,
          '40-64': 3,
          '65+': 1
        },
        recentlyAdded: 3
      };

      mockClientService.getClientStatistics.mockResolvedValue(mockStats);

      const response = await request(app)
        .get('/api/clients/statistics')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.total).toBe(10);
      expect(response.body.data.byHandbookType[HandbookType.INTELLECTUAL]).toBe(6);
    });
  });
});