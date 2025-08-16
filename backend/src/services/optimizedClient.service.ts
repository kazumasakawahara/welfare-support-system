import { PrismaClient, Client, DisabilityInfo, HandbookType, Gender, Prisma } from '@prisma/client';
import { databaseService } from './database.service';
import { logger } from '../utils/logger';
import { redisService } from './redis.service';
import { v4 as uuidv4 } from 'uuid';

/**
 * パフォーマンス最適化されたクライアントサービス
 * 
 * 最適化機能:
 * - Redis キャッシュ
 * - データベースクエリ最適化
 * - バッチ処理
 * - インデックス活用
 * - 接続プール管理
 */

export interface OptimizedClientSearchCriteria {
  name?: string;
  handbookType?: HandbookType;
  supportLevel?: number;
  ageMin?: number;
  ageMax?: number;
  districtId?: string;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'birthDate' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
  includeDisabilityInfo?: boolean;
  includeSupportRecords?: boolean;
}

export interface CachedClientData {
  client: Client & { disabilityInfo?: DisabilityInfo | null };
  age: number;
  cachedAt: Date;
  ttl: number;
}

export interface BatchUpdateResult {
  updated: number;
  failed: number;
  errors: Array<{ id: string; error: string }>;
}

class OptimizedClientService {
  private prisma: PrismaClient;
  private readonly CACHE_TTL = 300; // 5分
  private readonly SEARCH_CACHE_TTL = 60; // 1分
  private readonly STATS_CACHE_TTL = 600; // 10分

  constructor() {
    this.prisma = databaseService.getClient();
  }

  /**
   * キャッシュ付きクライアント取得
   */
  async getClientCached(id: string, useCache: boolean = true): Promise<CachedClientData | null> {
    const cacheKey = `client:${id}`;

    try {
      // キャッシュから取得を試行
      if (useCache) {
        const cached = await redisService.get(cacheKey);
        if (cached) {
          const clientData = JSON.parse(cached) as CachedClientData;
          logger.debug('Client retrieved from cache', { clientId: id });
          return clientData;
        }
      }

      // データベースから取得
      const client = await this.prisma.client.findUnique({
        where: { id },
        include: { 
          disabilityInfo: true,
          _count: {
            select: {
              supportRecords: true
            }
          }
        }
      });

      if (!client) {
        return null;
      }

      // 年齢を計算
      const age = this.calculateAge(client.birthDate);
      const clientData: CachedClientData = {
        client: {
          ...client,
          disabilityInfo: client.disabilityInfo
        },
        age,
        cachedAt: new Date(),
        ttl: this.CACHE_TTL
      };

      // キャッシュに保存
      if (useCache) {
        await redisService.setex(cacheKey, this.CACHE_TTL, JSON.stringify(clientData));
        logger.debug('Client cached', { clientId: id, ttl: this.CACHE_TTL });
      }

      return clientData;
    } catch (error) {
      logger.error('Optimized client retrieval failed', { error, clientId: id });
      throw error;
    }
  }

  /**
   * 最適化された検索（インデックス活用 + キャッシュ）
   */
  async searchClientsOptimized(criteria: OptimizedClientSearchCriteria): Promise<{
    clients: Array<Client & { disabilityInfo?: DisabilityInfo | null; age: number }>;
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    fromCache: boolean;
  }> {
    const {
      name,
      handbookType,
      supportLevel,
      ageMin,
      ageMax,
      districtId,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      includeDisabilityInfo = true,
      includeSupportRecords = false
    } = criteria;

    // キャッシュキーを生成
    const cacheKey = `search:clients:${JSON.stringify(criteria)}`;

    try {
      // キャッシュから取得を試行
      const cached = await redisService.get(cacheKey);
      if (cached) {
        const result = JSON.parse(cached);
        logger.debug('Search results retrieved from cache', { criteria });
        return { ...result, fromCache: true };
      }

      // 最適化されたWHERE条件を構築
      const where = this.buildOptimizedWhereClause({
        name,
        handbookType,
        supportLevel,
        ageMin,
        ageMax,
        districtId
      });

      // ソート条件を最適化
      const orderBy = this.buildOptimizedOrderBy(sortBy, sortOrder);

      // 並列でカウントとデータを取得
      const [total, clients] = await Promise.all([
        this.prisma.client.count({ where }),
        this.prisma.client.findMany({
          where,
          include: {
            disabilityInfo: includeDisabilityInfo,
            supportRecords: includeSupportRecords ? {
              take: 5,
              orderBy: { createdAt: 'desc' }
            } : false,
            _count: {
              select: {
                supportRecords: true
              }
            }
          },
          orderBy,
          skip: (page - 1) * limit,
          take: limit
        })
      ]);

      // 年齢を計算
      const clientsWithAge = clients.map(client => ({
        ...client,
        age: this.calculateAge(client.birthDate)
      }));

      const result = {
        clients: clientsWithAge,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        fromCache: false
      };

      // 結果をキャッシュ
      await redisService.setex(cacheKey, this.SEARCH_CACHE_TTL, JSON.stringify(result));

      logger.info('Optimized client search completed', {
        criteria,
        total,
        resultCount: clients.length,
        executionTime: Date.now()
      });

      return result;
    } catch (error) {
      logger.error('Optimized client search failed', { error, criteria });
      throw error;
    }
  }

