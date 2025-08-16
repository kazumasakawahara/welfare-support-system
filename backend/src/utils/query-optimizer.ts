/**
 * Database query optimization utilities
 * 北九州市障害者支援システム クエリ最適化ユーティリティ
 */

import { logger } from './logger';
import { performanceConfig } from '../config/performance';
import { cacheService } from '../services/cache.service';

export interface QueryOptions {
  useCache?: boolean;
  cacheKey?: string;
  cacheTTL?: number;
  timeout?: number;
  batchSize?: number;
  useIndex?: boolean;
  indexHint?: string;
}

export interface QueryResult<T> {
  data: T;
  executionTime: number;
  fromCache: boolean;
  queryPlan?: any;
}

export interface BatchQueryOptions {
  batchSize: number;
  maxConcurrency: number;
  onProgress?: (processed: number, total: number) => void;
}

/**
 * Query optimizer class for database operations
 */
export class QueryOptimizer {
  /**
   * Execute optimized Neo4j query with caching and performance monitoring
   */
  async executeOptimizedNeo4jQuery<T>(
    queryFunction: () => Promise<T>,
    options: QueryOptions = {}
  ): Promise<QueryResult<T>> {
    const startTime = Date.now();
    const {
      useCache = true,
      cacheKey,
      cacheTTL = performanceConfig.cache.defaultTTL,
      timeout = performanceConfig.database.queryTimeout,
    } = options;

    // Try cache first if enabled and cache key provided
    if (useCache && cacheKey) {
      const cachedResult = await cacheService.get<T>(cacheKey);
      if (cachedResult !== null) {
        const executionTime = Date.now() - startTime;
        logger.debug('Query result served from cache', { 
          cacheKey, 
          executionTime 
        });
        
        return {
          data: cachedResult,
          executionTime,
          fromCache: true,
        };
      }
    }

    // Execute query with timeout
    const queryPromise = queryFunction();
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Query timeout')), timeout);
    });

    try {
      const data = await Promise.race([queryPromise, timeoutPromise]);
      const executionTime = Date.now() - startTime;

      // Cache result if enabled
      if (useCache && cacheKey) {
        await cacheService.set(cacheKey, data, { ttl: cacheTTL });
      }

      // Log slow queries
      if (executionTime > performanceConfig.database.slowQueryThreshold) {
        logger.warn('Slow query detected', {
          executionTime,
          cacheKey,
          threshold: performanceConfig.database.slowQueryThreshold,
        });
      }

      return {
        data,
        executionTime,
        fromCache: false,
      };
    } catch (error) {
      const executionTime = Date.now() - startTime;
      logger.error('Query execution failed', {
        error: error instanceof Error ? error.message : error,
        executionTime,
        cacheKey,
      });
      throw error;
    }
  }

  /**
   * Execute batch operations with optimized concurrency
   */
  async executeBatchOperation<T, R>(
    items: T[],
    operation: (item: T) => Promise<R>,
    options: BatchQueryOptions
  ): Promise<R[]> {
    const { batchSize, maxConcurrency, onProgress } = options;
    const results: R[] = [];
    let processed = 0;

    // Split items into batches
    const batches = this.chunkArray(items, batchSize);
    
    logger.info('Starting batch operation', {
      totalItems: items.length,
      batchCount: batches.length,
      batchSize,
      maxConcurrency,
    });

    // Process batches with controlled concurrency
    for (let i = 0; i < batches.length; i += maxConcurrency) {
      const currentBatches = batches.slice(i, i + maxConcurrency);
      
      const batchPromises = currentBatches.map(async (batch) => {
        const batchResults: R[] = [];
        
        for (const item of batch) {
          try {
            const result = await operation(item);
            batchResults.push(result);
            processed++;
            
            if (onProgress) {
              onProgress(processed, items.length);
            }
          } catch (error) {
            logger.error('Batch operation item failed', {
              item,
              error: error instanceof Error ? error.message : error,
            });
            throw error;
          }
        }
        
        return batchResults;
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults.flat());
    }

    logger.info('Batch operation completed', {
      totalItems: items.length,
      processedItems: processed,
      resultCount: results.length,
    });

    return results;
  }

  /**
   * Optimize Neo4j Cypher query with index hints
   */
  optimizeCypherQuery(query: string, options: QueryOptions = {}): string {
    let optimizedQuery = query;

    // Add index hints if specified
    if (options.useIndex && options.indexHint) {
      optimizedQuery = this.addIndexHint(optimizedQuery, options.indexHint);
    }

    // Add query timeout
    if (options.timeout) {
      optimizedQuery = `CALL apoc.cypher.runTimeboxed("${optimizedQuery.replace(/"/g, '\\"')}", {}, ${options.timeout}) YIELD value RETURN value`;
    }

    return optimizedQuery;
  }

  /**
   * Generate cache key for query results
   */
  generateCacheKey(baseKey: string, parameters: Record<string, any> = {}): string {
    const paramString = Object.keys(parameters)
      .sort()
      .map(key => `${key}:${JSON.stringify(parameters[key])}`)
      .join('|');
    
    return `${baseKey}:${this.hashString(paramString)}`;
  }

  /**
   * Analyze query performance and suggest optimizations
   */
  analyzeQueryPerformance(
    queryName: string,
    executionTime: number,
    resultSize: number,
    fromCache: boolean
  ): {
    isOptimal: boolean;
    suggestions: string[];
    metrics: {
      executionTime: number;
      resultSize: number;
      fromCache: boolean;
      performanceScore: number;
    };
  } {
    const suggestions: string[] = [];
    let performanceScore = 100;

    // Check execution time
    if (executionTime > performanceConfig.database.slowQueryThreshold) {
      suggestions.push('Query execution time is slow. Consider adding indexes or optimizing the query.');
      performanceScore -= 30;
    }

    // Check result size
    if (resultSize > 1000) {
      suggestions.push('Large result set detected. Consider implementing pagination.');
      performanceScore -= 20;
    }

    // Check cache usage
    if (!fromCache && resultSize > 10) {
      suggestions.push('Query result could benefit from caching.');
      performanceScore -= 15;
    }

    // Check if query is frequently executed
    const isOptimal = performanceScore >= 70;

    return {
      isOptimal,
      suggestions,
      metrics: {
        executionTime,
        resultSize,
        fromCache,
        performanceScore,
      },
    };
  }

  /**
   * Create optimized pagination query
   */
  createPaginatedQuery(
    baseQuery: string,
    page: number = 1,
    pageSize: number = performanceConfig.api.pagination.defaultPageSize
  ): {
    dataQuery: string;
    countQuery: string;
    offset: number;
    limit: number;
  } {
    const offset = (page - 1) * pageSize;
    const limit = Math.min(pageSize, performanceConfig.api.pagination.maxPageSize);

    // Create data query with pagination
    const dataQuery = `${baseQuery} SKIP ${offset} LIMIT ${limit}`;

    // Create count query
    const countQuery = baseQuery.replace(/RETURN.*$/i, 'RETURN count(*) as totalCount');

    return {
      dataQuery,
      countQuery,
      offset,
      limit,
    };
  }

  /**
   * Optimize query parameters for better performance
   */
  optimizeQueryParameters(parameters: Record<string, any>): Record<string, any> {
    const optimized: Record<string, any> = {};

    for (const [key, value] of Object.entries(parameters)) {
      // Convert strings to appropriate types for better index usage
      if (typeof value === 'string') {
        // Try to convert to number if it looks like a number
        const numValue = Number(value);
        if (!isNaN(numValue) && isFinite(numValue)) {
          optimized[key] = numValue;
        } else {
          optimized[key] = value;
        }
      } else {
        optimized[key] = value;
      }
    }

    return optimized;
  }

  // Private helper methods

  private chunkArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }

  private addIndexHint(query: string, indexHint: string): string {
    // Add USING INDEX hint to the query
    const usingClause = `USING INDEX ${indexHint}`;
    
    // Find the first MATCH clause and add the hint after it
    return query.replace(/MATCH\s+([^WHERE\s]+)/i, `MATCH $1 ${usingClause}`);
  }

  private hashString(str: string): string {
    let hash = 0;
    if (str.length === 0) return hash.toString();
    
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    return Math.abs(hash).toString(36);
  }
}

export const queryOptimizer = new QueryOptimizer();

/**
 * Decorator for automatic query optimization
 */
export function OptimizeQuery(options: QueryOptions = {}) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const cacheKey = options.cacheKey || 
        queryOptimizer.generateCacheKey(`${target.constructor.name}.${propertyName}`, args[0]);

      return queryOptimizer.executeOptimizedNeo4jQuery(
        () => method.apply(this, args),
        { ...options, cacheKey }
      );
    };

    return descriptor;
  };
}

export default QueryOptimizer;