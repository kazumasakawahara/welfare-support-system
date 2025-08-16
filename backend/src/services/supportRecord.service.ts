import { PrismaClient, SupportRecord, Attachment, RecordType, Prisma } from '@prisma/client';
import { databaseService } from './database.service';
import { recordHistoryService } from './recordHistory.service';
import { logger } from '../utils/logger';

export interface CreateSupportRecordRequest {
  clientId: string;
  recordDate: Date;
  recordType: RecordType;
  title: string;
  content: string;
  tags?: string[];
  isImportant?: boolean;
}

export interface UpdateSupportRecordRequest {
  recordDate?: Date;
  recordType?: RecordType;
  title?: string;
  content?: string;
  tags?: string[];
  isImportant?: boolean;
}

export interface SupportRecordSearchCriteria {
  clientId?: string;
  recordType?: RecordType;
  tags?: string[];
  dateFrom?: Date;
  dateTo?: Date;
  isImportant?: boolean;
  searchText?: string;
  page?: number;
  limit?: number;
  sortBy?: 'recordDate' | 'createdAt' | 'updatedAt' | 'title';
  sortOrder?: 'asc' | 'desc';
}

export interface SupportRecordWithAttachments extends SupportRecord {
  attachments: Attachment[];
  user: {
    id: string;
    firstName: string;
    lastName: string;
  };
  client: {
    id: string;
    firstName: string;
    lastName: string;
    clientCode: string;
  };
}

export interface SupportRecordSearchResult {
  records: SupportRecordWithAttachments[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

class SupportRecordService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = databaseService.getClient();
  }