  /**
   * バッチでクライアントを更新
   */
  async batchUpdateClients(updates: Array<{
    id: string;
    data: Partial<Client & { disabilityInfo?: Partial<DisabilityInfo> }>;
  }>): Promise<BatchUpdateResult> {
    const result: BatchUpdateResult = {
      updated: 0,
      failed: 0,
      errors: []
    };

    // バッチサイズで分割処理
    const batchSize = 50;
    const batches = this.chunkArray(updates, batchSize);

    for (const batch of batches) {
      try {
        await this.prisma.$transaction(async (tx) => {
          for (const update of batch) {
            try {
              const { id, data } = update;
              const { disabilityInfo, ...clientData } = data;

              // クライアント基本情報を更新
              if (Object.keys(clientData).length > 0) {
                await tx.client.update({
                  where: { id },
                  data: clientData
                });
              }

              // 障害情報を更新
              if (disabilityInfo && Object.keys(disabilityInfo).length > 0) {
                await tx.disabilityInfo.upsert({
                  where: { clientId: id },
                  update: disabilityInfo,
                  create: {
                    clientId: id,
                    ...disabilityInfo,
                    handbookType: disabilityInfo.handbookType || 'INTELLECTUAL',
                    handbookGrade: disabilityInfo.handbookGrade || 'B1',
                    handbookIssueDate: disabilityInfo.handbookIssueDate || new Date()
                  }
                });
              }

              // キャッシュを無効化
              await redisService.del(`client:${id}`);
              result.updated++;

            } catch (error) {
              result.failed++;
              result.errors.push({
                id: update.id,
                error: error instanceof Error ? error.message : 'Unknown error'
              });
              logger.error('Batch update failed for client', { clientId: update.id, error });
            }
          }
        });
      } catch (error) {
        logger.error('Batch transaction failed', { error, batchSize: batch.length });
        // トランザクション全体が失敗した場合、バッチ内の全アイテムを失敗として記録
        batch.forEach(update => {
          result.failed++;
          result.errors.push({
            id: update.id,
            error: 'Transaction failed'
          });
        });
      }
    }

    // 検索キャッシュを無効化
    await this.invalidateSearchCache();

    logger.info('Batch update completed', {
      totalUpdates: updates.length,
      updated: result.updated,
      failed: result.failed
    });

    return result;
  }

