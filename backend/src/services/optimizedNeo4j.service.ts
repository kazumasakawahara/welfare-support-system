import neo4j, { Driver, Session, Result, Record } from 'neo4j-driver';
import { config } from '../config/database';
import { logger } from '../utils/logger';
import { redisService } from './redis.service';

/**
 * パフォーマンス最適化されたNeo4jサービス
 * 
 * 最適化機能:
 * - クエリ結果キャッシュ
 * - 接続プール最適化
 * - バッチクエリ処理
 * - インデックス活用
 * - クエリプランニング
 */

export interface OptimizedGraphNode {
  id: string;
  labels: string[];
  properties: { [key: string]: any };
}

export interface OptimizedGraphRelationship {
  id: string;
  type: string;
  startNodeId: string;
  endNodeId: string;
  properties: { [key: string]: any };
}

export interface CachedSupportNetwork {
  nodes: OptimizedGraphNode[];
  relationships: OptimizedGraphRelationship[];
  metadata: {
    totalNodes: number;
    totalRelationships: number;
    centerNodeId: string;
    generatedAt: Date;
    queryTime: number;
  };
}

export interface QueryPerformanceMetrics {
  queryTime: number;
  resultCount: number;
  fromCache: boolean;
  cacheHitRate?: number;
}

class OptimizedNeo4jService {
  private driver: Driver;
  private readonly CACHE_TTL = 600; // 10分
  private readonly NETWORK_CACHE_TTL = 300; // 5分
  private readonly STATS_CACHE_TTL = 1800; // 30分
  private queryMetrics: Map<string, QueryPerformanceMetrics[]> = new Map();

  constructor() {
    this.driver = neo4j.driver(
      config.neo4j.uri,
      neo4j.auth.basic(config.neo4j.user, config.neo4j.password),
      {
        disableLosslessIntegers: true,
        maxConnectionLifetime: 30 * 60 * 1000, // 30分
        maxConnectionPoolSize: 50, // 接続プール拡大
        connectionAcquisitionTimeout: 60 * 1000, // 60秒
        connectionLivenessCheckTimeout: 10 * 1000, // 10秒
        maxTransactionRetryTime: 30 * 1000, // 30秒
        // パフォーマンス最適化設定
        encrypted: false, // 開発環境では暗号化を無効化
        trust: 'TRUST_ALL_CERTIFICATES'
      }
    );
  }

  /**
   * 最適化されたクエリ実行（キャッシュ付き）
   */
  async executeOptimizedQuery(
    query: string, 
    parameters: { [key: string]: any } = {},
    cacheKey?: string,
    cacheTTL: number = this.CACHE_TTL
  ): Promise<{
    records: Record[];
    summary: any;
    metrics: QueryPerformanceMetrics;
  }> {
    const startTime = Date.now();
    const finalCacheKey = cacheKey || this.generateCacheKey(query, parameters);

    try {
      // キャッシュから取得を試行
      if (cacheKey) {
        const cached = await redisService.get(finalCacheKey);
        if (cached) {
          const cachedResult = JSON.parse(cached);
          const metrics: QueryPerformanceMetrics = {
            queryTime: Date.now() - startTime,
            resultCount: cachedResult.records.length,
            fromCache: true
          };

          logger.debug('Neo4j query result retrieved from cache', {
            cacheKey: finalCacheKey,
            resultCount: cachedResult.records.length
          });

          return {
            records: cachedResult.records,
            summary: cachedResult.summary,
            metrics
          };
        }
      }

      // データベースから実行
      const session = this.getOptimizedSession();
      try {
        const result = await session.run(query, parameters);
        const queryTime = Date.now() - startTime;

        const response = {
          records: result.records,
          summary: result.summary
        };

        // 結果をキャッシュ
        if (cacheKey && result.records.length > 0) {
          await redisService.setex(finalCacheKey, cacheTTL, JSON.stringify(response));
        }

        const metrics: QueryPerformanceMetrics = {
          queryTime,
          resultCount: result.records.length,
          fromCache: false
        };

        // メトリクスを記録
        this.recordQueryMetrics(query, metrics);

        logger.debug('Neo4j query executed', {
          query: query.substring(0, 100),
          queryTime,
          resultCount: result.records.length,
          fromCache: false
        });

        return {
          records: result.records,
          summary: result.summary,
          metrics
        };
      } finally {
        await session.close();
      }
    } catch (error) {
      logger.error('Optimized Neo4j query failed', {
        error,
        query: query.substring(0, 200),
        parameters
      });
      throw error;
    }
  }

