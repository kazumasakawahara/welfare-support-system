import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

const prisma = new PrismaClient();

export interface AuditLogData {
  userId?: string;
  action: string;
  resource: string;
  resourceId?: string;
  details?: any;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * 監査ログサービス
 * システム内の重要なアクションを記録・追跡
 */
export class AuditService {
  /**
   * 監査ログを記録
   */
  async log(data: AuditLogData): Promise<void> {
    try {
      await prisma.auditLog.create({
        data: {
          userId: data.userId,
          action: data.action,
          resource: data.resource,
          resourceId: data.resourceId,
          details: data.details,
          ipAddress: data.ipAddress,
          userAgent: data.userAgent
        }
      });

      logger.info('監査ログ記録', {
        userId: data.userId,
        action: data.action,
        resource: data.resource,
        resourceId: data.resourceId,
        ipAddress: data.ipAddress
      });

    } catch (error) {
      logger.error('監査ログ記録エラー', {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        auditData: data
      });
      
      // 監査ログの記録に失敗してもメイン処理は継続
      // ただし、エラーは記録しておく
    }
  }

  /**
   * 監査ログを検索・取得
   */
  async getLogs(filters: {
    userId?: string;
    action?: string;
    resource?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
  }) {
    try {
      const where: any = {};

      if (filters.userId) {
        where.userId = filters.userId;
      }

      if (filters.action) {
        where.action = {
          contains: filters.action,
          mode: 'insensitive'
        };
      }

      if (filters.resource) {
        where.resource = filters.resource;
      }

      if (filters.startDate || filters.endDate) {
        where.createdAt = {};
        if (filters.startDate) {
          where.createdAt.gte = filters.startDate;
        }
        if (filters.endDate) {
          where.createdAt.lte = filters.endDate;
        }
      }

      const [logs, total] = await Promise.all([
        prisma.auditLog.findMany({
          where,
          include: {
            user: {
              select: {
                id: true,
                username: true,
                firstName: true,
                lastName: true,
                role: true
              }
            }
          },
          orderBy: {
            createdAt: 'desc'
          },
          take: filters.limit || 50,
          skip: filters.offset || 0
        }),
        prisma.auditLog.count({ where })
      ]);

      return {
        logs,
        total,
        hasMore: (filters.offset || 0) + logs.length < total
      };

    } catch (error) {
      logger.error('監査ログ取得エラー', {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        filters
      });

      throw new Error('監査ログの取得に失敗しました');
    }
  }

  /**
   * 特定ユーザーの活動履歴を取得
   */
  async getUserActivity(userId: string, limit: number = 20) {
    try {
      const logs = await prisma.auditLog.findMany({
        where: { userId },
        orderBy: {
          createdAt: 'desc'
        },
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              firstName: true,
              lastName: true,
              role: true
            }
          }
        }
      });

      return logs;

    } catch (error) {
      logger.error('ユーザー活動履歴取得エラー', {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        userId
      });

      throw new Error('ユーザー活動履歴の取得に失敗しました');
    }
  }

  /**
   * リソース別アクセス統計を取得
   */
  async getResourceStats(startDate?: Date, endDate?: Date) {
    try {
      const where: any = {};

      if (startDate || endDate) {
        where.createdAt = {};
        if (startDate) {
          where.createdAt.gte = startDate;
        }
        if (endDate) {
          where.createdAt.lte = endDate;
        }
      }

      const stats = await prisma.auditLog.groupBy({
        by: ['resource', 'action'],
        where,
        _count: {
          id: true
        },
        orderBy: {
          _count: {
            id: 'desc'
          }
        }
      });

      return stats.map(stat => ({
        resource: stat.resource,
        action: stat.action,
        count: stat._count.id
      }));

    } catch (error) {
      logger.error('リソース統計取得エラー', {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        startDate,
        endDate
      });

      throw new Error('リソース統計の取得に失敗しました');
    }
  }

  /**
   * セキュリティ関連のログを取得
   */
  async getSecurityLogs(limit: number = 100) {
    try {
      const securityActions = [
        'USER_LOGIN',
        'USER_LOGOUT',
        'USER_REGISTER',
        'PASSWORD_CHANGE',
        'FAILED_LOGIN',
        'UNAUTHORIZED_ACCESS',
        'PERMISSION_DENIED'
      ];

      const logs = await prisma.auditLog.findMany({
        where: {
          action: {
            in: securityActions
          }
        },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              firstName: true,
              lastName: true,
              role: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: limit
      });

      return logs;

    } catch (error) {
      logger.error('セキュリティログ取得エラー', {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined
      });

      throw new Error('セキュリティログの取得に失敗しました');
    }
  }
}

// シングルトンインスタンス
export const auditLogger = new AuditService();