  /**
   * 統計情報をキャッシュ付きで取得
   */
  async getClientStatisticsCached(): Promise<{
    total: number;
    byHandbookType: Record<string, number>;
    bySupportLevel: Record<string, number>;
    byAgeGroup: Record<string, number>;
    byDistrict: Record<string, number>;
    recentlyAdded: number;
    fromCache: boolean;
  }> {
    const cacheKey = 'stats:clients';

    try {
      // キャッシュから取得を試行
      const cached = await redisService.get(cacheKey);
      if (cached) {
        const stats = JSON.parse(cached);
        logger.debug('Client statistics retrieved from cache');
        return { ...stats, fromCache: true };
      }

      // 最適化されたクエリで統計を並列取得
      const [
        total,
        handbookStats,
        supportLevelStats,
        districtStats,
        allClients,
        recentCount
      ] = await Promise.all([
        this.prisma.client.count(),
        
        this.prisma.disabilityInfo.groupBy({
          by: ['handbookType'],
          _count: { handbookType: true }
        }),
        
        this.prisma.disabilityInfo.groupBy({
          by: ['supportLevel'],
          _count: { supportLevel: true },
          where: { supportLevel: { not: null } }
        }),

        this.prisma.$queryRaw<Array<{ district_id: string; count: bigint }>>`
          SELECT 
            COALESCE(u.district_id, 'unknown') as district_id,
            COUNT(c.id) as count
          FROM clients c
          LEFT JOIN users u ON u.id = (
            SELECT user_id FROM support_records sr 
            WHERE sr.client_id = c.id 
            ORDER BY sr.created_at DESC 
            LIMIT 1
          )
          GROUP BY u.district_id
        `,
        
        this.prisma.client.findMany({
          select: { birthDate: true }
        }),
        
        this.prisma.client.count({
          where: {
            createdAt: {
              gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
            }
          }
        })
      ]);

      // 統計データを整形
      const byHandbookType: Record<string, number> = {};
      handbookStats.forEach(stat => {
        byHandbookType[stat.handbookType] = stat._count.handbookType;
      });

      const bySupportLevel: Record<string, number> = {};
      supportLevelStats.forEach(stat => {
        if (stat.supportLevel !== null) {
          bySupportLevel[`区分${stat.supportLevel}`] = stat._count.supportLevel;
        }
      });

      const byDistrict: Record<string, number> = {};
      districtStats.forEach(stat => {
        byDistrict[stat.district_id] = Number(stat.count);
      });

      // 年齢グループ統計を並列計算
      const byAgeGroup: Record<string, number> = {
        '0-17': 0,
        '18-39': 0,
        '40-64': 0,
        '65+': 0
      };

      allClients.forEach(client => {
        const age = this.calculateAge(client.birthDate);
        if (age < 18) {
          byAgeGroup['0-17']++;
        } else if (age < 40) {
          byAgeGroup['18-39']++;
        } else if (age < 65) {
          byAgeGroup['40-64']++;
        } else {
          byAgeGroup['65+']++;
        }
      });

      const stats = {
        total,
        byHandbookType,
        bySupportLevel,
        byAgeGroup,
        byDistrict,
        recentlyAdded: recentCount,
        fromCache: false
      };

      // 統計をキャッシュ
      await redisService.setex(cacheKey, this.STATS_CACHE_TTL, JSON.stringify(stats));

      logger.info('Client statistics calculated and cached', {
        total,
        cacheKey,
        ttl: this.STATS_CACHE_TTL
      });

      return stats;
    } catch (error) {
      logger.error('Failed to get client statistics', { error });
      throw error;
    }
  }