  /**
   * 最適化された支援ネットワーク取得
   */
  async getSupportNetworkOptimized(clientId: string): Promise<CachedSupportNetwork> {
    const cacheKey = `network:${clientId}`;
    const startTime = Date.now();

    try {
      // キャッシュから取得
      const cached = await redisService.get(cacheKey);
      if (cached) {
        const network = JSON.parse(cached) as CachedSupportNetwork;
        logger.debug('Support network retrieved from cache', { clientId });
        return network;
      }

      // 最適化されたクエリ（インデックス活用）
      const optimizedQuery = `
        MATCH (c:Client {id: $clientId})
        OPTIONAL MATCH path1 = (c)-[r1:USES_SERVICE]->(s:Service)
        OPTIONAL MATCH path2 = (c)<-[r2:SUPPORTS]-(sup:Supporter)
        OPTIONAL MATCH path3 = (c)<-[r3:MANAGES]-(g:Government)
        OPTIONAL MATCH path4 = (sup)-[r4:WORKS_AT]->(f:Facility)
        OPTIONAL MATCH path5 = (f)-[r5:PROVIDES_SERVICE]->(s)
        OPTIONAL MATCH path6 = (f)-[r6:COORDINATES_WITH]->(g)
        
        WITH c,
             collect(DISTINCT s) as services,
             collect(DISTINCT sup) as supporters,
             collect(DISTINCT g) as governments,
             collect(DISTINCT f) as facilities,
             collect(DISTINCT r1) as serviceRels,
             collect(DISTINCT r2) as supportRels,
             collect(DISTINCT r3) as manageRels,
             collect(DISTINCT r4) as workRels,
             collect(DISTINCT r5) as provideRels,
             collect(DISTINCT r6) as coordRels
        
        RETURN c, services, supporters, governments, facilities,
               serviceRels, supportRels, manageRels, workRels, provideRels, coordRels
      `;

      const result = await this.executeOptimizedQuery(optimizedQuery, { clientId });
      
      if (result.records.length === 0) {
        throw new Error(`Client with id ${clientId} not found`);
      }

      const record = result.records[0];
      const nodes: OptimizedGraphNode[] = [];
      const relationships: OptimizedGraphRelationship[] = [];

      // ノードを処理
      const client = record.get('c');
      nodes.push(this.convertNodeToOptimizedGraphNode(client));

      ['services', 'supporters', 'governments', 'facilities'].forEach(nodeType => {
        const nodeList = record.get(nodeType);
        nodeList.forEach((node: any) => {
          if (node) {
            nodes.push(this.convertNodeToOptimizedGraphNode(node));
          }
        });
      });

      // リレーションシップを処理
      ['serviceRels', 'supportRels', 'manageRels', 'workRels', 'provideRels', 'coordRels'].forEach(relType => {
        const relList = record.get(relType);
        relList.forEach((rel: any) => {
          if (rel) {
            relationships.push(this.convertRelationshipToOptimizedGraphRelationship(rel));
          }
        });
      });

      const network: CachedSupportNetwork = {
        nodes,
        relationships,
        metadata: {
          totalNodes: nodes.length,
          totalRelationships: relationships.length,
          centerNodeId: clientId,
          generatedAt: new Date(),
          queryTime: Date.now() - startTime
        }
      };

      // ネットワークをキャッシュ
      await redisService.setex(cacheKey, this.NETWORK_CACHE_TTL, JSON.stringify(network));

      logger.info('Support network generated and cached', {
        clientId,
        nodeCount: nodes.length,
        relationshipCount: relationships.length,
        queryTime: network.metadata.queryTime
      });

      return network;
    } catch (error) {
      logger.error('Failed to get optimized support network', { error, clientId });
      throw error;
    }
  }

