/**
 * Performance monitoring service
 * 北九州市障害者支援システム パフォーマンス監視サービス
 */

import { logger } from '../utils/logger';
import { redisService } from './redis.service';
import { performanceConfig } from '../config/performance';
import { getConnectionPoolHealth, PoolHealthStatus } from '../config/connection-pools';

export interface PerformanceMetrics {
  timestamp: Date;
  cpu: {
    usage: number;
    loadAverage: number[];
  };
  memory: {
    used: number;
    total: number;
    percentage: number;
    heapUsed: number;
    heapTotal: number;
  };
  database: {
    connectionPools: PoolHealthStatus;
    queryMetrics: {
      averageResponseTime: number;
      slowQueries: number;
      totalQueries: number;
    };
  };
  cache: {
    hitRate: number;
    memoryUsage: number;
    operations: {
      gets: number;
      sets: number;
      deletes: number;
    };
  };
  api: {
    requestsPerMinute: number;
    averageResponseTime: number;
    errorRate: number;
    activeConnections: number;
  };
}

export interface SlowOperation {
  id: string;
  type: 'query' | 'api' | 'cache' | 'file';
  operation: string;
  duration: number;
  timestamp: Date;
  metadata?: any;
}

class PerformanceMonitorService {
  private metrics: PerformanceMetrics[] = [];
  private slowOperations: SlowOperation[] = [];
  private queryMetrics: Map<string, { totalTime: number; count: number; slowCount: number }> = new Map();
  private apiMetrics: Map<string, { totalTime: number; count: number; errors: number }> = new Map();
  private cacheOperations = { gets: 0, sets: 0, deletes: 0, hits: 0, misses: 0 };
  private isMonitoring = false;
  private monitoringInterval?: NodeJS.Timeout;

  constructor() {
    if (performanceConfig.monitoring.collectMetrics) {
      this.startMonitoring();
    }
  }

  /**
   * Start performance monitoring
   */
  startMonitoring(): void {
    if (this.isMonitoring) {
      return;
    }

    this.isMonitoring = true;
    this.monitoringInterval = setInterval(
      () => this.collectMetrics(),
      performanceConfig.monitoring.metricsInterval
    );

    logger.info('Performance monitoring started', {
      interval: performanceConfig.monitoring.metricsInterval,
      collectMetrics: performanceConfig.monitoring.collectMetrics
    });
  }

  /**
   * Stop performance monitoring
   */
  stopMonitoring(): void {
    if (!this.isMonitoring) {
      return;
    }

    this.isMonitoring = false;
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = undefined;
    }

