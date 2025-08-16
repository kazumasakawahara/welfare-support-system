import { PrismaClient, Attachment } from '@prisma/client';
import { databaseService } from './database.service';
import { logger } from '../utils/logger';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';

export interface UploadedFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  destination: string;
  filename: string;
  path: string;
}

export interface FileValidationResult {
  isValid: boolean;
  error?: string;
}

class FileUploadService {
  private prisma: PrismaClient;
  private uploadDir: string;
  private maxFileSize: number;
  private allowedMimeTypes: string[];

  constructor() {
    this.prisma = databaseService.getClient();
    this.uploadDir = process.env.UPLOAD_DIR || './uploads';
    this.maxFileSize = parseInt(process.env.MAX_FILE_SIZE || '10485760'); // 10MB default
    this.allowedMimeTypes = [
      // 画像ファイル
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp',
      // 文書ファイル
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'text/csv',
    ];
  }

  /**
   * Multer設定を取得
   */
  getMulterConfig(): multer.Options {
    return {
      storage: multer.diskStorage({
        destination: async (req, file, cb) => {
          try {
            // アップロードディレクトリを作成
            await this.ensureUploadDirectory();
            cb(null, this.uploadDir);
          } catch (error) {
            cb(error as Error, '');
          }
        },
        filename: (req, file, cb) => {
          // ユニークなファイル名を生成
          const uniqueSuffix = `${Date.now()}-${uuidv4()}`;
          const ext = path.extname(file.originalname);
          const filename = `${uniqueSuffix}${ext}`;
          cb(null, filename);
        }
      }),
      limits: {
        fileSize: this.maxFileSize,
        files: 10, // 最大10ファイル
      },
      fileFilter: (req, file, cb) => {
        const validation = this.validateFile(file);
        if (validation.isValid) {
          cb(null, true);
        } else {
          cb(new Error(validation.error || 'ファイルが無効です'));
        }
      }
    };
  }

  /**
   * ファイルバリデーション
   */
  validateFile(file: Express.Multer.File): FileValidationResult {
    // MIMEタイプチェック
    if (!this.allowedMimeTypes.includes(file.mimetype)) {
      return {
        isValid: false,
        error: `許可されていないファイル形式です: ${file.mimetype}`
      };
    }

    // ファイル名チェック
    if (!file.originalname || file.originalname.length > 255) {
      return {
        isValid: false,
        error: 'ファイル名が無効です'
      };
    }

    // 拡張子チェック
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExtensions = [
      '.jpg', '.jpeg', '.png', '.gif', '.webp',
      '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.csv'
    ];

    if (!allowedExtensions.includes(ext)) {
      return {
        isValid: false,
        error: `許可されていない拡張子です: ${ext}`
      };
    }

    return { isValid: true };
  }

  /**
   * 添付ファイルを作成
   */
  async createAttachment(
    supportRecordId: string,
    file: UploadedFile
  ): Promise<Attachment> {
    try {
      logger.info('添付ファイル作成開始', {
        supportRecordId,
        originalName: file.originalname,
        size: file.size
      });

      const attachment = await this.prisma.attachment.create({
        data: {
          supportRecordId,
          fileName: file.filename,
          originalName: file.originalname,
          mimeType: file.mimetype,
          fileSize: file.size,
          filePath: file.path
        }
      });

      logger.info('添付ファイル作成完了', {
        attachmentId: attachment.id,
        supportRecordId
      });

      return attachment;
    } catch (error) {
      logger.error('添付ファイル作成エラー', { error, supportRecordId, file });
      throw error;
    }
  }

  /**
   * 添付ファイルを取得
   */
  async getAttachment(id: string): Promise<Attachment | null> {
    try {
      const attachment = await this.prisma.attachment.findUnique({
        where: { id }
      });

      return attachment;
    } catch (error) {
      logger.error('添付ファイル取得エラー', { error, attachmentId: id });
      throw error;
    }
  }

