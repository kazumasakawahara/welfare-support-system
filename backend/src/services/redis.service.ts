import { createClient, RedisClientType } from 'redis';
import { logger } from '../utils/logger';

export interface SessionData {
  userId: string;
  username: string;
  role: string;
  loginTime: Date;
  lastActivity: Date;
  ipAddress?: string;
  userAgent?: string;
}

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  prefix?: string;
}

class RedisService {
  private client: RedisClientType;
  private isConnected: boolean = false;

  constructor() {
    const config = {
      url: process.env.REDIS_URL || 'redis://:password123@localhost:6379',
      socket: {
        connectTimeout: parseInt(process.env.REDIS_CONNECT_TIMEOUT || '5000'),
        lazyConnect: true,
        reconnectStrategy: (retries: number) => {
          const maxReconnectAttempts = parseInt(process.env.REDIS_MAX_RECONNECT_ATTEMPTS || '10');
          if (retries > maxReconnectAttempts) {
            logger.error(`Redis reconnection failed after ${maxReconnectAttempts} attempts`);
            return false;
          }
          const retryDelay = parseInt(process.env.REDIS_RETRY_DELAY || '100');
          return Math.min(retries * retryDelay, 3000);
        },
      },
    };

    this.client = createClient(config);
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.client.on('connect', () => {
      logger.info('Redis client connected');
    });

    this.client.on('ready', () => {
      logger.info('Redis client ready');
      this.isConnected = true;
    });

    this.client.on('error', (error) => {
      logger.error('Redis client error:', error);
      this.isConnected = false;
    });

    this.client.on('end', () => {
      logger.info('Redis client disconnected');
      this.isConnected = false;
    });

    this.client.on('reconnecting', () => {
      logger.info('Redis client reconnecting...');
    });
  }

  async connect(): Promise<void> {
    if (!this.isConnected) {
      try {
        await this.client.connect();
        logger.info('Redis connection established');
      } catch (error) {
        logger.error('Failed to connect to Redis:', error);
        throw error;
      }
    }
  }

  async disconnect(): Promise<void> {
    if (this.isConnected) {
      try {
        await this.client.quit();
        logger.info('Redis connection closed');
      } catch (error) {
        logger.error('Error closing Redis connection:', error);
        throw error;
      }
    }
  }

  async ping(): Promise<string> {
    await this.ensureConnection();
    return await this.client.ping();
  }

  // Session Management
  async createSession(sessionId: string, sessionData: SessionData, ttl: number = 3600): Promise<void> {
    await this.ensureConnection();
    const key = `session:${sessionId}`;
    const data = JSON.stringify({
      ...sessionData,
      loginTime: sessionData.loginTime.toISOString(),
      lastActivity: sessionData.lastActivity.toISOString(),
    });
    
    await this.client.setEx(key, ttl, data);
    logger.info(`Session created for user ${sessionData.userId}`, { sessionId });
  }

  async getSession(sessionId: string): Promise<SessionData | null> {
    await this.ensureConnection();
    const key = `session:${sessionId}`;
    const data = await this.client.get(key);
    
    if (!data) {
      return null;
    }

    try {
      const parsed = JSON.parse(data);
      return {
        ...parsed,
        loginTime: new Date(parsed.loginTime),
        lastActivity: new Date(parsed.lastActivity),
      };
    } catch (error) {
      logger.error('Error parsing session data:', error);
      return null;
    }
  }

  async updateSessionActivity(sessionId: string): Promise<void> {
    await this.ensureConnection();
    const key = `session:${sessionId}`;
    const sessionData = await this.getSession(sessionId);
    
    if (sessionData) {
      sessionData.lastActivity = new Date();
      await this.createSession(sessionId, sessionData);
    }
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.ensureConnection();
    const key = `session:${sessionId}`;
    await this.client.del(key);
    logger.info(`Session deleted`, { sessionId });
  }

  async getUserSessions(userId: string): Promise<string[]> {
    await this.ensureConnection();
    const pattern = 'session:*';
    const keys = await this.client.keys(pattern);
    const userSessions: string[] = [];

    for (const key of keys) {
      const sessionData = await this.getSession(key.replace('session:', ''));
      if (sessionData && sessionData.userId === userId) {
        userSessions.push(key.replace('session:', ''));
      }
    }

    return userSessions;
  }

  // Generic Cache Operations
  async set(key: string, value: any, options: CacheOptions = {}): Promise<void> {
    await this.ensureConnection();
    const fullKey = options.prefix ? `${options.prefix}:${key}` : key;
    const serializedValue = typeof value === 'string' ? value : JSON.stringify(value);
    
    if (options.ttl) {
      await this.client.setEx(fullKey, options.ttl, serializedValue);
    } else {
      await this.client.set(fullKey, serializedValue);
    }
  }

  async get<T = any>(key: string, options: CacheOptions = {}): Promise<T | null> {
    await this.ensureConnection();
    const fullKey = options.prefix ? `${options.prefix}:${key}` : key;
    const value = await this.client.get(fullKey);
    
    if (!value) {
      return null;
    }

    try {
      return JSON.parse(value);
    } catch {
      return value as T;
    }
  }

  async del(key: string, options: CacheOptions = {}): Promise<void> {
    await this.ensureConnection();
    const fullKey = options.prefix ? `${options.prefix}:${key}` : key;
    await this.client.del(fullKey);
  }

  async exists(key: string, options: CacheOptions = {}): Promise<boolean> {
    await this.ensureConnection();
    const fullKey = options.prefix ? `${options.prefix}:${key}` : key;
    const result = await this.client.exists(fullKey);
    return result === 1;
  }

  async expire(key: string, ttl: number, options: CacheOptions = {}): Promise<void> {
    await this.ensureConnection();
    const fullKey = options.prefix ? `${options.prefix}:${key}` : key;
    await this.client.expire(fullKey, ttl);
  }

  // List Operations
  async lpush(key: string, ...values: string[]): Promise<number> {
    await this.ensureConnection();
    return await this.client.lPush(key, values);
  }

  async rpush(key: string, ...values: string[]): Promise<number> {
    await this.ensureConnection();
    return await this.client.rPush(key, values);
  }

  async lpop(key: string): Promise<string | null> {
    await this.ensureConnection();
    return await this.client.lPop(key);
  }

  async rpop(key: string): Promise<string | null> {
    await this.ensureConnection();
    return await this.client.rPop(key);
  }

  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    await this.ensureConnection();
    return await this.client.lRange(key, start, stop);
  }

  // Set Operations
  async sadd(key: string, ...members: string[]): Promise<number> {
    await this.ensureConnection();
    return await this.client.sAdd(key, members);
  }

  async srem(key: string, ...members: string[]): Promise<number> {
    await this.ensureConnection();
    return await this.client.sRem(key, members);
  }

  async smembers(key: string): Promise<string[]> {
    await this.ensureConnection();
    return await this.client.sMembers(key);
  }

  async sismember(key: string, member: string): Promise<boolean> {
    await this.ensureConnection();
    const result = await this.client.sIsMember(key, member);
    return result;
  }

  // Health Check
  async isHealthy(): Promise<boolean> {
    try {
      await this.ping();
      return true;
    } catch (error) {
      logger.error('Redis health check failed:', error);
      return false;
    }
  }

  private async ensureConnection(): Promise<void> {
    if (!this.isConnected) {
      await this.connect();
    }
  }

  // Get Redis client for advanced operations
  getClient(): RedisClientType {
    return this.client;
  }
}

export const redisService = new RedisService();
export default RedisService;