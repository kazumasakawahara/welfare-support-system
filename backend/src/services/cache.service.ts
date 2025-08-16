/**
 * Cache service for performance optimization
 * 北九州市障害者支援システム キャッシュサービス
 */

import { redisClient } from '../config/database';
import { performanceConfig } from '../config/performance';
import { logger } from '../utils/logger';

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  prefix?: string;
  compress?: boolean;
}

export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  totalOperations: number;
}

class CacheService {
  private stats: CacheStats = {
    hits: 0,
    misses: 0,
    hitRate: 0,
    totalOperations: 0,
  };

  private readonly defaultOptions: CacheOptions = {
    ttl: performanceConfig.cache.defaultTTL,
    compress: false,
  };

  /**
   * Get value from cache
   */
  async get<T>(key: string, options: CacheOptions = {}): Promise<T | null> {
    try {
      const fullKey = this.buildKey(key, options.prefix);
      const value = await redisClient.get(fullKey);
      
      this.updateStats(value !== null);
      
      if (value === null) {
        return null;
      }

      // Decompress if needed
      const parsedValue = options.compress 
        ? this.decompress(value)
        : JSON.parse(value);

      logger.debug('Cache hit', { key: fullKey });
      return parsedValue;
    } catch (error) {
      logger.error('Cache get error', { key, error });
      this.updateStats(false);
      return null;
    }
  }

  /**
   * Set value in cache
   */
  async set<T>(key: string, value: T, options: CacheOptions = {}): Promise<boolean> {
    try {
      const fullKey = this.buildKey(key, options.prefix);
      const ttl = options.ttl || this.defaultOptions.ttl!;
      
      // Compress if needed
      const serializedValue = options.compress 
        ? this.compress(JSON.stringify(value))
        : JSON.stringify(value);

      await redisClient.setEx(fullKey, ttl, serializedValue);
      
      logger.debug('Cache set', { key: fullKey, ttl });
      return true;
    } catch (error) {
      logger.error('Cache set error', { key, error });
      return false;
    }
  }

  /**
   * Delete value from cache
   */
  async delete(key: string, prefix?: string): Promise<boolean> {
    try {
      const fullKey = this.buildKey(key, prefix);
      const result = await redisClient.del(fullKey);
      
      logger.debug('Cache delete', { key: fullKey, deleted: result > 0 });
      return result > 0;
    } catch (error) {
      logger.error('Cache delete error', { key, error });
      return false;
    }
  }

  /**
   * Get or set pattern - get from cache, or execute function and cache result
   */
  async getOrSet<T>(
    key: string,
    fetchFunction: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    // Try to get from cache first
    const cachedValue = await this.get<T>(key, options);
    if (cachedValue !== null) {
      return cachedValue;
    }

    // Execute function and cache result
    try {
      const value = await fetchFunction();
      await this.set(key, value, options);
      return value;
    } catch (error) {
      logger.error('Cache getOrSet fetch error', { key, error });
      throw error;
    }
  }

  /**
   * Cache client data with appropriate TTL
   */
  async cacheClientData(clientId: string, data: any): Promise<boolean> {
    return this.set(
      clientId,
      data,
      {
        prefix: performanceConfig.cache.keyPrefixes.client,
        ttl: performanceConfig.cache.longTTL, // Client data changes infrequently
      }
    );
  }

  /**
   * Get cached client data
   */
  async getCachedClientData<T>(clientId: string): Promise<T | null> {
    return this.get<T>(
      clientId,
      {
        prefix: performanceConfig.cache.keyPrefixes.client,
      }
    );
  }

  /**
   * Cache support network data
   */
  async cacheSupportNetwork(clientId: string, networkData: any): Promise<boolean> {
    return this.set(
      clientId,
      networkData,
      {
        prefix: performanceConfig.cache.keyPrefixes.supportNetwork,
        ttl: performanceConfig.cache.defaultTTL, // Network data changes moderately
      }
    );
  }

  /**
   * Get cached support network data
   */
  async getCachedSupportNetwork<T>(clientId: string): Promise<T | null> {
    return this.get<T>(
      clientId,
      {
        prefix: performanceConfig.cache.keyPrefixes.supportNetwork,
      }
    );
  }

