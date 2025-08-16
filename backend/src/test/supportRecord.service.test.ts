import { supportRecordService } from '../services/supportRecord.service';
import { databaseService } from '../services/database.service';
import { RecordType } from '@prisma/client';

// Mock the database service
jest.mock('../services/database.service');

describe('SupportRecordService', () => {
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      client: {
        findUnique: jest.fn(),
      },
      supportRecord: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
        groupBy: jest.fn(),
      },
    };

    // Mock the service constructor to use our mock prisma
    (supportRecordService as any).prisma = mockPrisma;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createSupportRecord', () => {
    it('should create a support record successfully', async () => {
      const mockClient = {
        id: 'client-1',
        firstName: '太郎',
        lastName: '田中',
        clientCode: 'C001',
      };

      const mockRecord = {
        id: 'record-1',
        clientId: 'client-1',
        userId: 'user-1',
        recordDate: new Date('2024-01-15'),
        recordType: RecordType.POSITIVE,
        title: 'テスト記録',
        content: 'テスト内容',
        tags: ['テスト'],
        isImportant: false,
        attachments: [],
        user: {
          id: 'user-1',
          firstName: '花子',
          lastName: '佐藤',
        },
        client: mockClient,
      };

      mockPrisma.client.findUnique.mockResolvedValue(mockClient);
      mockPrisma.supportRecord.create.mockResolvedValue(mockRecord);

      const recordData = {
        clientId: 'client-1',
        recordDate: new Date('2024-01-15'),
        recordType: RecordType.POSITIVE,
        title: 'テスト記録',
        content: 'テスト内容',
        tags: ['テスト'],
        isImportant: false,
      };

      const result = await supportRecordService.createSupportRecord(recordData, 'user-1');

      expect(result).toEqual(mockRecord);
      expect(mockPrisma.client.findUnique).toHaveBeenCalledWith({
        where: { id: 'client-1' },
        select: { id: true, firstName: true, lastName: true, clientCode: true },
      });
      expect(mockPrisma.supportRecord.create).toHaveBeenCalledWith({
        data: {
          clientId: 'client-1',
          userId: 'user-1',
          recordDate: new Date('2024-01-15'),
          recordType: RecordType.POSITIVE,
          title: 'テスト記録',
          content: 'テスト内容',
          tags: ['テスト'],
          isImportant: false,
        },
        include: {
          attachments: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          client: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              clientCode: true,
            },
          },
        },
      });
    });

    it('should throw error when client not found', async () => {
      mockPrisma.client.findUnique.mockResolvedValue(null);

      const recordData = {
        clientId: 'non-existent-client',
        recordDate: new Date('2024-01-15'),
        recordType: RecordType.POSITIVE,
        title: 'テスト記録',
        content: 'テスト内容',
      };

      await expect(
        supportRecordService.createSupportRecord(recordData, 'user-1')
      ).rejects.toThrow('対象者が見つかりません');
    });
  });

  describe('getSupportRecord', () => {
    it('should return support record when found', async () => {
      const mockRecord = {
        id: 'record-1',
        clientId: 'client-1',
        userId: 'user-1',
        recordDate: new Date('2024-01-15'),
        recordType: RecordType.POSITIVE,
        title: 'テスト記録',
        content: 'テスト内容',
        tags: ['テスト'],
        isImportant: false,
        attachments: [],
        user: {
          id: 'user-1',
          firstName: '花子',
          lastName: '佐藤',
        },
        client: {
          id: 'client-1',
          firstName: '太郎',
          lastName: '田中',
          clientCode: 'C001',
        },
      };

      mockPrisma.supportRecord.findUnique.mockResolvedValue(mockRecord);

      const result = await supportRecordService.getSupportRecord('record-1');

      expect(result).toEqual(mockRecord);
      expect(mockPrisma.supportRecord.findUnique).toHaveBeenCalledWith({
        where: { id: 'record-1' },
        include: {
          attachments: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          client: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              clientCode: true,
            },
          },
        },
      });
    });

    it('should return null when record not found', async () => {
      mockPrisma.supportRecord.findUnique.mockResolvedValue(null);

      const result = await supportRecordService.getSupportRecord('non-existent-record');

      expect(result).toBeNull();
    });
  });

  describe('searchSupportRecords', () => {
    it('should search records with criteria', async () => {
      const mockRecords = [
        {
          id: 'record-1',
          clientId: 'client-1',
          recordType: RecordType.POSITIVE,
          title: 'テスト記録1',
          content: 'テスト内容1',
          tags: ['テスト'],
          attachments: [],
          user: { id: 'user-1', firstName: '花子', lastName: '佐藤' },
          client: { id: 'client-1', firstName: '太郎', lastName: '田中', clientCode: 'C001' },
        },
      ];

      mockPrisma.supportRecord.count.mockResolvedValue(1);
      mockPrisma.supportRecord.findMany.mockResolvedValue(mockRecords);

      const criteria = {
        clientId: 'client-1',
        recordType: RecordType.POSITIVE,
        page: 1,
        limit: 20,
      };

      const result = await supportRecordService.searchSupportRecords(criteria);

      expect(result).toEqual({
        records: mockRecords,
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });
    });
  });

  describe('getAllTags', () => {
    it('should return unique tags', async () => {
      const mockRecords = [
        { tags: ['タグ1', 'タグ2'] },
        { tags: ['タグ2', 'タグ3'] },
        { tags: ['タグ1'] },
      ];

      mockPrisma.supportRecord.findMany.mockResolvedValue(mockRecords);

      const result = await supportRecordService.getAllTags();

      expect(result).toEqual(['タグ1', 'タグ2', 'タグ3']);
    });
  });
});