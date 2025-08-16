import { Router, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { requirePermission, Resource, Action } from '../middleware/rbac';
import { asyncHandler } from '../middleware/errorHandler';
import { fileUploadService } from '../services/fileUpload.service';
import { supportRecordService } from '../services/supportRecord.service';
import { auditLogger } from '../services/auditService';
import { logger } from '../utils/logger';
import { uuidSchema, validateRequest } from '../utils/validation';
import multer from 'multer';
import path from 'path';

const router = Router();

// Multer設定
const upload = multer(fileUploadService.getMulterConfig());

/**
 * ファイルアップロード
 * POST /api/attachments/upload/:recordId
 */
router.post('/upload/:recordId',
  requirePermission(Resource.RECORD, Action.UPDATE),
  upload.array('files', 10), // 最大10ファイル
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // 記録IDをバリデーション
    const { error: idError } = validateRequest(uuidSchema, req.params.recordId);
    
    if (idError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: idError
      });
    }

    // 支援記録の存在確認
    const record = await supportRecordService.getSupportRecord(req.params.recordId);
    
    if (!record) {
      return res.status(404).json({
        error: 'Not Found',
        message: '支援記録が見つかりません'
      });
    }

    // アップロードされたファイルを確認
    const files = req.files as Express.Multer.File[];
    
    if (!files || files.length === 0) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'ファイルが選択されていません'
      });
    }

    try {
      // 各ファイルを添付ファイルとして保存
      const attachments = [];
      
      for (const file of files) {
        const attachment = await fileUploadService.createAttachment(
          req.params.recordId,
          file
        );
        attachments.push(attachment);
      }

      await auditLogger.log({
        userId: req.user!.id,
        action: 'ATTACHMENT_UPLOAD',
        resource: Resource.RECORD,
        resourceId: req.params.recordId,
        details: {
          fileCount: attachments.length,
          totalSize: attachments.reduce((sum, att) => sum + att.fileSize, 0),
          fileNames: attachments.map(att => att.originalName)
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      logger.info('ファイルアップロード成功', {
        userId: req.user!.id,
        recordId: req.params.recordId,
        fileCount: attachments.length,
        attachmentIds: attachments.map(att => att.id)
      });

      res.status(201).json({
        success: true,
        data: attachments,
        message: `${attachments.length}個のファイルをアップロードしました`
      });
    } catch (error) {
      logger.error('ファイルアップロードエラー', {
        error,
        userId: req.user!.id,
        recordId: req.params.recordId,
        fileCount: files.length
      });

      // アップロードに失敗した場合、一時ファイルを削除
      for (const file of files) {
        try {
          const fs = require('fs/promises');
          await fs.unlink(file.path);
        } catch (cleanupError) {
          logger.warn('一時ファイル削除失敗', { filePath: file.path, error: cleanupError });
        }
      }

      throw error;
    }
  })
);

/**
 * 添付ファイル一覧取得
 * GET /api/attachments/record/:recordId
 */
router.get('/record/:recordId',
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // 記録IDをバリデーション
    const { error: idError } = validateRequest(uuidSchema, req.params.recordId);
    
    if (idError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: idError
      });
    }

    const attachments = await fileUploadService.getAttachmentsByRecordId(req.params.recordId);

    await auditLogger.log({
      userId: req.user!.id,
      action: 'ATTACHMENT_LIST_VIEW',
      resource: Resource.RECORD,
      resourceId: req.params.recordId,
      details: {
        attachmentCount: attachments.length
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      data: attachments,
      message: '添付ファイル一覧を取得しました'
    });
  })
);

/**
 * 添付ファイルダウンロード
 * GET /api/attachments/download/:id
 */
router.get('/download/:id',
  requirePermission(Resource.RECORD, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // 添付ファイルIDをバリデーション
    const { error: idError } = validateRequest(uuidSchema, req.params.id);
    
    if (idError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: idError
      });
    }

    const attachment = await fileUploadService.getAttachment(req.params.id);
    
    if (!attachment) {
      return res.status(404).json({
        error: 'Not Found',
        message: '添付ファイルが見つかりません'
      });
    }

    // ファイルの存在確認
    const fileExists = await fileUploadService.fileExists(attachment.filePath);
    
    if (!fileExists) {
      logger.error('物理ファイルが見つかりません', {
        attachmentId: attachment.id,
        filePath: attachment.filePath
      });
      
      return res.status(404).json({
        error: 'Not Found',
        message: 'ファイルが見つかりません'
      });
    }

    await auditLogger.log({
      userId: req.user!.id,
      action: 'ATTACHMENT_DOWNLOAD',
      resource: Resource.RECORD,
      resourceId: attachment.id,
      details: {
        fileName: attachment.originalName,
        fileSize: attachment.fileSize,
        supportRecordId: attachment.supportRecordId
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    // ファイルをダウンロード
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(attachment.originalName)}"`);
    res.setHeader('Content-Type', attachment.mimeType);
    res.setHeader('Content-Length', attachment.fileSize.toString());
    
    res.sendFile(path.resolve(attachment.filePath));
  })
);

/**
 * 添付ファイル削除
 * DELETE /api/attachments/:id
 */
router.delete('/:id',
  requirePermission(Resource.RECORD, Action.UPDATE),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // 添付ファイルIDをバリデーション
    const { error: idError } = validateRequest(uuidSchema, req.params.id);
    
    if (idError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: idError
      });
    }

    // 削除前に添付ファイル情報を取得（監査ログ用）
    const attachment = await fileUploadService.getAttachment(req.params.id);
    
    if (!attachment) {
      return res.status(404).json({
        error: 'Not Found',
        message: '添付ファイルが見つかりません'
      });
    }

    try {
      await fileUploadService.deleteAttachment(req.params.id);

      await auditLogger.log({
        userId: req.user!.id,
        action: 'ATTACHMENT_DELETE',
        resource: Resource.RECORD,
        resourceId: attachment.id,
        details: {
          fileName: attachment.originalName,
          fileSize: attachment.fileSize,
          supportRecordId: attachment.supportRecordId
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      logger.info('添付ファイル削除成功', {
        userId: req.user!.id,
        attachmentId: attachment.id,
        fileName: attachment.originalName
      });

      res.json({
        success: true,
        message: '添付ファイルを削除しました'
      });
    } catch (error) {
      if (error instanceof Error && error.message === '添付ファイルが見つかりません') {
        return res.status(404).json({
          error: 'Not Found',
          message: error.message
        });
      }
      throw error;
    }
  })
);

/**
 * ストレージ使用量取得
 * GET /api/attachments/storage/usage
 */
router.get('/storage/usage',
  requirePermission(Resource.SYSTEM, Action.MANAGE),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const usage = await fileUploadService.getStorageUsage();

    await auditLogger.log({
      userId: req.user!.id,
      action: 'STORAGE_USAGE_VIEW',
      resource: Resource.SYSTEM,
      details: usage,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      success: true,
      data: usage,
      message: 'ストレージ使用量を取得しました'
    });
  })
);

export default router;