  /**
   * Cache analytics data
   */
  async cacheAnalytics(key: string, data: any): Promise<boolean> {
    return this.set(
      key,
      data,
      {
        prefix: performanceConfig.cache.keyPrefixes.analytics,
        ttl: performanceConfig.cache.shortTTL, // Analytics data changes frequently
      }
    );
  }

  /**
   * Get cached analytics data
   */
  async getCachedAnalytics<T>(key: string): Promise<T | null> {
    return this.get<T>(
      key,
      {
        prefix: performanceConfig.cache.keyPrefixes.analytics,
      }
    );
  }

  /**
   * Cache user session data
   */
  async cacheUserSession(userId: string, sessionData: any): Promise<boolean> {
    return this.set(
      userId,
      sessionData,
      {
        prefix: performanceConfig.cache.keyPrefixes.session,
        ttl: 3600, // 1 hour for session data
      }
    );
  }

  /**
   * Get cached user session data
   */
  async getCachedUserSession<T>(userId: string): Promise<T | null> {
    return this.get<T>(
      userId,
      {
        prefix: performanceConfig.cache.keyPrefixes.session,
      }
    );
  }

  /**
   * Invalidate cache by pattern
   */
  async invalidatePattern(pattern: string): Promise<number> {
    try {
      const keys = await redisClient.keys(pattern);
      if (keys.length === 0) {
        return 0;
      }

      const result = await redisClient.del(keys);
      logger.info('Cache pattern invalidated', { pattern, keysDeleted: result });
      return result;
    } catch (error) {
      logger.error('Cache pattern invalidation error', { pattern, error });
      return 0;
    }
  }

  /**
   * Invalidate client-related cache
   */
  async invalidateClientCache(clientId: string): Promise<void> {
    await Promise.all([
      this.delete(clientId, performanceConfig.cache.keyPrefixes.client),
      this.delete(clientId, performanceConfig.cache.keyPrefixes.supportNetwork),
      this.invalidatePattern(`${performanceConfig.cache.keyPrefixes.analytics}*${clientId}*`),
    ]);
    
    logger.info('Client cache invalidated', { clientId });
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    return {
      ...this.stats,
      hitRate: this.stats.totalOperations > 0 
        ? (this.stats.hits / this.stats.totalOperations) * 100 
        : 0,
    };
  }

  /**
   * Reset cache statistics
   */
  resetStats(): void {
    this.stats = {
      hits: 0,
      misses: 0,
      hitRate: 0,
      totalOperations: 0,
    };
  }

  /**
   * Get cache health status
   */
  async getHealthStatus(): Promise<{
    isConnected: boolean;
    responseTime: number;
    memoryUsage?: any;
    error?: string;
  }> {
    const startTime = Date.now();
    
    try {
      await redisClient.ping();
      const responseTime = Date.now() - startTime;
      
      // Get memory usage info
      const memoryInfo = await redisClient.memory('USAGE', 'test-key');
      
      return {
        isConnected: true,
        responseTime,
        memoryUsage: memoryInfo,
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      return {
        isConnected: false,
        responseTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Warm up cache with frequently accessed data
   */
  async warmUpCache(): Promise<void> {
    try {
      logger.info('Starting cache warm-up');
      
      // This would typically pre-load frequently accessed data
      // For now, we'll just log that warm-up is complete
      
      logger.info('Cache warm-up completed');
    } catch (error) {
      logger.error('Cache warm-up failed', { error });
    }
  }

  /**
   * Clear all cache data (use with caution)
   */
  async clearAll(): Promise<boolean> {
    try {
      await redisClient.flushAll();
      this.resetStats();
      logger.warn('All cache data cleared');
      return true;
    } catch (error) {
      logger.error('Cache clear all error', { error });
      return false;
    }
  }

  // Private helper methods

  private buildKey(key: string, prefix?: string): string {
    return prefix ? `${prefix}${key}` : key;
  }

  private updateStats(isHit: boolean): void {
    this.stats.totalOperations++;
    if (isHit) {
      this.stats.hits++;
    } else {
      this.stats.misses++;
    }
  }

  private compress(data: string): string {
    // Simple compression implementation
    // In production, you might want to use a proper compression library
    return Buffer.from(data).toString('base64');
  }

  private decompress(data: string): any {
    // Simple decompression implementation
    const decompressed = Buffer.from(data, 'base64').toString();
    return JSON.parse(decompressed);
  }
}

export const cacheService = new CacheService();
export default CacheService;