  /**
   * 添付ファイルを削除
   */
  async deleteAttachment(id: string): Promise<void> {
    try {
      logger.info('添付ファイル削除開始', { attachmentId: id });

      // 添付ファイル情報を取得
      const attachment = await this.prisma.attachment.findUnique({
        where: { id }
      });

      if (!attachment) {
        throw new Error('添付ファイルが見つかりません');
      }

      // データベースから削除
      await this.prisma.attachment.delete({
        where: { id }
      });

      // 物理ファイルを削除
      try {
        await fs.unlink(attachment.filePath);
        logger.info('物理ファイル削除完了', { filePath: attachment.filePath });
      } catch (fileError) {
        logger.warn('物理ファイル削除失敗', { 
          filePath: attachment.filePath, 
          error: fileError 
        });
        // 物理ファイルの削除に失敗してもデータベースからは削除済みなので続行
      }

      logger.info('添付ファイル削除完了', { attachmentId: id });
    } catch (error) {
      logger.error('添付ファイル削除エラー', { error, attachmentId: id });
      throw error;
    }
  }

  /**
   * 支援記録の添付ファイル一覧を取得
   */
  async getAttachmentsByRecordId(supportRecordId: string): Promise<Attachment[]> {
    try {
      const attachments = await this.prisma.attachment.findMany({
        where: { supportRecordId },
        orderBy: { createdAt: 'desc' }
      });

      return attachments;
    } catch (error) {
      logger.error('添付ファイル一覧取得エラー', { error, supportRecordId });
      throw error;
    }
  }

  /**
   * ファイルの存在確認
   */
  async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * ファイルサイズを人間が読みやすい形式に変換
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * アップロードディレクトリを確保
   */
  private async ensureUploadDirectory(): Promise<void> {
    try {
      await fs.access(this.uploadDir);
    } catch {
      await fs.mkdir(this.uploadDir, { recursive: true });
      logger.info('アップロードディレクトリ作成', { uploadDir: this.uploadDir });
    }
  }

  /**
   * 古いファイルのクリーンアップ（定期実行用）
   */
  async cleanupOldFiles(daysOld: number = 30): Promise<void> {
    try {
      logger.info('古いファイルクリーンアップ開始', { daysOld });

      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      // 古い添付ファイルを取得
      const oldAttachments = await this.prisma.attachment.findMany({
        where: {
          createdAt: {
            lt: cutoffDate
          }
        }
      });

      let deletedCount = 0;
      let errorCount = 0;

      for (const attachment of oldAttachments) {
        try {
          // 物理ファイルを削除
          if (await this.fileExists(attachment.filePath)) {
            await fs.unlink(attachment.filePath);
          }

          // データベースから削除
          await this.prisma.attachment.delete({
            where: { id: attachment.id }
          });

          deletedCount++;
        } catch (error) {
          logger.error('ファイル削除エラー', { 
            attachmentId: attachment.id, 
            filePath: attachment.filePath, 
            error 
          });
          errorCount++;
        }
      }

      logger.info('古いファイルクリーンアップ完了', { 
        totalFiles: oldAttachments.length,
        deletedCount,
        errorCount
      });
    } catch (error) {
      logger.error('古いファイルクリーンアップエラー', { error });
      throw error;
    }
  }

  /**
   * ストレージ使用量を取得
   */
  async getStorageUsage(): Promise<{
    totalFiles: number;
    totalSize: number;
    formattedSize: string;
  }> {
    try {
      const result = await this.prisma.attachment.aggregate({
        _count: { id: true },
        _sum: { fileSize: true }
      });

      const totalFiles = result._count.id || 0;
      const totalSize = result._sum.fileSize || 0;
      const formattedSize = this.formatFileSize(totalSize);

      return {
        totalFiles,
        totalSize,
        formattedSize
      };
    } catch (error) {
      logger.error('ストレージ使用量取得エラー', { error });
      throw error;
    }
  }
}

export const fileUploadService = new FileUploadService();
export default FileUploadService;