import { PrismaClient } from '@prisma/client';
import { databaseService } from './database.service';
import { logger } from '../utils/logger';

export interface RecordHistoryEntry {
  id: string;
  recordId: string;
  userId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  changes: Record<string, { old: any; new: any }>;
  timestamp: Date;
  user: {
    id: string;
    firstName: string;
    lastName: string;
  };
}

export interface RecordHistorySearchCriteria {
  recordId?: string;
  userId?: string;
  action?: 'CREATE' | 'UPDATE' | 'DELETE';
  dateFrom?: Date;
  dateTo?: Date;
  page?: number;
  limit?: number;
}

export interface RecordHistorySearchResult {
  entries: RecordHistoryEntry[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

class RecordHistoryService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = databaseService.getClient();
  }

  /**
   * 記録履歴を作成
   */
  async createHistoryEntry(
    recordId: string,
    userId: string,
    action: 'CREATE' | 'UPDATE' | 'DELETE',
    changes: Record<string, { old: any; new: any }> = {}
  ): Promise<void> {
    try {
      logger.info('記録履歴作成開始', { recordId, userId, action });

      // 監査ログテーブルを使用して履歴を記録
      await this.prisma.auditLog.create({
        data: {
          userId,
          action: `SUPPORT_RECORD_${action}`,
          resource: 'support_record',
          resourceId: recordId,
          details: {
            changes,
            timestamp: new Date().toISOString()
          }
        }
      });

      logger.info('記録履歴作成完了', { recordId, userId, action });
    } catch (error) {
      logger.error('記録履歴作成エラー', { error, recordId, userId, action });
      throw error;
    }
  }

  /**
   * 記録履歴を取得
   */
  async getRecordHistory(
    criteria: RecordHistorySearchCriteria
  ): Promise<RecordHistorySearchResult> {
    try {
      const {
        recordId,
        userId,
        action,
        dateFrom,
        dateTo,
        page = 1,
        limit = 20
      } = criteria;

      // WHERE条件を構築
      const where: any = {
        resource: 'support_record'
      };

      if (recordId) {
        where.resourceId = recordId;
      }

      if (userId) {
        where.userId = userId;
      }

      if (action) {
        where.action = `SUPPORT_RECORD_${action}`;
      }

      if (dateFrom || dateTo) {
        where.createdAt = {};
        if (dateFrom) {
          where.createdAt.gte = dateFrom;
        }
        if (dateTo) {
          where.createdAt.lte = dateTo;
        }
      }

      // 総件数を取得
      const total = await this.prisma.auditLog.count({ where });

      // ページネーション計算
      const skip = (page - 1) * limit;
      const totalPages = Math.ceil(total / limit);

      // データを取得
      const auditLogs = await this.prisma.auditLog.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      });

      // RecordHistoryEntry形式に変換
      const entries: RecordHistoryEntry[] = auditLogs.map(log => ({
        id: log.id,
        recordId: log.resourceId || '',
        userId: log.userId || '',
        action: log.action.replace('SUPPORT_RECORD_', '') as 'CREATE' | 'UPDATE' | 'DELETE',
        changes: (log.details as any)?.changes || {},
        timestamp: log.createdAt,
        user: log.user || { id: '', firstName: '', lastName: '' }
      }));

      logger.info('記録履歴取得完了', { 
        criteria, 
        total, 
        page, 
        limit, 
        resultCount: entries.length 
      });

      return {
        entries,
        total,
        page,
        limit,
        totalPages
      };
    } catch (error) {
      logger.error('記録履歴取得エラー', { error, criteria });
      throw error;
    }
  }

  /**
   * 特定の記録の履歴を取得
   */
  async getRecordHistoryById(recordId: string): Promise<RecordHistoryEntry[]> {
    try {
      const result = await this.getRecordHistory({
        recordId,
        limit: 100 // 履歴は通常そんなに多くないので大きめの値
      });

      return result.entries;
    } catch (error) {
      logger.error('記録履歴取得エラー（ID指定）', { error, recordId });
      throw error;
    }
  }

  /**
   * 変更内容を比較して差分を生成
   */
  generateChanges(oldData: any, newData: any): Record<string, { old: any; new: any }> {
    const changes: Record<string, { old: any; new: any }> = {};

    // 比較対象のフィールド
    const fieldsToCompare = [
      'recordDate', 'recordType', 'title', 'content', 'tags', 'isImportant'
    ];

    for (const field of fieldsToCompare) {
      const oldValue = oldData?.[field];
      const newValue = newData?.[field];

      // 値が異なる場合のみ記録
      if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
        changes[field] = {
          old: oldValue,
          new: newValue
        };
      }
    }

    return changes;
  }

  /**
   * 履歴エントリの詳細を人間が読みやすい形式に変換
   */
  formatHistoryEntry(entry: RecordHistoryEntry): string {
    const userName = `${entry.user.lastName} ${entry.user.firstName}`;
    const timestamp = entry.timestamp.toLocaleString('ja-JP');

    switch (entry.action) {
      case 'CREATE':
        return `${timestamp} - ${userName}が記録を作成しました`;
      
      case 'DELETE':
        return `${timestamp} - ${userName}が記録を削除しました`;
      
      case 'UPDATE':
        const changeDescriptions = Object.entries(entry.changes).map(([field, change]) => {
          const fieldName = this.getFieldDisplayName(field);
          return `${fieldName}: "${change.old}" → "${change.new}"`;
        });
        
        if (changeDescriptions.length === 0) {
          return `${timestamp} - ${userName}が記録を更新しました`;
        }
        
        return `${timestamp} - ${userName}が記録を更新しました (${changeDescriptions.join(', ')})`;
      
      default:
        return `${timestamp} - ${userName}が記録を操作しました`;
    }
  }

  /**
   * フィールド名を表示用の名前に変換
   */
  private getFieldDisplayName(field: string): string {
    const fieldNames: Record<string, string> = {
      recordDate: '記録日',
      recordType: '記録種別',
      title: 'タイトル',
      content: '内容',
      tags: 'タグ',
      isImportant: '重要フラグ'
    };

    return fieldNames[field] || field;
  }

  /**
   * 古い履歴エントリのクリーンアップ
   */
  async cleanupOldHistory(daysOld: number = 365): Promise<void> {
    try {
      logger.info('古い履歴クリーンアップ開始', { daysOld });

      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const result = await this.prisma.auditLog.deleteMany({
        where: {
          resource: 'support_record',
          createdAt: {
            lt: cutoffDate
          }
        }
      });

      logger.info('古い履歴クリーンアップ完了', { 
        daysOld,
        deletedCount: result.count
      });
    } catch (error) {
      logger.error('古い履歴クリーンアップエラー', { error, daysOld });
      throw error;
    }
  }
}

export const recordHistoryService = new RecordHistoryService();
export default RecordHistoryService;