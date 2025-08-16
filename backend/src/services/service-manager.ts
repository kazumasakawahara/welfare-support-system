import { databaseService } from './database.service';
import { neo4jService } from './neo4j.service';
import { redisService } from './redis.service';
import { logger } from '../utils/logger';

export interface ServiceHealthStatus {
  postgres: {
    isConnected: boolean;
    responseTime: number;
    error?: string;
  };
  neo4j: {
    isConnected: boolean;
    responseTime: number;
    version?: string;
    error?: string;
  };
  redis: {
    isConnected: boolean;
    error?: string;
  };
  overall: {
    isHealthy: boolean;
    connectedServices: number;
    totalServices: number;
  };
}

class ServiceManager {
  private services = {
    postgres: databaseService,
    neo4j: neo4jService,
    redis: redisService,
  };

  /**
   * Initialize all database connections
   */
  async initializeServices(): Promise<void> {
    logger.info('Initializing database services...');

    const initPromises = [
      this.initializePostgres(),
      this.initializeNeo4j(),
      this.initializeRedis(),
    ];

    const results = await Promise.allSettled(initPromises);
    
    let successCount = 0;
    results.forEach((result, index) => {
      const serviceName = ['PostgreSQL', 'Neo4j', 'Redis'][index];
      
      if (result.status === 'fulfilled') {
        successCount++;
        logger.info(`${serviceName} initialized successfully`);
      } else {
        logger.error(`Failed to initialize ${serviceName}:`, result.reason);
      }
    });

    if (successCount === 0) {
      throw new Error('Failed to initialize any database services');
    }

    logger.info(`Database services initialized: ${successCount}/3 services connected`);
  }

  private async initializePostgres(): Promise<void> {
    try {
      await this.services.postgres.connect();
      
      // Run initial health check
      const health = await this.services.postgres.healthCheck();
      if (!health.isConnected) {
        throw new Error(health.error || 'PostgreSQL health check failed');
      }
    } catch (error) {
      logger.error('PostgreSQL initialization failed:', error);
      throw error;
    }
  }

  private async initializeNeo4j(): Promise<void> {
    try {
      await this.services.neo4j.connect();
      
      // Create indexes for better performance
      await this.services.neo4j.createIndexes();
    } catch (error) {
      logger.error('Neo4j initialization failed:', error);
      throw error;
    }
  }

  private async initializeRedis(): Promise<void> {
    try {
      await this.services.redis.connect();
      
      // Test Redis connection
      await this.services.redis.ping();
    } catch (error) {
      logger.error('Redis initialization failed:', error);
      throw error;
    }
  }

  /**
   * Get comprehensive health status of all services
   */
  async getHealthStatus(): Promise<ServiceHealthStatus> {
    const [postgresHealth, neo4jHealth, redisHealth] = await Promise.allSettled([
      this.services.postgres.healthCheck(),
      this.services.neo4j.getHealthStatus(),
      this.services.redis.isHealthy(),
    ]);

    const postgres = postgresHealth.status === 'fulfilled' 
      ? postgresHealth.value 
      : { isConnected: false, responseTime: 0, error: 'Service unavailable' };

    const neo4j = neo4jHealth.status === 'fulfilled' 
      ? neo4jHealth.value 
      : { isConnected: false, responseTime: 0, error: 'Service unavailable' };

    const redis = redisHealth.status === 'fulfilled' 
      ? { isConnected: redisHealth.value } 
      : { isConnected: false, error: 'Service unavailable' };

    const connectedServices = [postgres.isConnected, neo4j.isConnected, redis.isConnected]
      .filter(Boolean).length;

    return {
      postgres,
      neo4j,
      redis,
      overall: {
        isHealthy: connectedServices >= 2, // At least 2 out of 3 services should be healthy
        connectedServices,
        totalServices: 3,
      },
    };
  }

  /**
   * Gracefully shutdown all services
   */
  async shutdown(): Promise<void> {
    logger.info('Shutting down database services...');

    const shutdownPromises = [
      this.services.postgres.disconnect().catch(err => 
        logger.error('Error shutting down PostgreSQL:', err)
      ),
      this.services.neo4j.disconnect().catch(err => 
        logger.error('Error shutting down Neo4j:', err)
      ),
      this.services.redis.disconnect().catch(err => 
        logger.error('Error shutting down Redis:', err)
      ),
    ];

    await Promise.allSettled(shutdownPromises);
    logger.info('Database services shutdown completed');
  }

  /**
   * Get database statistics
   */
  async getDatabaseStatistics(): Promise<{
    postgres?: any;
    neo4j?: any;
    redis?: any;
  }> {
    const stats: any = {};

    try {
      if (this.services.postgres.connected) {
        stats.postgres = await this.services.postgres.getDatabaseStats();
      }
    } catch (error) {
      logger.error('Failed to get PostgreSQL stats:', error);
    }

    try {
      if (this.services.neo4j.connected) {
        stats.neo4j = await this.services.neo4j.getDatabaseStats();
      }
    } catch (error) {
      logger.error('Failed to get Neo4j stats:', error);
    }

    try {
      if (await this.services.redis.isHealthy()) {
        // Redis doesn't have built-in stats method, but we can add basic info
        stats.redis = {
          isConnected: true,
          // Add more Redis-specific stats if needed
        };
      }
    } catch (error) {
      logger.error('Failed to get Redis stats:', error);
    }

    return stats;
  }

  /**
   * Perform maintenance tasks
   */
  async performMaintenance(): Promise<void> {
    logger.info('Starting database maintenance tasks...');

    // PostgreSQL maintenance
    try {
      if (this.services.postgres.connected) {
        await this.services.postgres.vacuum();
        logger.info('PostgreSQL vacuum completed');
      }
    } catch (error) {
      logger.error('PostgreSQL maintenance failed:', error);
    }

    // Neo4j maintenance (if needed)
    try {
      if (this.services.neo4j.connected) {
        // Add Neo4j specific maintenance tasks if needed
        logger.info('Neo4j maintenance completed');
      }
    } catch (error) {
      logger.error('Neo4j maintenance failed:', error);
    }

    logger.info('Database maintenance tasks completed');
  }

  /**
   * Get service instances
   */
  getServices() {
    return {
      postgres: this.services.postgres,
      neo4j: this.services.neo4j,
      redis: this.services.redis,
    };
  }
}

export const serviceManager = new ServiceManager();
export default ServiceManager;