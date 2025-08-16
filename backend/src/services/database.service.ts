import { PrismaClient, Prisma } from '@prisma/client';
import { logger } from '../utils/logger';

export interface DatabaseHealthStatus {
  isConnected: boolean;
  responseTime: number;
  error?: string;
}

export interface DatabaseStats {
  totalClients: number;
  totalUsers: number;
  totalSupportRecords: number;
  totalServiceFacilities: number;
  recentRecords: number; // Records from last 30 days
}

class DatabaseService {
  private prisma: PrismaClient;
  public connected: boolean = false;

  constructor() {
    this.prisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
      errorFormat: 'pretty',
    });

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    // Event handlers are simplified since we're using basic logging configuration
    if (process.env.NODE_ENV === 'development') {
      logger.debug('Database service initialized with development logging');
    }
  }

  /**
   * Connect to the database
   */
  async connect(): Promise<void> {
    try {
      await this.prisma.$connect();
      this.connected = true;
      logger.info('PostgreSQL database connected successfully');
    } catch (error) {
      this.connected = false;
      logger.error('Failed to connect to PostgreSQL database:', error);
      throw error;
    }
  }

  /**
   * Disconnect from the database
   */
  async disconnect(): Promise<void> {
    try {
      await this.prisma.$disconnect();
      this.connected = false;
      logger.info('PostgreSQL database disconnected');
    } catch (error) {
      logger.error('Error disconnecting from PostgreSQL database:', error);
      throw error;
    }
  }

  /**
   * Health check for the database
   */
  async healthCheck(): Promise<DatabaseHealthStatus> {
    const startTime = Date.now();
    
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      const responseTime = Date.now() - startTime;
      
      return {
        isConnected: true,
        responseTime,
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      logger.error('Database health check failed:', error);
      
      return {
        isConnected: false,
        responseTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Get database statistics
   */
  async getDatabaseStats(): Promise<DatabaseStats> {
    try {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const [
        totalClients,
        totalUsers,
        totalSupportRecords,
        totalServiceFacilities,
        recentRecords,
      ] = await Promise.all([
        this.prisma.client.count(),
        this.prisma.user.count(),
        this.prisma.supportRecord.count(),
        this.prisma.serviceFacility.count(),
        this.prisma.supportRecord.count({
          where: {
            createdAt: {
              gte: thirtyDaysAgo,
            },
          },
        }),
      ]);

      return {
        totalClients,
        totalUsers,
        totalSupportRecords,
        totalServiceFacilities,
        recentRecords,
      };
    } catch (error) {
      logger.error('Failed to get database statistics:', error);
      throw error;
    }
  }

  /**
   * Execute raw SQL query
   */
  async executeRawQuery<T = any>(query: string, params: any[] = []): Promise<T[]> {
    try {
      const result = await this.prisma.$queryRawUnsafe(query, ...params);
      return result as T[];
    } catch (error) {
      logger.error('Raw query execution failed:', { query, params, error });
      throw error;
    }
  }

  /**
   * Execute transaction
   */
  async executeTransaction<T>(
    callback: (prisma: Prisma.TransactionClient) => Promise<T>
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(callback);
    } catch (error) {
      logger.error('Transaction execution failed:', error);
      throw error;
    }
  }

  /**
   * Vacuum database (PostgreSQL maintenance)
   */
  async vacuum(): Promise<void> {
    try {
      await this.prisma.$executeRaw`VACUUM ANALYZE`;
      logger.info('Database vacuum completed');
    } catch (error) {
      logger.error('Database vacuum failed:', error);
      throw error;
    }
  }

  /**
   * Get table sizes
   */
  async getTableSizes(): Promise<Array<{ table_name: string; size: string }>> {
    try {
      const result = await this.prisma.$queryRaw<Array<{ table_name: string; size: string }>>`
        SELECT 
          schemaname,
          tablename as table_name,
          pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size
        FROM pg_tables 
        WHERE schemaname = 'public'
        ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
      `;
      
      return result;
    } catch (error) {
      logger.error('Failed to get table sizes:', error);
      throw error;
    }
  }

  /**
   * Get active connections count
   */
  async getActiveConnections(): Promise<number> {
    try {
      const result = await this.prisma.$queryRaw<Array<{ count: bigint }>>`
        SELECT count(*) 
        FROM pg_stat_activity 
        WHERE state = 'active'
      `;
      
      return Number(result[0].count);
    } catch (error) {
      logger.error('Failed to get active connections:', error);
      throw error;
    }
  }

  /**
   * Check if database is ready for queries
   */
  async isReady(): Promise<boolean> {
    try {
      const health = await this.healthCheck();
      return health.isConnected && health.responseTime < 5000; // 5 second timeout
    } catch (error) {
      return false;
    }
  }

  /**
   * Get Prisma client instance
   */
  getClient(): PrismaClient {
    return this.prisma;
  }

  /**
   * Seed initial data (for development/testing)
   */
  async seedInitialData(): Promise<void> {
    try {
      logger.info('Starting database seeding...');

      // Seed administrative districts (北九州市の行政区)
      const districts = [
        { districtCode: 'MOJI', districtName: '門司区', districtNameKana: 'もじく' },
        { districtCode: 'KOKURA_KITA', districtName: '小倉北区', districtNameKana: 'こくらきたく' },
        { districtCode: 'KOKURA_MINAMI', districtName: '小倉南区', districtNameKana: 'こくらみなみく' },
        { districtCode: 'WAKAMATSU', districtName: '若松区', districtNameKana: 'わかまつく' },
        { districtCode: 'YAHATA_HIGASHI', districtName: '八幡東区', districtNameKana: 'やはたひがしく' },
        { districtCode: 'YAHATA_NISHI', districtName: '八幡西区', districtNameKana: 'やはたにしく' },
        { districtCode: 'TOBATA', districtName: '戸畑区', districtNameKana: 'とばたく' },
      ];

      for (const district of districts) {
        await this.prisma.administrativeDistrict.upsert({
          where: { districtCode: district.districtCode },
          update: {},
          create: district,
        });
      }

      // Seed service types
      const serviceTypes = [
        { serviceCode: 'SEIKATSU_KAIGO', serviceName: '生活介護', serviceCategory: '日中活動系' },
        { serviceCode: 'SHURYO_KEIZOKU_A', serviceName: '就労継続支援A型', serviceCategory: '日中活動系' },
        { serviceCode: 'SHURYO_KEIZOKU_B', serviceName: '就労継続支援B型', serviceCategory: '日中活動系' },
        { serviceCode: 'KYOJU_KUNREN', serviceName: '居住訓練', serviceCategory: '居住系' },
        { serviceCode: 'GROUP_HOME', serviceName: 'グループホーム', serviceCategory: '居住系' },
        { serviceCode: 'TANKI_NYUSHO', serviceName: '短期入所', serviceCategory: '居住系' },
      ];

      for (const serviceType of serviceTypes) {
        await this.prisma.serviceType.upsert({
          where: { serviceCode: serviceType.serviceCode },
          update: {},
          create: serviceType,
        });
      }

      logger.info('Database seeding completed successfully');
    } catch (error) {
      logger.error('Database seeding failed:', error);
      throw error;
    }
  }

  /**
   * Clear all data (for testing purposes)
   */
  async clearAllData(): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Cannot clear data in production environment');
    }

    try {
      logger.warn('Clearing all database data...');

      // Delete in correct order to respect foreign key constraints
      await this.prisma.attachment.deleteMany();
      await this.prisma.supportRecord.deleteMany();
      await this.prisma.auditLog.deleteMany();
      await this.prisma.disabilityInfo.deleteMany();
      await this.prisma.client.deleteMany();
      await this.prisma.user.deleteMany();
      await this.prisma.serviceFacility.deleteMany();
      await this.prisma.serviceType.deleteMany();
      await this.prisma.administrativeDistrict.deleteMany();

      logger.warn('All database data cleared');
    } catch (error) {
      logger.error('Failed to clear database data:', error);
      throw error;
    }
  }
}

export const databaseService = new DatabaseService();
export default DatabaseService;