    logger.info('Performance monitoring stopped');
  }

  /**
   * Record database query performance
   */
  recordQueryPerformance(query: string, duration: number, isError: boolean = false): void {
    const queryKey = this.normalizeQuery(query);
    
    if (!this.queryMetrics.has(queryKey)) {
      this.queryMetrics.set(queryKey, { totalTime: 0, count: 0, slowCount: 0 });
    }

    const metrics = this.queryMetrics.get(queryKey)!;
    metrics.totalTime += duration;
    metrics.count++;

    // Record slow queries
    if (duration > performanceConfig.database.slowQueryThreshold) {
      metrics.slowCount++;
      
      if (performanceConfig.monitoring.logSlowOperations) {
        this.recordSlowOperation({
          id: `query-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          type: 'query',
          operation: queryKey,
          duration,
          timestamp: new Date(),
          metadata: { isError, fullQuery: query.substring(0, 200) }
        });
      }
    }
  }

  /**
   * Record API request performance
   */
  recordApiPerformance(endpoint: string, method: string, duration: number, statusCode: number): void {
    const apiKey = `${method} ${endpoint}`;
    
    if (!this.apiMetrics.has(apiKey)) {
      this.apiMetrics.set(apiKey, { totalTime: 0, count: 0, errors: 0 });
    }

    const metrics = this.apiMetrics.get(apiKey)!;
    metrics.totalTime += duration;
    metrics.count++;

    if (statusCode >= 400) {
      metrics.errors++;
    }

    // Record slow API calls
    if (duration > performanceConfig.monitoring.slowOperationThreshold) {
      if (performanceConfig.monitoring.logSlowOperations) {
        this.recordSlowOperation({
          id: `api-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          type: 'api',
          operation: apiKey,
          duration,
          timestamp: new Date(),
          metadata: { statusCode, endpoint, method }
        });
      }
    }
  }

  /**
   * Record cache operation
   */
  recordCacheOperation(operation: 'get' | 'set' | 'delete', isHit?: boolean): void {
    switch (operation) {
      case 'get':
        this.cacheOperations.gets++;
        if (isHit !== undefined) {
          if (isHit) {
            this.cacheOperations.hits++;
          } else {
            this.cacheOperations.misses++;
          }
        }
        break;
      case 'set':
        this.cacheOperations.sets++;
        break;
      case 'delete':
        this.cacheOperations.deletes++;
        break;
    }
  }

  /**
   * Get current performance metrics
   */
  async getCurrentMetrics(): Promise<PerformanceMetrics> {
    const memoryUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    const loadAverage = process.platform !== 'win32' ? require('os').loadavg() : [0, 0, 0];

    // Calculate CPU usage percentage (simplified)
    const cpuPercent = process.platform !== 'win32' 
      ? (cpuUsage.user + cpuUsage.system) / 1000000 // Convert microseconds to seconds
      : 0;

    // Get database connection pool health
    const connectionPools = await getConnectionPoolHealth();

    // Calculate query metrics
    let totalQueries = 0;
    let totalQueryTime = 0;
    let slowQueries = 0;

    this.queryMetrics.forEach(metrics => {
      totalQueries += metrics.count;
      totalQueryTime += metrics.totalTime;
      slowQueries += metrics.slowCount;
    });

    const averageQueryTime = totalQueries > 0 ? totalQueryTime / totalQueries : 0;

    // Calculate API metrics
    let totalApiRequests = 0;
    let totalApiTime = 0;
    let totalApiErrors = 0;

    this.apiMetrics.forEach(metrics => {
      totalApiRequests += metrics.count;
      totalApiTime += metrics.totalTime;
      totalApiErrors += metrics.errors;
    });

    const averageApiTime = totalApiRequests > 0 ? totalApiTime / totalApiRequests : 0;
    const errorRate = totalApiRequests > 0 ? (totalApiErrors / totalApiRequests) * 100 : 0;

    // Calculate cache hit rate
    const totalCacheGets = this.cacheOperations.hits + this.cacheOperations.misses;
    const cacheHitRate = totalCacheGets > 0 ? (this.cacheOperations.hits / totalCacheGets) * 100 : 0;

    // Get Redis memory usage
    let cacheMemoryUsage = 0;
    try {
      const redisInfo = await redisService.info('memory');
      const memoryMatch = redisInfo.match(/used_memory:(\d+)/);
      if (memoryMatch) {
        cacheMemoryUsage = parseInt(memoryMatch[1]);
      }
    } catch (error) {
      logger.warn('Failed to get Redis memory usage', { error });
    }

    return {
      timestamp: new Date(),
      cpu: {
        usage: cpuPercent,
        loadAverage
      },
      memory: {
        used: memoryUsage.rss,
        total: require('os').totalmem(),
        percentage: (memoryUsage.rss / require('os').totalmem()) * 100,
        heapUsed: memoryUsage.heapUsed,
        heapTotal: memoryUsage.heapTotal
      },
      database: {
        connectionPools,
        queryMetrics: {
          averageResponseTime: averageQueryTime,
          slowQueries,
          totalQueries
        }
      },
      cache: {
        hitRate: cacheHitRate,
        memoryUsage: cacheMemoryUsage,
        operations: { ...this.cacheOperations }
      },
      api: {
        requestsPerMinute: totalApiRequests, // This would need time-based calculation
        averageResponseTime: averageApiTime,
        errorRate,
        activeConnections: 0 // This would need to be tracked separately
      }
    };
  }

  /**
   * Get performance summary
   */
  async getPerformanceSummary(timeRange: 'hour' | 'day' | 'week' = 'hour'): Promise<{
    summary: {
      averageResponseTime: number;
      totalRequests: number;
      errorRate: number;
      cacheHitRate: number;
      slowOperationsCount: number;
    };
    trends: {
      responseTime: number[];
      memoryUsage: number[];
      cacheHitRate: number[];
    };
    topSlowOperations: SlowOperation[];
  }> {
    const currentMetrics = await this.getCurrentMetrics();
    
    // Calculate time range
    const now = new Date();
    const timeRangeMs = timeRange === 'hour' ? 60 * 60 * 1000 
      : timeRange === 'day' ? 24 * 60 * 60 * 1000 
      : 7 * 24 * 60 * 60 * 1000;
    const startTime = new Date(now.getTime() - timeRangeMs);

    // Filter metrics and slow operations by time range
    const recentMetrics = this.metrics.filter(m => m.timestamp >= startTime);
    const recentSlowOps = this.slowOperations.filter(op => op.timestamp >= startTime);

    // Calculate summary
    let totalRequests = 0;
    let totalErrors = 0;
    let totalResponseTime = 0;

    this.apiMetrics.forEach(metrics => {
      totalRequests += metrics.count;
      totalErrors += metrics.errors;
      totalResponseTime += metrics.totalTime;
    });

    const summary = {
      averageResponseTime: totalRequests > 0 ? totalResponseTime / totalRequests : 0,
      totalRequests,
      errorRate: totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0,
      cacheHitRate: currentMetrics.cache.hitRate,
      slowOperationsCount: recentSlowOps.length
    };

    // Calculate trends (simplified - would need more sophisticated implementation)
    const trends = {
      responseTime: recentMetrics.map(m => m.api.averageResponseTime),
      memoryUsage: recentMetrics.map(m => m.memory.percentage),
      cacheHitRate: recentMetrics.map(m => m.cache.hitRate)
    };

    // Get top slow operations
    const topSlowOperations = recentSlowOps
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 10);

    return {
      summary,
      trends,
      topSlowOperations
    };
  }

  /**
   * Get query performance statistics
   */
  getQueryPerformanceStats(): Array<{
    query: string;
    averageTime: number;
    totalExecutions: number;
    slowExecutions: number;
    slowPercentage: number;
  }> {
    const stats: Array<{
      query: string;
      averageTime: number;
      totalExecutions: number;
      slowExecutions: number;
      slowPercentage: number;
    }> = [];

    this.queryMetrics.forEach((metrics, query) => {
      stats.push({
        query,
        averageTime: metrics.totalTime / metrics.count,
        totalExecutions: metrics.count,
        slowExecutions: metrics.slowCount,
        slowPercentage: (metrics.slowCount / metrics.count) * 100
      });
    });

    return stats.sort((a, b) => b.averageTime - a.averageTime);
  }

  /**
   * Reset performance metrics
   */
  resetMetrics(): void {
    this.metrics = [];
    this.slowOperations = [];
    this.queryMetrics.clear();
    this.apiMetrics.clear();
    this.cacheOperations = { gets: 0, sets: 0, deletes: 0, hits: 0, misses: 0 };
    
    logger.info('Performance metrics reset');
  }

  /**
   * Export performance data
   */
  exportPerformanceData(): {
    metrics: PerformanceMetrics[];
    slowOperations: SlowOperation[];
    queryStats: ReturnType<typeof this.getQueryPerformanceStats>;
  } {
    return {
      metrics: [...this.metrics],
      slowOperations: [...this.slowOperations],
      queryStats: this.getQueryPerformanceStats()
    };
  }

  /**
   * Private methods
   */

  private async collectMetrics(): Promise<void> {
    try {
      const metrics = await this.getCurrentMetrics();
      this.metrics.push(metrics);

      // Keep only recent metrics (last 24 hours)
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      this.metrics = this.metrics.filter(m => m.timestamp >= oneDayAgo);

      // Log performance warnings
      if (metrics.memory.percentage > 80) {
        logger.warn('High memory usage detected', {
          percentage: metrics.memory.percentage,
          used: metrics.memory.used,
          total: metrics.memory.total
        });
      }

      if (metrics.api.errorRate > 5) {
        logger.warn('High API error rate detected', {
          errorRate: metrics.api.errorRate,
          averageResponseTime: metrics.api.averageResponseTime
        });
      }

      if (metrics.cache.hitRate < 70) {
        logger.warn('Low cache hit rate detected', {
          hitRate: metrics.cache.hitRate,
          operations: metrics.cache.operations
        });
      }

    } catch (error) {
      logger.error('Failed to collect performance metrics', { error });
    }
  }

  private recordSlowOperation(operation: SlowOperation): void {
    this.slowOperations.push(operation);

    // Keep only recent slow operations (last 24 hours)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    this.slowOperations = this.slowOperations.filter(op => op.timestamp >= oneDayAgo);

    logger.warn('Slow operation detected', {
      type: operation.type,
      operation: operation.operation,
      duration: operation.duration,
      metadata: operation.metadata
    });
  }

  private normalizeQuery(query: string): string {
    // Normalize query by removing parameters and extra whitespace
    return query
      .replace(/\$\w+/g, '$param') // Replace parameters
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim()
      .substring(0, 100); // Limit length
  }
}

export const performanceMonitorService = new PerformanceMonitorService();
export default PerformanceMonitorService;