  /**
   * 支援記録を作成
   */
  async createSupportRecord(
    data: CreateSupportRecordRequest,
    userId: string
  ): Promise<SupportRecordWithAttachments> {
    try {
      logger.info('支援記録作成開始', { 
        clientId: data.clientId, 
        userId, 
        recordType: data.recordType 
      });

      // 対象者の存在確認
      const client = await this.prisma.client.findUnique({
        where: { id: data.clientId },
        select: { id: true, firstName: true, lastName: true, clientCode: true }
      });

      if (!client) {
        throw new Error('対象者が見つかりません');
      }

      // 支援記録を作成
      const record = await this.prisma.supportRecord.create({
        data: {
          clientId: data.clientId,
          userId,
          recordDate: data.recordDate,
          recordType: data.recordType,
          title: data.title,
          content: data.content,
          tags: data.tags || [],
          isImportant: data.isImportant || false
        },
        include: {
          attachments: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true
            }
          },
          client: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              clientCode: true
            }
          }
        }
      });

      // 履歴を記録
      await recordHistoryService.createHistoryEntry(
        record.id,
        userId,
        'CREATE'
      );

      logger.info('支援記録作成完了', { 
        recordId: record.id,
        clientId: data.clientId,
        userId 
      });

      return record;
    } catch (error) {
      logger.error('支援記録作成エラー', { error, data, userId });
      throw error;
    }
  }

  /**
   * 支援記録を更新
   */
  async updateSupportRecord(
    id: string,
    data: UpdateSupportRecordRequest,
    userId: string
  ): Promise<SupportRecordWithAttachments> {
    try {
      logger.info('支援記録更新開始', { recordId: id, userId });

      // 記録の存在確認と権限チェック
      const existingRecord = await this.prisma.supportRecord.findUnique({
        where: { id },
        include: { user: true }
      });

      if (!existingRecord) {
        throw new Error('支援記録が見つかりません');
      }

      // 変更履歴用に元データを保存
      const oldData = {
        recordDate: existingRecord.recordDate,
        recordType: existingRecord.recordType,
        title: existingRecord.title,
        content: existingRecord.content,
        tags: existingRecord.tags,
        isImportant: existingRecord.isImportant
      };

      // 更新データを準備
      const updateData: Prisma.SupportRecordUpdateInput = {};
      if (data.recordDate !== undefined) updateData.recordDate = data.recordDate;
      if (data.recordType !== undefined) updateData.recordType = data.recordType;
      if (data.title !== undefined) updateData.title = data.title;
      if (data.content !== undefined) updateData.content = data.content;
      if (data.tags !== undefined) updateData.tags = data.tags;
      if (data.isImportant !== undefined) updateData.isImportant = data.isImportant;

      // 記録を更新
      const record = await this.prisma.supportRecord.update({
        where: { id },
        data: updateData,
        include: {
          attachments: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true
            }
          },
          client: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              clientCode: true
            }
          }
        }
      });

      // 変更履歴を記録
      const newData = {
        recordDate: record.recordDate,
        recordType: record.recordType,
        title: record.title,
        content: record.content,
        tags: record.tags,
        isImportant: record.isImportant
      };

      const changes = recordHistoryService.generateChanges(oldData, newData);
      
      if (Object.keys(changes).length > 0) {
        await recordHistoryService.createHistoryEntry(
          id,
          userId,
          'UPDATE',
          changes
        );
      }

      logger.info('支援記録更新完了', { recordId: id, userId });

      return record;
    } catch (error) {
      logger.error('支援記録更新エラー', { error, recordId: id, data, userId });
      throw error;
    }
  }

  /**
   * 支援記録を取得
   */
  async getSupportRecord(id: string): Promise<SupportRecordWithAttachments | null> {
    try {
      const record = await this.prisma.supportRecord.findUnique({
        where: { id },
        include: {
          attachments: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true
            }
          },
          client: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              clientCode: true
            }
          }
        }
      });

      return record;
    } catch (error) {
      logger.error('支援記録取得エラー', { error, recordId: id });
      throw error;
    }
  }

  /**
   * 支援記録を検索
   */
  async searchSupportRecords(criteria: SupportRecordSearchCriteria): Promise<SupportRecordSearchResult> {
    try {
      const {
        clientId,
        recordType,
        tags,
        dateFrom,
        dateTo,
        isImportant,
        searchText,
        page = 1,
        limit = 20,
        sortBy = 'recordDate',
        sortOrder = 'desc'
      } = criteria;

      // WHERE条件を構築
      const where: Prisma.SupportRecordWhereInput = {};

      if (clientId) {
        where.clientId = clientId;
      }

      if (recordType) {
        where.recordType = recordType;
      }

      if (tags && tags.length > 0) {
        where.tags = {
          hasEvery: tags
        };
      }

      if (dateFrom || dateTo) {
        where.recordDate = {};
        if (dateFrom) {
          where.recordDate.gte = dateFrom;
        }
        if (dateTo) {
          where.recordDate.lte = dateTo;
        }
      }

      if (isImportant !== undefined) {
        where.isImportant = isImportant;
      }

      // テキスト検索（タイトルと内容）
      if (searchText && searchText.trim()) {
        where.OR = [
          { title: { contains: searchText.trim(), mode: 'insensitive' } },
          { content: { contains: searchText.trim(), mode: 'insensitive' } }
        ];
      }

      // ソート条件
      const orderBy: Prisma.SupportRecordOrderByWithRelationInput = {};
      orderBy[sortBy] = sortOrder;

      // 総件数を取得
      const total = await this.prisma.supportRecord.count({ where });

      // ページネーション計算
      const skip = (page - 1) * limit;
      const totalPages = Math.ceil(total / limit);

      // データを取得
      const records = await this.prisma.supportRecord.findMany({
        where,
        include: {
          attachments: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true
            }
          },
          client: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              clientCode: true
            }
          }
        },
        orderBy,
        skip,
        take: limit
      });

      logger.info('支援記録検索完了', { 
        criteria, 
        total, 
        page, 
        limit, 
        resultCount: records.length 
      });

      return {
        records,
        total,
        page,
        limit,
        totalPages
      };
    } catch (error) {
      logger.error('支援記録検索エラー', { error, criteria });
      throw error;
    }
  }

  /**
   * 支援記録を削除
   */
  async deleteSupportRecord(id: string, userId: string): Promise<void> {
    try {
      logger.info('支援記録削除開始', { recordId: id, userId });

      // 記録の存在確認
      const existingRecord = await this.prisma.supportRecord.findUnique({
        where: { id },
        include: { attachments: true }
      });

      if (!existingRecord) {
        throw new Error('支援記録が見つかりません');
      }

      // 削除履歴を記録（削除前に記録）
      await recordHistoryService.createHistoryEntry(
        id,
        userId,
        'DELETE'
      );

      // 記録を削除（添付ファイルも自動削除される）
      await this.prisma.supportRecord.delete({
        where: { id }
      });

      logger.info('支援記録削除完了', { recordId: id, userId });
    } catch (error) {
      logger.error('支援記録削除エラー', { error, recordId: id, userId });
      throw error;
    }
  }

  /**
   * タグ一覧を取得
   */
  async getAllTags(): Promise<string[]> {
    try {
      const records = await this.prisma.supportRecord.findMany({
        select: { tags: true },
        where: {
          NOT: {
            tags: {
              equals: []
            }
          }
        }
      });

      // 全てのタグを収集して重複を除去
      const allTags = new Set<string>();
      records.forEach(record => {
        record.tags.forEach(tag => allTags.add(tag));
      });

      const uniqueTags = Array.from(allTags).sort();

      logger.info('タグ一覧取得完了', { tagCount: uniqueTags.length });

      return uniqueTags;
    } catch (error) {
      logger.error('タグ一覧取得エラー', { error });
      throw error;
    }
  }

  /**
   * 対象者の記録統計を取得
   */
  async getRecordStatistics(clientId?: string): Promise<{
    total: number;
    byType: Record<string, number>;
    byMonth: Record<string, number>;
    importantCount: number;
    recentCount: number;
  }> {
    try {
      const where: Prisma.SupportRecordWhereInput = {};
      if (clientId) {
        where.clientId = clientId;
      }

      const [
        total,
        typeStats,
        allRecords,
        importantCount,
        recentCount
      ] = await Promise.all([
        // 総数
        this.prisma.supportRecord.count({ where }),
        
        // 記録種別統計
        this.prisma.supportRecord.groupBy({
          by: ['recordType'],
          _count: { recordType: true },
          where
        }),
        
        // 月別統計用の全記録
        this.prisma.supportRecord.findMany({
          where,
          select: { recordDate: true }
        }),
        
        // 重要記録数
        this.prisma.supportRecord.count({
          where: { ...where, isImportant: true }
        }),
        
        // 最近の記録数（30日以内）
        this.prisma.supportRecord.count({
          where: {
            ...where,
            createdAt: {
              gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
            }
          }
        })
      ]);

      // 記録種別統計を整形
      const byType: Record<string, number> = {};
      typeStats.forEach(stat => {
        byType[stat.recordType] = stat._count.recordType;
      });

      // 月別統計を計算
      const byMonth: Record<string, number> = {};
      allRecords.forEach(record => {
        const monthKey = record.recordDate.toISOString().slice(0, 7); // YYYY-MM
        byMonth[monthKey] = (byMonth[monthKey] || 0) + 1;
      });

      return {
        total,
        byType,
        byMonth,
        importantCount,
        recentCount
      };
    } catch (error) {
      logger.error('記録統計取得エラー', { error, clientId });
      throw error;
    }
  }
}

export const supportRecordService = new SupportRecordService();
export default SupportRecordService;