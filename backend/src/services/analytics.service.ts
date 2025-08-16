import { PrismaClient, RecordType, Prisma } from '@prisma/client';
import { databaseService } from './database.service';
import { logger } from '../utils/logger';

export interface AnalyticsPeriod {
  startDate: Date;
  endDate: Date;
}

export interface RecordStatistics {
  totalRecords: number;
  recordsByType: Record<RecordType, number>;
  recordsByMonth: Record<string, number>;
  recordsByWeek: Record<string, number>;
  importantRecordsCount: number;
  averageRecordsPerDay: number;
  mostUsedTags: Array<{ tag: string; count: number }>;
}

export interface IssueAnalysis {
  totalIssues: number;
  issuesByMonth: Record<string, number>;
  issueResolutionRate: number;
  averageResolutionTime: number; // in days
  topIssueCategories: Array<{ category: string; count: number }>;
  unresolvedIssues: number;
}

export interface SupporterActivityReport {
  supporterId: string;
  supporterName: string;
  totalRecords: number;
  recordsByType: Record<RecordType, number>;
  clientsSupported: number;
  averageRecordsPerClient: number;
  mostActiveMonth: string;
  responseTime: number; // average days to respond to issues
}

export interface ClientActivityReport {
  clientId: string;
  clientName: string;
  clientCode: string;
  totalRecords: number;
  recordsByType: Record<RecordType, number>;
  supportersInvolved: number;
  issueCount: number;
  positiveCount: number;
  lastRecordDate: Date;
  supportTrend: 'improving' | 'stable' | 'declining';
}

export interface DashboardMetrics {
  totalClients: number;
  totalRecords: number;
  totalSupporters: number;
  activeClientsThisMonth: number;
  newRecordsThisWeek: number;
  pendingIssues: number;
  expiringHandbooks: Array<{
    clientId: string;
    clientName: string;
    handbookType: string;
    expiryDate: Date;
  }>;
  expiringSupportLevels: Array<{
    clientId: string;
    clientName: string;
    supportLevel: number;
    expiryDate: Date;
  }>;
}

