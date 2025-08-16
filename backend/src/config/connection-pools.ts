/**
 * Database connection pool optimization configurations
 * 北九州市障害者支援システム 接続プール最適化設定
 */

import { performanceConfig } from './performance';

export interface ConnectionPoolSettings {
  neo4j: {
    maxConnectionLifetime: number;
    maxConnectionPoolSize: number;
    connectionAcquisitionTimeout: number;
    connectionLivenessCheckTimeout: number;
    maxTransactionRetryTime: number;
    encrypted: boolean;
    trust: string;
  };
  redis: {
    maxRetriesPerRequest: number;
    retryDelayOnFailover: number;
    enableReadyCheck: boolean;
    maxRetriesPerRequest: number;
    lazyConnect: boolean;
    keepAlive: number;
    connectTimeout: number;
    commandTimeout: number;
    family: number;
  };
  postgres: {
    connectionLimit: number;
    idleTimeoutMillis: number;
    connectionTimeoutMillis: number;
    statementTimeout: number;
    queryTimeout: number;
    allowExitOnIdle: boolean;
  };
}

/**
 * Get optimized connection pool settings based on environment
 */
export function getConnectionPoolSettings(): ConnectionPoolSettings {
  const isProduction = process.env.NODE_ENV === 'production';
  const isDevelopment = process.env.NODE_ENV === 'development';
  const isTest = process.env.NODE_ENV === 'test';

  return {
    neo4j: {
      maxConnectionLifetime: isProduction ? 60 * 60 * 1000 : 30 * 60 * 1000, // 1 hour in prod, 30 min in dev
      maxConnectionPoolSize: isProduction ? 100 : isDevelopment ? 20 : 5, // Scale based on environment
      connectionAcquisitionTimeout: isTest ? 5000 : 60 * 1000, // Shorter timeout for tests
      connectionLivenessCheckTimeout: 10 * 1000, // 10 seconds
      maxTransactionRetryTime: isTest ? 5000 : 30 * 1000, // Shorter retry time for tests
      encrypted: isProduction, // Enable encryption in production
      trust: isProduction ? 'TRUST_SYSTEM_CA_SIGNED_CERTIFICATES' : 'TRUST_ALL_CERTIFICATES'
    },

    redis: {
      maxRetriesPerRequest: isTest ? 1 : 3,
      retryDelayOnFailover: isTest ? 100 : 1000,
      enableReadyCheck: true,
      lazyConnect: true,
      keepAlive: isProduction ? 30000 : 10000, // 30s in prod, 10s in dev
      connectTimeout: isTest ? 2000 : 10000,
      commandTimeout: isTest ? 1000 : 5000,
      family: 4 // IPv4
    },

    postgres: {
      connectionLimit: isProduction ? 50 : isDevelopment ? 10 : 5,
      idleTimeoutMillis: isProduction ? 30000 : 10000, // 30s in prod, 10s in dev
      connectionTimeoutMillis: isTest ? 2000 : 10000,
      statementTimeout: isTest ? 5000 : performanceConfig.database.queryTimeout,
      queryTimeout: isTest ? 5000 : performanceConfig.database.queryTimeout,
      allowExitOnIdle: !isProduction // Allow exit on idle in non-production
    }
  };
}

/**
 * Monitor connection pool health
 */
export interface PoolHealthStatus {
  neo4j: {
    isConnected: boolean;
    activeConnections?: number;
    idleConnections?: number;
    totalConnections?: number;
    error?: string;
  };
  redis: {
    isConnected: boolean;
    status?: string;
    error?: string;
  };
  postgres: {
    isConnected: boolean;
    totalConnections?: number;
    idleConnections?: number;
    waitingConnections?: number;
    error?: string;
  };
}

/**
 * Get connection pool health metrics
 */
export async function getConnectionPoolHealth(): Promise<PoolHealthStatus> {
  const health: PoolHealthStatus = {
    neo4j: { isConnected: false },
    redis: { isConnected: false },
    postgres: { isConnected: false }
  };

  try {
    // Neo4j health check would be implemented here
    // This is a placeholder for the actual implementation
    health.neo4j.isConnected = true;
  } catch (error) {
    health.neo4j.error = error instanceof Error ? error.message : 'Unknown error';
  }

  try {
    // Redis health check would be implemented here
    health.redis.isConnected = true;
  } catch (error) {
    health.redis.error = error instanceof Error ? error.message : 'Unknown error';
  }

  try {
    // PostgreSQL health check would be implemented here
    health.postgres.isConnected = true;
  } catch (error) {
    health.postgres.error = error instanceof Error ? error.message : 'Unknown error';
  }

  return health;
}

export default getConnectionPoolSettings;