  /**
   * バッチでクライアントを作成/更新
   */
  async batchUpsertClientsOptimized(
    clients: Array<{
      id: string;
      clientCode: string;
      name: string;
      birthDate: string;
      gender: string;
      district: string;
      handbookType?: string;
      handbookGrade?: string;
      supportLevel?: number;
      address?: string;
      emergencyContact?: string;
    }>,
    batchSize: number = 100
  ): Promise<{
    processed: number;
    failed: number;
    errors: string[];
  }> {
    const result = {
      processed: 0,
      failed: 0,
      errors: [] as string[]
    };

    const batches = this.chunkArray(clients, batchSize);

    for (const batch of batches) {
      try {
        const query = `
          UNWIND $clients as clientData
          MERGE (c:Client {id: clientData.id})
          SET c.clientCode = clientData.clientCode,
              c.name = clientData.name,
              c.birthDate = date(clientData.birthDate),
              c.gender = clientData.gender,
              c.district = clientData.district,
              c.handbookType = clientData.handbookType,
              c.handbookGrade = clientData.handbookGrade,
              c.supportLevel = clientData.supportLevel,
              c.address = clientData.address,
              c.emergencyContact = clientData.emergencyContact,
              c.updatedAt = datetime()
          RETURN count(c) as processed
        `;

        const batchResult = await this.executeOptimizedQuery(query, { clients: batch });
        const processedCount = batchResult.records[0]?.get('processed')?.toNumber() || 0;
        result.processed += processedCount;

        logger.debug('Batch upsert completed', {
          batchSize: batch.length,
          processed: processedCount
        });
      } catch (error) {
        result.failed += batch.length;
        result.errors.push(`Batch failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        logger.error('Batch upsert failed', { error, batchSize: batch.length });
      }
    }

    // 関連キャッシュを無効化
    await this.invalidateNetworkCaches();

    logger.info('Batch client upsert completed', {
      totalClients: clients.length,
      processed: result.processed,
      failed: result.failed
    });

    return result;
  }

  /**
   * 最適化されたクライアント検索
   */
  async searchClientsOptimized(searchCriteria: {
    name?: string;
    district?: string;
    handbookType?: string;
    supportLevel?: number;
    limit?: number;
  }): Promise<{
    clients: OptimizedGraphNode[];
    metrics: QueryPerformanceMetrics;
  }> {
    const { name, district, handbookType, supportLevel, limit = 50 } = searchCriteria;
    const cacheKey = `search:neo4j:${JSON.stringify(searchCriteria)}`;

    // 最適化されたクエリ（インデックス活用）
    let whereConditions: string[] = [];
    const parameters: { [key: string]: any } = { limit };

    if (name) {
      whereConditions.push('c.name CONTAINS $name');
      parameters.name = name;
    }

    if (district) {
      whereConditions.push('c.district = $district');
      parameters.district = district;
    }

    if (handbookType) {
      whereConditions.push('c.handbookType = $handbookType');
      parameters.handbookType = handbookType;
    }

    if (supportLevel) {
      whereConditions.push('c.supportLevel = $supportLevel');
      parameters.supportLevel = supportLevel;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
    
    const optimizedQuery = `
      MATCH (c:Client)
      ${whereClause}
      RETURN c
      ORDER BY c.name
      LIMIT $limit
    `;

    const result = await this.executeOptimizedQuery(optimizedQuery, parameters, cacheKey, 300);
    const clients = result.records.map(record => this.convertNodeToOptimizedGraphNode(record.get('c')));

    return {
      clients,
      metrics: result.metrics
    };
  }

  /**
   * 統計情報を最適化して取得
   */
  async getDatabaseStatsOptimized(): Promise<{
    nodeCount: number;
    relationshipCount: number;
    labelCounts: { [key: string]: number };
    relationshipTypeCounts: { [key: string]: number };
    metrics: QueryPerformanceMetrics;
    fromCache: boolean;
  }> {
    const cacheKey = 'stats:neo4j:database';

    try {
      // キャッシュから取得
      const cached = await redisService.get(cacheKey);
      if (cached) {
        const stats = JSON.parse(cached);
        logger.debug('Database stats retrieved from cache');
        return { ...stats, fromCache: true };
      }

      const startTime = Date.now();

      // 並列でカウントを取得
      const [nodeCountResult, relationshipCountResult] = await Promise.all([
        this.executeOptimizedQuery('MATCH (n) RETURN count(n) as nodeCount'),
        this.executeOptimizedQuery('MATCH ()-[r]->() RETURN count(r) as relationshipCount')
      ]);

      const nodeCount = nodeCountResult.records[0]?.get('nodeCount')?.toNumber() || 0;
      const relationshipCount = relationshipCountResult.records[0]?.get('relationshipCount')?.toNumber() || 0;

      // ラベル別カウント（最適化）
      const labelCountsResult = await this.executeOptimizedQuery(`
        MATCH (n)
        RETURN labels(n)[0] as label, count(n) as count
        ORDER BY count DESC
      `);

      const labelCounts: { [key: string]: number } = {};
      labelCountsResult.records.forEach(record => {
        const label = record.get('label');
        const count = record.get('count').toNumber();
        if (label) {
          labelCounts[label] = count;
        }
      });

      // リレーションシップタイプ別カウント（最適化）
      const relationshipTypeCountsResult = await this.executeOptimizedQuery(`
        MATCH ()-[r]->()
        RETURN type(r) as relationshipType, count(r) as count
        ORDER BY count DESC
      `);

      const relationshipTypeCounts: { [key: string]: number } = {};
      relationshipTypeCountsResult.records.forEach(record => {
        const relType = record.get('relationshipType');
        const count = record.get('count').toNumber();
        relationshipTypeCounts[relType] = count;
      });

      const queryTime = Date.now() - startTime;
      const metrics: QueryPerformanceMetrics = {
        queryTime,
        resultCount: nodeCount + relationshipCount,
        fromCache: false
      };

      const stats = {
        nodeCount,
        relationshipCount,
        labelCounts,
        relationshipTypeCounts,
        metrics,
        fromCache: false
      };

      // 統計をキャッシュ
      await redisService.setex(cacheKey, this.STATS_CACHE_TTL, JSON.stringify(stats));

      logger.info('Database stats calculated and cached', {
        nodeCount,
        relationshipCount,
        queryTime
      });

      return stats;
    } catch (error) {
      logger.error('Failed to get optimized database stats', { error });
      throw error;
    }
  }

  /**
   * 最適化されたセッション取得
   */
  private getOptimizedSession(): Session {
    return this.driver.session({
      defaultAccessMode: neo4j.session.READ,
      bookmarks: [], // ブックマークを無効化してパフォーマンス向上
      database: 'neo4j'
    });
  }

  /**
   * キャッシュキー生成
   */
  private generateCacheKey(query: string, parameters: { [key: string]: any }): string {
    const queryHash = Buffer.from(query).toString('base64').substring(0, 20);
    const paramHash = Buffer.from(JSON.stringify(parameters)).toString('base64').substring(0, 20);
    return `neo4j:${queryHash}:${paramHash}`;
  }

  /**
   * ノードを最適化されたGraphNodeに変換
   */
  private convertNodeToOptimizedGraphNode(node: any): OptimizedGraphNode {
    return {
      id: node.properties.id,
      labels: node.labels,
      properties: node.properties
    };
  }

  /**
   * リレーションシップを最適化されたGraphRelationshipに変換
   */
  private convertRelationshipToOptimizedGraphRelationship(relationship: any): OptimizedGraphRelationship {
    return {
      id: relationship.identity.toString(),
      type: relationship.type,
      startNodeId: relationship.start.toString(),
      endNodeId: relationship.end.toString(),
      properties: relationship.properties
    };
  }

  /**
   * クエリメトリクスを記録
   */
  private recordQueryMetrics(query: string, metrics: QueryPerformanceMetrics): void {
    const queryKey = query.substring(0, 50);
    if (!this.queryMetrics.has(queryKey)) {
      this.queryMetrics.set(queryKey, []);
    }
    
    const queryMetricsList = this.queryMetrics.get(queryKey)!;
    queryMetricsList.push(metrics);
    
    // 最新の100件のみ保持
    if (queryMetricsList.length > 100) {
      queryMetricsList.shift();
    }
  }

  /**
   * ネットワークキャッシュを無効化
   */
  private async invalidateNetworkCaches(): Promise<void> {
    try {
      const keys = await redisService.keys('network:*');
      if (keys.length > 0) {
        await redisService.del(...keys);
        logger.debug('Network caches invalidated', { keyCount: keys.length });
      }
    } catch (error) {
      logger.warn('Failed to invalidate network caches', { error });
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
   * クエリパフォーマンス統計を取得
   */
  getQueryPerformanceStats(): { [query: string]: {
    averageTime: number;
    totalQueries: number;
    cacheHitRate: number;
  } } {
    const stats: { [query: string]: {
      averageTime: number;
      totalQueries: number;
      cacheHitRate: number;
    } } = {};

    this.queryMetrics.forEach((metrics, query) => {
      const totalTime = metrics.reduce((sum, m) => sum + m.queryTime, 0);
      const cacheHits = metrics.filter(m => m.fromCache).length;
      
      stats[query] = {
        averageTime: totalTime / metrics.length,
        totalQueries: metrics.length,
        cacheHitRate: (cacheHits / metrics.length) * 100
      };
    });

    return stats;
  }

  /**
   * インデックスを最適化して作成
   */
  async createOptimizedIndexes(): Promise<void> {
    const session = this.getOptimizedSession();
    try {
      const indexes = [
        // 基本インデックス
        'CREATE INDEX client_id_index IF NOT EXISTS FOR (c:Client) ON (c.id)',
        'CREATE INDEX client_code_index IF NOT EXISTS FOR (c:Client) ON (c.clientCode)',
        'CREATE INDEX client_name_index IF NOT EXISTS FOR (c:Client) ON (c.name)',
        'CREATE INDEX client_district_index IF NOT EXISTS FOR (c:Client) ON (c.district)',
        
        // 複合インデックス（検索最適化）
        'CREATE INDEX client_handbook_support_index IF NOT EXISTS FOR (c:Client) ON (c.handbookType, c.supportLevel)',
        'CREATE INDEX client_district_handbook_index IF NOT EXISTS FOR (c:Client) ON (c.district, c.handbookType)',
        
        // その他のエンティティ
        'CREATE INDEX supporter_id_index IF NOT EXISTS FOR (s:Supporter) ON (s.id)',
        'CREATE INDEX facility_id_index IF NOT EXISTS FOR (f:Facility) ON (f.id)',
        'CREATE INDEX facility_district_index IF NOT EXISTS FOR (f:Facility) ON (f.district)',
        'CREATE INDEX service_id_index IF NOT EXISTS FOR (s:Service) ON (s.id)',
        'CREATE INDEX government_id_index IF NOT EXISTS FOR (g:Government) ON (g.id)',
        
        // フルテキスト検索インデックス
        'CREATE FULLTEXT INDEX client_fulltext_index IF NOT EXISTS FOR (c:Client) ON EACH [c.name, c.address]',
        'CREATE FULLTEXT INDEX facility_fulltext_index IF NOT EXISTS FOR (f:Facility) ON EACH [f.facilityName, f.address]'
      ];

      for (const indexQuery of indexes) {
        try {
          await session.run(indexQuery);
          logger.debug('Index created', { query: indexQuery });
        } catch (error) {
          // インデックスが既に存在する場合はスキップ
          if (!error.message?.includes('already exists')) {
            logger.warn('Failed to create index', { error, query: indexQuery });
          }
        }
      }
      
      logger.info('Optimized Neo4j indexes created successfully');
    } catch (error) {
      logger.error('Failed to create optimized Neo4j indexes', { error });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * データベース接続を閉じる
   */
  async close(): Promise<void> {
    try {
      await this.driver.close();
      logger.info('Optimized Neo4j service closed');
    } catch (error) {
      logger.error('Error closing optimized Neo4j service', { error });
      throw error;
    }
  }
}

export const optimizedNeo4jService = new OptimizedNeo4jService();
export default OptimizedNeo4jService;