import { fileUploadService } from '../services/fileUpload.service';
import { databaseService } from '../services/database.service';

// Mock the database service
jest.mock('../services/database.service');

describe('FileUploadService', () => {
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      attachment: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        delete: jest.fn(),
        aggregate: jest.fn(),
      },
    };

    // Mock the service constructor to use our mock prisma
    (fileUploadService as any).prisma = mockPrisma;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('validateFile', () => {
    it('should validate allowed file types', () => {
      const validFile = {
        fieldname: 'file',
        originalname: 'test.jpg',
        encoding: '7bit',
        mimetype: 'image/jpeg',
        size: 1024,
        destination: '/uploads',
        filename: 'test.jpg',
        path: '/uploads/test.jpg',
        buffer: Buffer.from('test')
      } as Express.Multer.File;

      const result = fileUploadService.validateFile(validFile);

      expect(result.isValid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should reject invalid file types', () => {
      const invalidFile = {
        fieldname: 'file',
        originalname: 'test.exe',
        encoding: '7bit',
        mimetype: 'application/x-executable',
        size: 1024,
        destination: '/uploads',
        filename: 'test.exe',
        path: '/uploads/test.exe',
        buffer: Buffer.from('test')
      } as Express.Multer.File;

      const result = fileUploadService.validateFile(invalidFile);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('許可されていないファイル形式です');
    });

    it('should reject files with invalid extensions', () => {
      const invalidFile = {
        fieldname: 'file',
        originalname: 'test.exe',
        encoding: '7bit',
        mimetype: 'image/jpeg', // MIMEタイプは正しいが拡張子が間違い
        size: 1024,
        destination: '/uploads',
        filename: 'test.exe',
        path: '/uploads/test.exe',
        buffer: Buffer.from('test')
      } as Express.Multer.File;

      const result = fileUploadService.validateFile(invalidFile);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('許可されていない拡張子です');
    });

    it('should reject files with invalid names', () => {
      const invalidFile = {
        fieldname: 'file',
        originalname: '', // 空のファイル名
        encoding: '7bit',
        mimetype: 'image/jpeg',
        size: 1024,
        destination: '/uploads',
        filename: 'test.jpg',
        path: '/uploads/test.jpg',
        buffer: Buffer.from('test')
      } as Express.Multer.File;

      const result = fileUploadService.validateFile(invalidFile);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('ファイル名が無効です');
    });
  });

  describe('createAttachment', () => {
    it('should create attachment successfully', async () => {
      const mockAttachment = {
        id: 'attachment-1',
        supportRecordId: 'record-1',
        fileName: 'test-123.jpg',
        originalName: 'test.jpg',
        mimeType: 'image/jpeg',
        fileSize: 1024,
        filePath: '/uploads/test-123.jpg',
        createdAt: new Date(),
      };

      mockPrisma.attachment.create.mockResolvedValue(mockAttachment);

      const file = {
        fieldname: 'file',
        originalname: 'test.jpg',
        encoding: '7bit',
        mimetype: 'image/jpeg',
        size: 1024,
        destination: '/uploads',
        filename: 'test-123.jpg',
        path: '/uploads/test-123.jpg',
      };

      const result = await fileUploadService.createAttachment('record-1', file);

      expect(result).toEqual(mockAttachment);
      expect(mockPrisma.attachment.create).toHaveBeenCalledWith({
        data: {
          supportRecordId: 'record-1',
          fileName: 'test-123.jpg',
          originalName: 'test.jpg',
          mimeType: 'image/jpeg',
          fileSize: 1024,
          filePath: '/uploads/test-123.jpg',
        },
      });
    });
  });

  describe('getAttachment', () => {
    it('should return attachment when found', async () => {
      const mockAttachment = {
        id: 'attachment-1',
        supportRecordId: 'record-1',
        fileName: 'test-123.jpg',
        originalName: 'test.jpg',
        mimeType: 'image/jpeg',
        fileSize: 1024,
        filePath: '/uploads/test-123.jpg',
        createdAt: new Date(),
      };

      mockPrisma.attachment.findUnique.mockResolvedValue(mockAttachment);

      const result = await fileUploadService.getAttachment('attachment-1');

      expect(result).toEqual(mockAttachment);
      expect(mockPrisma.attachment.findUnique).toHaveBeenCalledWith({
        where: { id: 'attachment-1' },
      });
    });

    it('should return null when attachment not found', async () => {
      mockPrisma.attachment.findUnique.mockResolvedValue(null);

      const result = await fileUploadService.getAttachment('non-existent');

      expect(result).toBeNull();
    });
  });

  describe('formatFileSize', () => {
    it('should format file sizes correctly', () => {
      expect(fileUploadService.formatFileSize(0)).toBe('0 Bytes');
      expect(fileUploadService.formatFileSize(1024)).toBe('1 KB');
      expect(fileUploadService.formatFileSize(1048576)).toBe('1 MB');
      expect(fileUploadService.formatFileSize(1073741824)).toBe('1 GB');
      expect(fileUploadService.formatFileSize(1536)).toBe('1.5 KB');
    });
  });

  describe('getStorageUsage', () => {
    it('should return storage usage statistics', async () => {
      const mockAggregateResult = {
        _count: { id: 10 },
        _sum: { fileSize: 10485760 }, // 10MB
      };

      mockPrisma.attachment.aggregate.mockResolvedValue(mockAggregateResult);

      const result = await fileUploadService.getStorageUsage();

      expect(result).toEqual({
        totalFiles: 10,
        totalSize: 10485760,
        formattedSize: '10 MB',
      });
    });

    it('should handle null aggregate results', async () => {
      const mockAggregateResult = {
        _count: { id: null },
        _sum: { fileSize: null },
      };

      mockPrisma.attachment.aggregate.mockResolvedValue(mockAggregateResult);

      const result = await fileUploadService.getStorageUsage();

      expect(result).toEqual({
        totalFiles: 0,
        totalSize: 0,
        formattedSize: '0 Bytes',
      });
    });
  });
});