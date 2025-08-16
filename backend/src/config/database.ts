import neo4j from 'neo4j-driver';
import { createClient } from 'redis';
import { getConnectionPoolSettings } from './connection-pools';

const poolSettings = getConnectionPoolSettings();

// Database configuration
export const config = {
  neo4j: {
    uri: process.env.NEO4J_URI || 'bolt://localhost:7687',
    user: process.env.NEO4J_USER || 'neo4j',
    password: process.env.NEO4J_PASSWORD || 'password123',
    ...poolSettings.neo4j
  },
  redis: {
    url: process.env.REDIS_URL || 'redis://:password123@localhost:6379',
    ...poolSettings.redis
  },
  postgres: {
    url: process.env.DATABASE_URL || 'postgresql://postgres:password123@localhost:5432/disability_support?schema=public',
    ...poolSettings.postgres
  }
};

// Neo4j connection
export const neo4jDriver = neo4j.driver(
  config.neo4j.uri,
  neo4j.auth.basic(config.neo4j.user, config.neo4j.password)
);

// Redis connection
export const redisClient = createClient({
  url: config.redis.url,
});

// Database connection health check
export const checkDatabaseConnections = async (): Promise<{
  neo4j: boolean;
  redis: boolean;
}> => {
  const results = {
    neo4j: false,
    redis: false,
  };

  try {
    // Test Neo4j connection
    const session = neo4jDriver.session();
    await session.run('RETURN 1');
    await session.close();
    results.neo4j = true;
  } catch (error) {
    console.error('Neo4j connection failed:', error);
  }

  try {
    // Test Redis connection
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
    await redisClient.ping();
    results.redis = true;
  } catch (error) {
    console.error('Redis connection failed:', error);
  }

  return results;
};

// Graceful shutdown
export const closeDatabaseConnections = async (): Promise<void> => {
  try {
    await neo4jDriver.close();
    console.log('Neo4j connection closed');
  } catch (error) {
    console.error('Error closing Neo4j connection:', error);
  }

  try {
    if (redisClient.isOpen) {
      await redisClient.quit();
    }
    console.log('Redis connection closed');
  } catch (error) {
    console.error('Error closing Redis connection:', error);
  }
};