  /**
   * 有効期限アラートを最適化して取得
   */
  async getExpiryAlertsOptimized(daysAhead: number = 90): Promise<Array<{
    clientId: string;
    clientName: string;
    alertType: 'handbook' | 'supportLevel';
    expiryDate: Date;
    daysUntilExpiry: number;
    severity: 'critical' | 'warning' | 'info';
  }>> {
    const cacheKey = `alerts:expiry:${daysAhead}`;

    try {
      // キャッシュから取得
      const cached = await redisService.get(cacheKey);
      if (cached) {
        const alerts = JSON.parse(cached);
        logger.debug('Expiry alerts retrieved from cache', { daysAhead });
        return alerts;
      }

      const today = new Date();
      const alertDate = new Date(today);
      alertDate.setDate(alertDate.getDate() + daysAhead);

      // 最適化されたクエリで期限切れ間近のクライアントを取得
      const clients = await this.prisma.client.findMany({
        select: {
          id: true,
          firstName: true,
          lastName: true,
          disabilityInfo: {
            select: {
              handbookExpiryDate: true,
              supportLevelExpiryDate: true
            }
          }
        },
        where: {
          disabilityInfo: {
            OR: [
              {
                handbookExpiryDate: {
                  lte: alertDate,
                  gte: today
                }
              },
              {
                supportLevelExpiryDate: {
                  lte: alertDate,
                  gte: today
                }
              }
            ]
          }
        }
      });

      const alerts: Array<{
        clientId: string;
        clientName: string;
        alertType: 'handbook' | 'supportLevel';
        expiryDate: Date;
        daysUntilExpiry: number;
        severity: 'critical' | 'warning' | 'info';
      }> = [];

      for (const client of clients) {
        if (!client.disabilityInfo) continue;

        const clientName = `${client.lastName} ${client.firstName}`;

        // 手帳有効期限チェック
        if (client.disabilityInfo.handbookExpiryDate) {
          const daysUntilExpiry = Math.ceil(
            (client.disabilityInfo.handbookExpiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
          );

          if (daysUntilExpiry >= 0 && daysUntilExpiry <= daysAhead) {
            alerts.push({
              clientId: client.id,
              clientName,
              alertType: 'handbook',
              expiryDate: client.disabilityInfo.handbookExpiryDate,
              daysUntilExpiry,
              severity: daysUntilExpiry <= 30 ? 'critical' : daysUntilExpiry <= 60 ? 'warning' : 'info'
            });
          }
        }

        // 支援区分有効期限チェック
        if (client.disabilityInfo.supportLevelExpiryDate) {
          const daysUntilExpiry = Math.ceil(
            (client.disabilityInfo.supportLevelExpiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
          );

          if (daysUntilExpiry >= 0 && daysUntilExpiry <= daysAhead) {
            alerts.push({
              clientId: client.id,
              clientName,
              alertType: 'supportLevel',
              expiryDate: client.disabilityInfo.supportLevelExpiryDate,
              daysUntilExpiry,
              severity: daysUntilExpiry <= 30 ? 'critical' : daysUntilExpiry <= 60 ? 'warning' : 'info'
            });
          }
        }
      }

      // 期限が近い順にソート
      alerts.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);

      // アラートをキャッシュ（短時間）
      await redisService.setex(cacheKey, 300, JSON.stringify(alerts)); // 5分

      logger.info('Expiry alerts calculated and cached', {
        daysAhead,
        alertCount: alerts.length,
        criticalCount: alerts.filter(a => a.severity === 'critical').length
      });

      return alerts;
    } catch (error) {
      logger.error('Failed to get expiry alerts', { error, daysAhead });
      throw error;
    }
  }

  /**
   * クライアント作成（最適化版）
   */
  async createClientOptimized(data: any): Promise<Client & { disabilityInfo?: DisabilityInfo | null }> {
    try {
      // クライアントコードを効率的に生成
      const clientCode = await this.generateClientCodeOptimized();

      const result = await this.prisma.$transaction(async (tx) => {
        // クライアント基本情報を作成
        const client = await tx.client.create({
          data: {
            clientCode,
            firstName: data.firstName,
            lastName: data.lastName,
            firstNameKana: data.firstNameKana || null,
            lastNameKana: data.lastNameKana || null,
            birthDate: data.birthDate,
            gender: data.gender,
            address: data.address || null,
            phone: data.phone || null,
            emergencyContact: data.emergencyContact || null,
            guardianName: data.guardianName || null,
            guardianRelation: data.guardianRelation || null,
            guardianPhone: data.guardianPhone || null
          }
        });

        // 障害情報を作成
        let disabilityInfo: DisabilityInfo | undefined;
        if (data.disabilityInfo) {
          disabilityInfo = await tx.disabilityInfo.create({
            data: {
              clientId: client.id,
              ...data.disabilityInfo
            }
          });
        }

        return { ...client, disabilityInfo };
      });

      // 統計キャッシュを無効化
      await this.invalidateStatsCache();

      logger.info('Optimized client creation completed', {
        clientId: result.id,
        clientCode: result.clientCode
      });

      return result;
    } catch (error) {
      logger.error('Optimized client creation failed', { error, data });
      throw error;
    }
  }

  /**
   * 最適化されたWHERE条件構築
   */
  private buildOptimizedWhereClause(criteria: {
    name?: string;
    handbookType?: HandbookType;
    supportLevel?: number;
    ageMin?: number;
    ageMax?: number;
    districtId?: string;
  }): Prisma.ClientWhereInput {
    const where: Prisma.ClientWhereInput = {};

    // 名前検索（インデックス活用）
    if (criteria.name && criteria.name.trim()) {
      const searchTerm = criteria.name.trim();
      where.OR = [
        { firstName: { contains: searchTerm, mode: 'insensitive' } },
        { lastName: { contains: searchTerm, mode: 'insensitive' } },
        { firstNameKana: { contains: searchTerm, mode: 'insensitive' } },
        { lastNameKana: { contains: searchTerm, mode: 'insensitive' } }
      ];
    }

    // 障害情報による絞り込み（インデックス活用）
    if (criteria.handbookType || criteria.supportLevel !== undefined) {
      where.disabilityInfo = {};
      if (criteria.handbookType) {
        where.disabilityInfo.handbookType = criteria.handbookType;
      }
      if (criteria.supportLevel !== undefined) {
        where.disabilityInfo.supportLevel = criteria.supportLevel;
      }
    }

    // 年齢による絞り込み（生年月日インデックス活用）
    if (criteria.ageMin !== undefined || criteria.ageMax !== undefined) {
      const today = new Date();
      const birthDateConditions: any = {};

      if (criteria.ageMax !== undefined) {
        const minBirthDate = new Date(today.getFullYear() - criteria.ageMax - 1, today.getMonth(), today.getDate());
        birthDateConditions.gte = minBirthDate;
      }

      if (criteria.ageMin !== undefined) {
        const maxBirthDate = new Date(today.getFullYear() - criteria.ageMin, today.getMonth(), today.getDate());
        birthDateConditions.lte = maxBirthDate;
      }

      where.birthDate = birthDateConditions;
    }

    return where;
  }

  /**
   * 最適化されたソート条件構築
   */
  private buildOptimizedOrderBy(sortBy: string, sortOrder: string): Prisma.ClientOrderByWithRelationInput {
    const orderBy: Prisma.ClientOrderByWithRelationInput = {};

    switch (sortBy) {
      case 'name':
        orderBy.lastName = sortOrder as 'asc' | 'desc';
        break;
      case 'birthDate':
        orderBy.birthDate = sortOrder as 'asc' | 'desc';
        break;
      case 'createdAt':
        orderBy.createdAt = sortOrder as 'asc' | 'desc';
        break;
      case 'updatedAt':
        orderBy.updatedAt = sortOrder as 'asc' | 'desc';
        break;
      default:
        orderBy.createdAt = 'desc';
    }

    return orderBy;
  }

  /**
   * 効率的なクライアントコード生成
   */
  private async generateClientCodeOptimized(): Promise<string> {
    const today = new Date();
    const datePrefix = today.toISOString().slice(0, 10).replace(/-/g, '');

    // Redisでカウンターを管理（原子的操作）
    const counterKey = `client_counter:${datePrefix}`;
    const counter = await redisService.incr(counterKey);
    
    // カウンターの有効期限を設定（翌日まで）
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    const ttl = Math.floor((tomorrow.getTime() - Date.now()) / 1000);
    await redisService.expire(counterKey, ttl);

    return `${datePrefix}${String(counter).padStart(3, '0')}`;
  }

  /**
   * 検索キャッシュを無効化
   */
  private async invalidateSearchCache(): Promise<void> {
    try {
      const keys = await redisService.keys('search:clients:*');
      if (keys.length > 0) {
        await redisService.del(...keys);
        logger.debug('Search cache invalidated', { keyCount: keys.length });
      }
    } catch (error) {
      logger.warn('Failed to invalidate search cache', { error });
    }
  }

  /**
   * 統計キャッシュを無効化
   */
  private async invalidateStatsCache(): Promise<void> {
    try {
      const keys = await redisService.keys('stats:*');
      if (keys.length > 0) {
        await redisService.del(...keys);
        logger.debug('Stats cache invalidated', { keyCount: keys.length });
      }
    } catch (error) {
      logger.warn('Failed to invalidate stats cache', { error });
    }
  }

  /**
   * 配列をチャンクに分割
   */
  private chunkArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }

  /**
   * 年齢計算
   */
  private calculateAge(birthDate: Date): number {
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    
    return age;
  }
}

export const optimizedClientService = new OptimizedClientService();
export default OptimizedClientService;