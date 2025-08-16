/**
 * Performance optimization configurations
 * 北九州市障害者支援システム パフォーマンス最適化設定
 */

export const performanceConfig = {
  // Database query optimization settings
  database: {
    // Query timeout settings
    queryTimeout: parseInt(process.env.DB_QUERY_TIMEOUT || '30000'), // 30 seconds
    slowQueryThreshold: parseInt(process.env.SLOW_QUERY_THRESHOLD || '1000'), // 1 second
    
    // Batch processing settings
    batchSize: parseInt(process.env.DB_BATCH_SIZE || '100'),
    maxBatchSize: parseInt(process.env.DB_MAX_BATCH_SIZE || '1000'),
    
    // Connection optimization
    connectionPoolSize: parseInt(process.env.DB_CONNECTION_POOL_SIZE || '20'),
    idleConnectionTimeout: parseInt(process.env.DB_IDLE_TIMEOUT || '300000'), // 5 minutes
  },

  // Cache optimization settings
  cache: {
    // Redis cache TTL settings (in seconds)
    defaultTTL: parseInt(process.env.CACHE_DEFAULT_TTL || '3600'), // 1 hour
    shortTTL: parseInt(process.env.CACHE_SHORT_TTL || '300'), // 5 minutes
    longTTL: parseInt(process.env.CACHE_LONG_TTL || '86400'), // 24 hours
    
    // Cache key prefixes
    keyPrefixes: {
      client: 'client:',
      supportNetwork: 'network:',
      analytics: 'analytics:',
      reports: 'reports:',
      user: 'user:',
      session: 'session:',
    },
    
    // Cache size limits
    maxMemoryPolicy: process.env.REDIS_MAX_MEMORY_POLICY || 'allkeys-lru',
    maxMemory: process.env.REDIS_MAX_MEMORY || '256mb',
  },

  // API optimization settings
  api: {
    // Rate limiting
    rateLimit: {
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || '900000'), // 15 minutes
      maxRequests: parseInt(process.env.RATE_LIMIT_MAX || '100'),
      skipSuccessfulRequests: process.env.RATE_LIMIT_SKIP_SUCCESS === 'true',
    },
    
    // Response compression
    compression: {
      threshold: parseInt(process.env.COMPRESSION_THRESHOLD || '1024'), // 1KB
      level: parseInt(process.env.COMPRESSION_LEVEL || '6'), // Default compression level
    },
    
    // Pagination defaults
    pagination: {
      defaultPageSize: parseInt(process.env.DEFAULT_PAGE_SIZE || '20'),
      maxPageSize: parseInt(process.env.MAX_PAGE_SIZE || '100'),
    },
  },

  // Neo4j specific optimizations
  neo4j: {
    // Query optimization
    queryOptimization: {
      useIndexHints: process.env.NEO4J_USE_INDEX_HINTS === 'true',
      enableQueryPlan: process.env.NEO4J_ENABLE_QUERY_PLAN === 'true',
      maxQueryTime: parseInt(process.env.NEO4J_MAX_QUERY_TIME || '30000'), // 30 seconds
    },
    
    // Result processing
    resultProcessing: {
      streamResults: process.env.NEO4J_STREAM_RESULTS === 'true',
      batchSize: parseInt(process.env.NEO4J_BATCH_SIZE || '1000'),
      maxResultSize: parseInt(process.env.NEO4J_MAX_RESULT_SIZE || '10000'),
    },
  },

  // Monitoring and metrics
  monitoring: {
    // Performance metrics collection
    collectMetrics: process.env.COLLECT_PERFORMANCE_METRICS !== 'false',
    metricsInterval: parseInt(process.env.METRICS_INTERVAL || '60000'), // 1 minute
    
    // Slow operation logging
    logSlowOperations: process.env.LOG_SLOW_OPERATIONS !== 'false',
    slowOperationThreshold: parseInt(process.env.SLOW_OPERATION_THRESHOLD || '2000'), // 2 seconds
  },
};

/**
 * Get environment-specific performance settings
 */
export function getPerformanceSettings() {
  const isProduction = process.env.NODE_ENV === 'production';
  const isDevelopment = process.env.NODE_ENV === 'development';
  const isTest = process.env.NODE_ENV === 'test';

  return {
    ...performanceConfig,
    
    // Production optimizations
    database: {
      ...performanceConfig.database,
      connectionPoolSize: isProduction 
        ? Math.max(performanceConfig.database.connectionPoolSize, 50)
        : performanceConfig.database.connectionPoolSize,
      queryTimeout: isTest 
        ? 5000 // Shorter timeout for tests
        : performanceConfig.database.queryTimeout,
    },
    
    cache: {
      ...performanceConfig.cache,
      defaultTTL: isProduction 
        ? performanceConfig.cache.defaultTTL
        : Math.min(performanceConfig.cache.defaultTTL, 300), // Shorter TTL in dev
    },
    
    api: {
      ...performanceConfig.api,
      rateLimit: {
        ...performanceConfig.api.rateLimit,
        maxRequests: isDevelopment 
          ? 1000 // More lenient in development
          : performanceConfig.api.rateLimit.maxRequests,
      },
    },
    
    monitoring: {
      ...performanceConfig.monitoring,
      collectMetrics: isProduction || isDevelopment, // Disable in tests
      logSlowOperations: !isTest, // Disable slow operation logging in tests
    },
  };
}

export default performanceConfig;