class AnalyticsService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = databaseService.getClient();
  }

  /**
   * 期間指定での記録統計情報を取得
   */
  async getRecordStatistics(
    period: AnalyticsPeriod,
    clientId?: string,
    supporterId?: string
  ): Promise<RecordStatistics> {
    try {
      logger.info('記録統計情報取得開始', { period, clientId, supporterId });

      const where: Prisma.SupportRecordWhereInput = {
        recordDate: {
          gte: period.startDate,
          lte: period.endDate
        }
      };

      if (clientId) {
        where.clientId = clientId;
      }

      if (supporterId) {
        where.userId = supporterId;
      }

      // 基本統計を並行取得
      const [
        totalRecords,
        recordsByType,
        allRecords,
        importantRecordsCount,
        tagStats
      ] = await Promise.all([
        this.prisma.supportRecord.count({ where }),
        
        this.prisma.supportRecord.groupBy({
          by: ['recordType'],
          _count: { recordType: true },
          where
        }),
        
        this.prisma.supportRecord.findMany({
          where,
          select: { recordDate: true, tags: true }
        }),
        
        this.prisma.supportRecord.count({
          where: { ...where, isImportant: true }
        }),
        
        this.prisma.supportRecord.findMany({
          where,
          select: { tags: true }
        })
      ]);

      // 記録種別統計を整形
      const recordsByTypeFormatted: Record<RecordType, number> = {
        POSITIVE: 0,
        ISSUE: 0,
        RESPONSE: 0,
        GENERAL: 0
      };

      recordsByType.forEach(stat => {
        recordsByTypeFormatted[stat.recordType] = stat._count.recordType;
      });

      // 月別統計を計算
      const recordsByMonth: Record<string, number> = {};
      const recordsByWeek: Record<string, number> = {};

      allRecords.forEach(record => {
        const monthKey = record.recordDate.toISOString().slice(0, 7); // YYYY-MM
        recordsByMonth[monthKey] = (recordsByMonth[monthKey] || 0) + 1;

        // 週の開始日を計算（月曜日開始）
        const date = new Date(record.recordDate);
        const dayOfWeek = date.getDay();
        const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        const monday = new Date(date);
        monday.setDate(date.getDate() + mondayOffset);
        const weekKey = monday.toISOString().slice(0, 10); // YYYY-MM-DD
        recordsByWeek[weekKey] = (recordsByWeek[weekKey] || 0) + 1;
      });

      // 平均記録数/日を計算
      const daysDiff = Math.ceil((period.endDate.getTime() - period.startDate.getTime()) / (1000 * 60 * 60 * 24));
      const averageRecordsPerDay = daysDiff > 0 ? totalRecords / daysDiff : 0;

      // タグ使用頻度を計算
      const tagCounts: Record<string, number> = {};
      tagStats.forEach(record => {
        record.tags.forEach(tag => {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        });
      });

      const mostUsedTags = Object.entries(tagCounts)
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      const result: RecordStatistics = {
        totalRecords,
        recordsByType: recordsByTypeFormatted,
        recordsByMonth,
        recordsByWeek,
        importantRecordsCount,
        averageRecordsPerDay,
        mostUsedTags
      };

      logger.info('記録統計情報取得完了', { result });
      return result;
    } catch (error) {
      logger.error('記録統計情報取得エラー', { error, period, clientId, supporterId });
      throw error;
    }
  }

  /**
   * 問題発生頻度・対応効果分析
   */
  async getIssueAnalysis(
    period: AnalyticsPeriod,
    clientId?: string
  ): Promise<IssueAnalysis> {
    try {
      logger.info('問題分析開始', { period, clientId });

      const where: Prisma.SupportRecordWhereInput = {
        recordDate: {
          gte: period.startDate,
          lte: period.endDate
        }
      };

      if (clientId) {
        where.clientId = clientId;
      }

      // 問題記録を取得
      const issueRecords = await this.prisma.supportRecord.findMany({
        where: {
          ...where,
          recordType: 'ISSUE'
        },
        select: {
          id: true,
          recordDate: true,
          tags: true,
          clientId: true
        }
      });

      // 対応記録を取得
      const responseRecords = await this.prisma.supportRecord.findMany({
        where: {
          ...where,
          recordType: 'RESPONSE'
        },
        select: {
          id: true,
          recordDate: true,
          clientId: true,
          content: true
        }
      });

      // 月別問題発生数
      const issuesByMonth: Record<string, number> = {};
      issueRecords.forEach(record => {
        const monthKey = record.recordDate.toISOString().slice(0, 7);
        issuesByMonth[monthKey] = (issuesByMonth[monthKey] || 0) + 1;
      });

      // 問題カテゴリ分析（タグベース）
      const categoryCount: Record<string, number> = {};
      issueRecords.forEach(record => {
        record.tags.forEach(tag => {
          categoryCount[tag] = (categoryCount[tag] || 0) + 1;
        });
      });

      const topIssueCategories = Object.entries(categoryCount)
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      // 解決率と平均解決時間を計算
      const clientIssueMap = new Map<string, Date[]>();
      issueRecords.forEach(record => {
        if (!clientIssueMap.has(record.clientId)) {
          clientIssueMap.set(record.clientId, []);
        }
        clientIssueMap.get(record.clientId)!.push(record.recordDate);
      });

      const clientResponseMap = new Map<string, Date[]>();
      responseRecords.forEach(record => {
        if (!clientResponseMap.has(record.clientId)) {
          clientResponseMap.set(record.clientId, []);
        }
        clientResponseMap.get(record.clientId)!.push(record.recordDate);
      });

      let totalResolutionTime = 0;
      let resolvedIssues = 0;

      clientIssueMap.forEach((issueDates, clientId) => {
        const responseDates = clientResponseMap.get(clientId) || [];
        
        issueDates.forEach(issueDate => {
          // この問題の後に対応があるかチェック
          const laterResponses = responseDates.filter(responseDate => 
            responseDate > issueDate
          );
          
          if (laterResponses.length > 0) {
            // 最も近い対応日を取得
            const nearestResponse = laterResponses.reduce((nearest, current) => 
              current < nearest ? current : nearest
            );
            
            const resolutionTime = (nearestResponse.getTime() - issueDate.getTime()) / (1000 * 60 * 60 * 24);
            totalResolutionTime += resolutionTime;
            resolvedIssues++;
          }
        });
      });

      const issueResolutionRate = issueRecords.length > 0 ? (resolvedIssues / issueRecords.length) * 100 : 0;
      const averageResolutionTime = resolvedIssues > 0 ? totalResolutionTime / resolvedIssues : 0;
      const unresolvedIssues = issueRecords.length - resolvedIssues;

      const result: IssueAnalysis = {
        totalIssues: issueRecords.length,
        issuesByMonth,
        issueResolutionRate,
        averageResolutionTime,
        topIssueCategories,
        unresolvedIssues
      };

      logger.info('問題分析完了', { result });
      return result;
    } catch (error) {
      logger.error('問題分析エラー', { error, period, clientId });
      throw error;
    }
  }  /**
   *
 支援者別活動レポート生成
   */
  async getSupporterActivityReport(
    period: AnalyticsPeriod,
    supporterId?: string
  ): Promise<SupporterActivityReport[]> {
    try {
      logger.info('支援者活動レポート生成開始', { period, supporterId });

      const where: Prisma.SupportRecordWhereInput = {
        recordDate: {
          gte: period.startDate,
          lte: period.endDate
        }
      };

      if (supporterId) {
        where.userId = supporterId;
      }

      // 支援者別の記録を取得
      const supporterRecords = await this.prisma.supportRecord.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true
            }
          }
        }
      });

      // 支援者ごとにグループ化
      const supporterMap = new Map<string, {
        user: { id: string; firstName: string; lastName: string };
        records: typeof supporterRecords;
      }>();

      supporterRecords.forEach(record => {
        const userId = record.user.id;
        if (!supporterMap.has(userId)) {
          supporterMap.set(userId, {
            user: record.user,
            records: []
          });
        }
        supporterMap.get(userId)!.records.push(record);
      });

      const reports: SupporterActivityReport[] = [];

      for (const [userId, data] of supporterMap) {
        const { user, records } = data;

        // 記録種別統計
        const recordsByType: Record<RecordType, number> = {
          POSITIVE: 0,
          ISSUE: 0,
          RESPONSE: 0,
          GENERAL: 0
        };

        records.forEach(record => {
          recordsByType[record.recordType]++;
        });

        // 対象者数
        const uniqueClients = new Set(records.map(r => r.clientId));
        const clientsSupported = uniqueClients.size;

        // 平均記録数/対象者
        const averageRecordsPerClient = clientsSupported > 0 ? records.length / clientsSupported : 0;

        // 最も活動的な月
        const monthlyActivity: Record<string, number> = {};
        records.forEach(record => {
          const monthKey = record.recordDate.toISOString().slice(0, 7);
          monthlyActivity[monthKey] = (monthlyActivity[monthKey] || 0) + 1;
        });

        const mostActiveMonth = Object.entries(monthlyActivity)
          .sort(([, a], [, b]) => b - a)[0]?.[0] || '';

        // 平均対応時間を計算（問題記録から対応記録までの時間）
        const issueRecords = records.filter(r => r.recordType === 'ISSUE');
        const responseRecords = records.filter(r => r.recordType === 'RESPONSE');

        let totalResponseTime = 0;
        let responseCount = 0;

        issueRecords.forEach(issue => {
          const laterResponses = responseRecords.filter(response => 
            response.clientId === issue.clientId && 
            response.recordDate > issue.recordDate
          );

          if (laterResponses.length > 0) {
            const nearestResponse = laterResponses.reduce((nearest, current) => 
              current.recordDate < nearest.recordDate ? current : nearest
            );

            const responseTime = (nearestResponse.recordDate.getTime() - issue.recordDate.getTime()) / (1000 * 60 * 60 * 24);
            totalResponseTime += responseTime;
            responseCount++;
          }
        });

        const responseTime = responseCount > 0 ? totalResponseTime / responseCount : 0;

        reports.push({
          supporterId: userId,
          supporterName: `${user.lastName} ${user.firstName}`,
          totalRecords: records.length,
          recordsByType,
          clientsSupported,
          averageRecordsPerClient,
          mostActiveMonth,
          responseTime
        });
      }

      // 記録数でソート
      reports.sort((a, b) => b.totalRecords - a.totalRecords);

      logger.info('支援者活動レポート生成完了', { reportCount: reports.length });
      return reports;
    } catch (error) {
      logger.error('支援者活動レポート生成エラー', { error, period, supporterId });
      throw error;
    }
  }

  /**
   * 対象者別活動レポート生成
   */
  async getClientActivityReport(
    period: AnalyticsPeriod,
    clientId?: string
  ): Promise<ClientActivityReport[]> {
    try {
      logger.info('対象者活動レポート生成開始', { period, clientId });

      const where: Prisma.SupportRecordWhereInput = {
        recordDate: {
          gte: period.startDate,
          lte: period.endDate
        }
      };

      if (clientId) {
        where.clientId = clientId;
      }

      // 対象者別の記録を取得
      const clientRecords = await this.prisma.supportRecord.findMany({
        where,
        include: {
          client: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              clientCode: true
            }
          }
        },
        orderBy: {
          recordDate: 'desc'
        }
      });

      // 対象者ごとにグループ化
      const clientMap = new Map<string, {
        client: { id: string; firstName: string; lastName: string; clientCode: string };
        records: typeof clientRecords;
      }>();

      clientRecords.forEach(record => {
        const clientId = record.client.id;
        if (!clientMap.has(clientId)) {
          clientMap.set(clientId, {
            client: record.client,
            records: []
          });
        }
        clientMap.get(clientId)!.records.push(record);
      });

      const reports: ClientActivityReport[] = [];

      for (const [clientId, data] of clientMap) {
        const { client, records } = data;

        // 記録種別統計
        const recordsByType: Record<RecordType, number> = {
          POSITIVE: 0,
          ISSUE: 0,
          RESPONSE: 0,
          GENERAL: 0
        };

        records.forEach(record => {
          recordsByType[record.recordType]++;
        });

        // 関与した支援者数
        const uniqueSupporters = new Set(records.map(r => r.userId));
        const supportersInvolved = uniqueSupporters.size;

        // 問題・ポジティブ記録数
        const issueCount = recordsByType.ISSUE;
        const positiveCount = recordsByType.POSITIVE;

        // 最新記録日
        const lastRecordDate = records[0]?.recordDate || new Date();

        // 支援傾向を分析（直近3ヶ月のポジティブ/問題比率の変化）
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

        const recentRecords = records.filter(r => r.recordDate >= threeMonthsAgo);
        const olderRecords = records.filter(r => r.recordDate < threeMonthsAgo);

        const recentPositiveRatio = recentRecords.length > 0 ? 
          recentRecords.filter(r => r.recordType === 'POSITIVE').length / recentRecords.length : 0;
        const olderPositiveRatio = olderRecords.length > 0 ? 
          olderRecords.filter(r => r.recordType === 'POSITIVE').length / olderRecords.length : 0;

        let supportTrend: 'improving' | 'stable' | 'declining';
        if (recentPositiveRatio > olderPositiveRatio + 0.1) {
          supportTrend = 'improving';
        } else if (recentPositiveRatio < olderPositiveRatio - 0.1) {
          supportTrend = 'declining';
        } else {
          supportTrend = 'stable';
        }

        reports.push({
          clientId,
          clientName: `${client.lastName} ${client.firstName}`,
          clientCode: client.clientCode,
          totalRecords: records.length,
          recordsByType,
          supportersInvolved,
          issueCount,
          positiveCount,
          lastRecordDate,
          supportTrend
        });
      }

      // 記録数でソート
      reports.sort((a, b) => b.totalRecords - a.totalRecords);

      logger.info('対象者活動レポート生成完了', { reportCount: reports.length });
      return reports;
    } catch (error) {
      logger.error('対象者活動レポート生成エラー', { error, period, clientId });
      throw error;
    }
  }

  /**
   * ダッシュボード用メトリクス取得
   */
  async getDashboardMetrics(): Promise<DashboardMetrics> {
    try {
      logger.info('ダッシュボードメトリクス取得開始');

      const now = new Date();
      const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const thisWeek = new Date(now);
      thisWeek.setDate(now.getDate() - now.getDay() + 1); // 月曜日開始

      // 30日後の日付（有効期限チェック用）
      const thirtyDaysLater = new Date();
      thirtyDaysLater.setDate(now.getDate() + 30);

      // 基本メトリクスを並行取得
      const [
        totalClients,
        totalRecords,
        totalSupporters,
        activeClientsThisMonth,
        newRecordsThisWeek,
        pendingIssues,
        expiringHandbooks,
        expiringSupportLevels
      ] = await Promise.all([
        // 総対象者数
        this.prisma.client.count(),
        
        // 総記録数
        this.prisma.supportRecord.count(),
        
        // 総支援者数
        this.prisma.user.count({
          where: {
            role: {
              in: ['SUPPORTER', 'ADMIN']
            }
          }
        }),
        
        // 今月アクティブな対象者数
        this.prisma.supportRecord.findMany({
          where: {
            recordDate: {
              gte: thisMonth
            }
          },
          select: {
            clientId: true
          },
          distinct: ['clientId']
        }).then(records => records.length),
        
        // 今週の新規記録数
        this.prisma.supportRecord.count({
          where: {
            recordDate: {
              gte: thisWeek
            }
          }
        }),
        
        // 未解決の問題数（対応記録がない問題記録）
        this.prisma.supportRecord.count({
          where: {
            recordType: 'ISSUE',
            // 簡易的に直近30日の問題で対応がないものを未解決とする
            recordDate: {
              gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
            }
          }
        }),
        
        // 有効期限が近い手帳情報
        this.prisma.client.findMany({
          where: {
            disabilityInfo: {
              handbookExpiryDate: {
                lte: thirtyDaysLater,
                gte: now
              }
            }
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            disabilityInfo: {
              select: {
                handbookType: true,
                handbookExpiryDate: true
              }
            }
          }
        }),
        
        // 有効期限が近い支援区分
        this.prisma.client.findMany({
          where: {
            disabilityInfo: {
              supportLevelExpiryDate: {
                lte: thirtyDaysLater,
                gte: now
              }
            }
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            disabilityInfo: {
              select: {
                supportLevel: true,
                supportLevelExpiryDate: true
              }
            }
          }
        })
      ]);

      const result: DashboardMetrics = {
        totalClients,
        totalRecords,
        totalSupporters,
        activeClientsThisMonth,
        newRecordsThisWeek,
        pendingIssues,
        expiringHandbooks: expiringHandbooks.map(client => ({
          clientId: client.id,
          clientName: `${client.lastName} ${client.firstName}`,
          handbookType: client.disabilityInfo?.handbookType || '',
          expiryDate: client.disabilityInfo?.handbookExpiryDate || new Date()
        })),
        expiringSupportLevels: expiringSupportLevels.map(client => ({
          clientId: client.id,
          clientName: `${client.lastName} ${client.firstName}`,
          supportLevel: client.disabilityInfo?.supportLevel || 0,
          expiryDate: client.disabilityInfo?.supportLevelExpiryDate || new Date()
        }))
      };

      logger.info('ダッシュボードメトリクス取得完了', { result });
      return result;
    } catch (error) {
      logger.error('ダッシュボードメトリクス取得エラー', { error });
      throw error;
    }
  }
}

export const analyticsService = new AnalyticsService();