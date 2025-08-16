import { PrismaClient, Client, DisabilityInfo, HandbookType, Gender, Prisma } from '@prisma/client';
import { databaseService } from './database.service';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export interface CreateClientRequest {
  firstName: string;
  lastName: string;
  firstNameKana?: string;
  lastNameKana?: string;
  birthDate: Date;
  gender: Gender;
  address?: string;
  phone?: string;
  emergencyContact?: string;
  guardianName?: string;
  guardianRelation?: string;
  guardianPhone?: string;
  disabilityInfo?: CreateDisabilityInfoRequest;
}

export interface CreateDisabilityInfoRequest {
  handbookType: HandbookType;
  handbookGrade: string;
  handbookNumber?: string;
  handbookIssueDate: Date;
  handbookExpiryDate?: Date;
  supportLevel?: number;
  supportLevelIssueDate?: Date;
  supportLevelExpiryDate?: Date;
  issuingAuthority?: string;
  medicalCondition?: string;
  specialNeeds?: string;
}

export interface UpdateClientRequest {
  firstName?: string;
  lastName?: string;
  firstNameKana?: string;
  lastNameKana?: string;
  birthDate?: Date;
  gender?: Gender;
  address?: string;
  phone?: string;
  emergencyContact?: string;
  guardianName?: string;
  guardianRelation?: string;
  guardianPhone?: string;
  disabilityInfo?: UpdateDisabilityInfoRequest;
}

export interface UpdateDisabilityInfoRequest {
  handbookType?: HandbookType;
  handbookGrade?: string;
  handbookNumber?: string;
  handbookIssueDate?: Date;
  handbookExpiryDate?: Date;
  supportLevel?: number;
  supportLevelIssueDate?: Date;
  supportLevelExpiryDate?: Date;
  issuingAuthority?: string;
  medicalCondition?: string;
  specialNeeds?: string;
}

export interface ClientSearchCriteria {
  name?: string;
  ward?: string;
  address?: string;
  clientCode?: string;
  handbookType?: HandbookType;
  handbookGrade?: string;
  supportLevel?: number;
  ageMin?: number;
  ageMax?: number;
  expiryStatus?: 'expiring_soon' | 'handbook_expiring' | 'support_level_expiring' | 'expired';
  expiryAlert?: boolean;
  expiryDays?: number;
  hasDisabilityInfo?: boolean;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'birthDate' | 'createdAt' | 'updatedAt' | 'clientCode';
  sortOrder?: 'asc' | 'desc';
}

export interface ClientWithDisability extends Client {
  disabilityInfo?: DisabilityInfo | null;
  age?: number;
}

export interface ClientSearchResult {
  clients: ClientWithDisability[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ExpiryAlert {
  clientId: string;
  clientName: string;
  alertType: 'handbook' | 'supportLevel';
  expiryDate: Date;
  daysUntilExpiry: number;
  severity: 'critical' | 'warning' | 'info';
}

class ClientService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = databaseService.getClient();
  }

  /**
   * 対象者を作成
   */
  async createClient(data: CreateClientRequest): Promise<ClientWithDisability> {
    try {
      logger.info('対象者作成開始', { firstName: data.firstName, lastName: data.lastName });

      // クライアントコードを生成（年月日 + 連番）
      const today = new Date();
      const datePrefix = today.toISOString().slice(0, 10).replace(/-/g, '');
      
      // 今日作成されたクライアント数を取得
      const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const todayEnd = new Date(todayStart);
      todayEnd.setDate(todayEnd.getDate() + 1);
      
      const todayCount = await this.prisma.client.count({
        where: {
          createdAt: {
            gte: todayStart,
            lt: todayEnd
          }
        }
      });

      const clientCode = `${datePrefix}${String(todayCount + 1).padStart(3, '0')}`;

      const result = await this.prisma.$transaction(async (tx) => {
        // 対象者基本情報を作成
        const client = await tx.client.create({
          data: {
            clientCode,
            firstName: data.firstName,
            lastName: data.lastName,
            firstNameKana: data.firstNameKana || null,
            lastNameKana: data.lastNameKana || null,
            birthDate: data.birthDate,
            gender: data.gender,
            address: data.address || null,
            phone: data.phone || null,
            emergencyContact: data.emergencyContact || null,
            guardianName: data.guardianName || null,
            guardianRelation: data.guardianRelation || null,
            guardianPhone: data.guardianPhone || null
          }
        });

        // 障害情報がある場合は作成
        let disabilityInfo: DisabilityInfo | undefined;
        if (data.disabilityInfo) {
          disabilityInfo = await tx.disabilityInfo.create({
            data: {
              clientId: client.id,
              handbookType: data.disabilityInfo.handbookType,
              handbookGrade: data.disabilityInfo.handbookGrade,
              handbookNumber: data.disabilityInfo.handbookNumber || null,
              handbookIssueDate: data.disabilityInfo.handbookIssueDate,
              handbookExpiryDate: data.disabilityInfo.handbookExpiryDate || null,
              supportLevel: data.disabilityInfo.supportLevel || null,
              supportLevelIssueDate: data.disabilityInfo.supportLevelIssueDate || null,
              supportLevelExpiryDate: data.disabilityInfo.supportLevelExpiryDate || null,
              issuingAuthority: data.disabilityInfo.issuingAuthority || null,
              medicalCondition: data.disabilityInfo.medicalCondition || null,
              specialNeeds: data.disabilityInfo.specialNeeds || null
            }
          });
        }

        return { ...client, disabilityInfo };
      });

      // 年齢を計算
      const age = this.calculateAge(result.birthDate);
      const clientWithAge = { ...result, age };

      logger.info('対象者作成完了', { 
        clientId: result.id, 
        clientCode: result.clientCode,
        hasDisabilityInfo: !!result.disabilityInfo 
      });

      return clientWithAge;
    } catch (error) {
      logger.error('対象者作成エラー', { error, data });
      throw error;
    }
  }

  /**
   * 対象者を更新
   */
  async updateClient(id: string, data: UpdateClientRequest): Promise<ClientWithDisability> {
    try {
      logger.info('対象者更新開始', { clientId: id });

      // 対象者の存在確認
      const existingClient = await this.prisma.client.findUnique({
        where: { id },
        include: { disabilityInfo: true }
      });

      if (!existingClient) {
        throw new Error('対象者が見つかりません');
      }

      const result = await this.prisma.$transaction(async (tx) => {
        // 基本情報を更新
        const updateData: Prisma.ClientUpdateInput = {};
        if (data.firstName !== undefined) updateData.firstName = data.firstName;
        if (data.lastName !== undefined) updateData.lastName = data.lastName;
        if (data.firstNameKana !== undefined) updateData.firstNameKana = data.firstNameKana || null;
        if (data.lastNameKana !== undefined) updateData.lastNameKana = data.lastNameKana || null;
        if (data.birthDate !== undefined) updateData.birthDate = data.birthDate;
        if (data.gender !== undefined) updateData.gender = data.gender;
        if (data.address !== undefined) updateData.address = data.address || null;
        if (data.phone !== undefined) updateData.phone = data.phone || null;
        if (data.emergencyContact !== undefined) updateData.emergencyContact = data.emergencyContact || null;
        if (data.guardianName !== undefined) updateData.guardianName = data.guardianName || null;
        if (data.guardianRelation !== undefined) updateData.guardianRelation = data.guardianRelation || null;
        if (data.guardianPhone !== undefined) updateData.guardianPhone = data.guardianPhone || null;

        const client = await tx.client.update({
          where: { id },
          data: updateData
        });

        // 障害情報を更新
        let disabilityInfo: DisabilityInfo | null = existingClient.disabilityInfo;
        if (data.disabilityInfo) {
          const disabilityUpdateData: Prisma.DisabilityInfoUpdateInput = {};
          if (data.disabilityInfo.handbookType !== undefined) disabilityUpdateData.handbookType = data.disabilityInfo.handbookType;
          if (data.disabilityInfo.handbookGrade !== undefined) disabilityUpdateData.handbookGrade = data.disabilityInfo.handbookGrade;
          if (data.disabilityInfo.handbookNumber !== undefined) disabilityUpdateData.handbookNumber = data.disabilityInfo.handbookNumber || null;
          if (data.disabilityInfo.handbookIssueDate !== undefined) disabilityUpdateData.handbookIssueDate = data.disabilityInfo.handbookIssueDate;
          if (data.disabilityInfo.handbookExpiryDate !== undefined) disabilityUpdateData.handbookExpiryDate = data.disabilityInfo.handbookExpiryDate || null;
          if (data.disabilityInfo.supportLevel !== undefined) disabilityUpdateData.supportLevel = data.disabilityInfo.supportLevel || null;
          if (data.disabilityInfo.supportLevelIssueDate !== undefined) disabilityUpdateData.supportLevelIssueDate = data.disabilityInfo.supportLevelIssueDate || null;
          if (data.disabilityInfo.supportLevelExpiryDate !== undefined) disabilityUpdateData.supportLevelExpiryDate = data.disabilityInfo.supportLevelExpiryDate || null;
          if (data.disabilityInfo.issuingAuthority !== undefined) disabilityUpdateData.issuingAuthority = data.disabilityInfo.issuingAuthority || null;
          if (data.disabilityInfo.medicalCondition !== undefined) disabilityUpdateData.medicalCondition = data.disabilityInfo.medicalCondition || null;
          if (data.disabilityInfo.specialNeeds !== undefined) disabilityUpdateData.specialNeeds = data.disabilityInfo.specialNeeds || null;

          if (existingClient.disabilityInfo) {
            // 既存の障害情報を更新
            disabilityInfo = await tx.disabilityInfo.update({
              where: { clientId: id },
              data: disabilityUpdateData
            });
          } else {
            // 新規で障害情報を作成
            disabilityInfo = await tx.disabilityInfo.create({
              data: {
                clientId: id,
                handbookType: data.disabilityInfo.handbookType!,
                handbookGrade: data.disabilityInfo.handbookGrade!,
                handbookNumber: data.disabilityInfo.handbookNumber || null,
                handbookIssueDate: data.disabilityInfo.handbookIssueDate!,
                handbookExpiryDate: data.disabilityInfo.handbookExpiryDate || null,
                supportLevel: data.disabilityInfo.supportLevel || null,
                supportLevelIssueDate: data.disabilityInfo.supportLevelIssueDate || null,
                supportLevelExpiryDate: data.disabilityInfo.supportLevelExpiryDate || null,
                issuingAuthority: data.disabilityInfo.issuingAuthority || null,
                medicalCondition: data.disabilityInfo.medicalCondition || null,
                specialNeeds: data.disabilityInfo.specialNeeds || null
              }
            });
          }
        }

        return { ...client, disabilityInfo };
      });

      // 年齢を計算
      const age = this.calculateAge(result.birthDate);
      const clientWithAge = { ...result, age };

      logger.info('対象者更新完了', { clientId: id });

      return clientWithAge;
    } catch (error) {
      logger.error('対象者更新エラー', { error, clientId: id, data });
      throw error;
    }
  }

  /**
   * 対象者を取得
   */
  async getClient(id: string): Promise<ClientWithDisability | null> {
    try {
      const client = await this.prisma.client.findUnique({
        where: { id },
        include: { disabilityInfo: true }
      });

      if (!client) {
        return null;
      }

      // 年齢を計算
      const age = this.calculateAge(client.birthDate);
      return { ...client, age };
    } catch (error) {
      logger.error('対象者取得エラー', { error, clientId: id });
      throw error;
    }
  }

  /**
   * 対象者を検索（高度な検索機能付き）
   */
  async searchClients(criteria: ClientSearchCriteria): Promise<ClientSearchResult> {
    try {
      const {
        name,
        ward,
        address,
        clientCode,
        handbookType,
        handbookGrade,
        supportLevel,
        ageMin,
        ageMax,
        expiryStatus,
        expiryAlert,
        expiryDays = 90,
        hasDisabilityInfo,
        page = 1,
        limit = 20,
        sortBy = 'createdAt',
        sortOrder = 'desc'
      } = criteria;

      // WHERE条件を構築
      const where: Prisma.ClientWhereInput = {};
      const andConditions: Prisma.ClientWhereInput[] = [];

      // 名前検索（姓名どちらでも部分一致、フリガナも対象）
      if (name && name.trim()) {
        const namePattern = name.trim();
        andConditions.push({
          OR: [
            { firstName: { contains: namePattern, mode: Prisma.QueryMode.insensitive } },
            { lastName: { contains: namePattern, mode: Prisma.QueryMode.insensitive } },
            { firstNameKana: { contains: namePattern, mode: Prisma.QueryMode.insensitive } },
            { lastNameKana: { contains: namePattern, mode: Prisma.QueryMode.insensitive } },
            // 姓名連結検索
            {
              AND: [
                { 
                  OR: [
                    { firstName: { contains: namePattern.split(' ')[0] || namePattern, mode: Prisma.QueryMode.insensitive } },
                    { lastName: { contains: namePattern.split(' ')[0] || namePattern, mode: Prisma.QueryMode.insensitive } }
                  ]
                },
                ...(namePattern.split(' ')[1] ? [{
                  OR: [
                    { firstName: { contains: namePattern.split(' ')[1], mode: Prisma.QueryMode.insensitive } },
                    { lastName: { contains: namePattern.split(' ')[1], mode: Prisma.QueryMode.insensitive } }
                  ]
                }] : [])
              ]
            }
          ]
        });
      }

      // 対象者コード検索
      if (clientCode && clientCode.trim()) {
        andConditions.push({
          clientCode: { contains: clientCode.trim(), mode: Prisma.QueryMode.insensitive }
        });
      }

      // 住所検索（区・住所での検索）
      if (ward && ward.trim()) {
        andConditions.push({
          address: { contains: ward.trim(), mode: Prisma.QueryMode.insensitive }
        });
      }

      if (address && address.trim()) {
        andConditions.push({
          address: { contains: address.trim(), mode: Prisma.QueryMode.insensitive }
        });
      }

      // 障害情報による絞り込み
      const disabilityConditions: any = {};
      let hasDisabilityConditions = false;

      if (handbookType) {
        disabilityConditions.handbookType = handbookType;
        hasDisabilityConditions = true;
      }

      if (handbookGrade && handbookGrade.trim()) {
        disabilityConditions.handbookGrade = { contains: handbookGrade.trim(), mode: Prisma.QueryMode.insensitive };
        hasDisabilityConditions = true;
      }

      if (supportLevel !== undefined) {
        disabilityConditions.supportLevel = supportLevel;
        hasDisabilityConditions = true;
      }

      // 有効期限による絞り込み
      if (expiryStatus || expiryAlert) {
        const today = new Date();
        const alertDate = new Date(today);
        alertDate.setDate(alertDate.getDate() + expiryDays);

        let expiryConditions: any[] = [];

        switch (expiryStatus) {
          case 'expiring_soon':
            expiryConditions = [
              {
                handbookExpiryDate: {
                  lte: alertDate,
                  gte: today
                }
              },
              {
                supportLevelExpiryDate: {
                  lte: alertDate,
                  gte: today
                }
              }
            ];
            break;
          case 'handbook_expiring':
            expiryConditions = [
              {
                handbookExpiryDate: {
                  lte: alertDate,
                  gte: today
                }
              }
            ];
            break;
          case 'support_level_expiring':
            expiryConditions = [
              {
                supportLevelExpiryDate: {
                  lte: alertDate,
                  gte: today
                }
              }
            ];
            break;
          case 'expired':
            expiryConditions = [
              {
                handbookExpiryDate: {
                  lt: today
                }
              },
              {
                supportLevelExpiryDate: {
                  lt: today
                }
              }
            ];
            break;
        }

        if (expiryAlert) {
          // 緊急アラート（30日以内）
          const criticalDate = new Date(today);
          criticalDate.setDate(criticalDate.getDate() + 30);
          
          expiryConditions = [
            {
              handbookExpiryDate: {
                lte: criticalDate,
                gte: today
              }
            },
            {
              supportLevelExpiryDate: {
                lte: criticalDate,
                gte: today
              }
            }
          ];
        }

        if (expiryConditions.length > 0) {
          disabilityConditions.OR = expiryConditions;
          hasDisabilityConditions = true;
        }
      }

      // 障害情報の条件を適用
      if (hasDisabilityConditions) {
        andConditions.push({
          disabilityInfo: disabilityConditions
        });
      }

      // 障害情報有無での絞り込み
      if (hasDisabilityInfo !== undefined) {
        if (hasDisabilityInfo) {
          andConditions.push({
            disabilityInfo: { isNot: null }
          });
        } else {
          andConditions.push({
            disabilityInfo: null
          });
        }
      }

      // 年齢による絞り込み（生年月日から計算）
      if (ageMin !== undefined || ageMax !== undefined) {
        const today = new Date();
        const birthDateConditions: any = {};

        if (ageMax !== undefined) {
          // 最大年齢 -> 最小生年月日
          const minBirthDate = new Date(today.getFullYear() - ageMax - 1, today.getMonth(), today.getDate());
          birthDateConditions.gte = minBirthDate;
        }

        if (ageMin !== undefined) {
          // 最小年齢 -> 最大生年月日
          const maxBirthDate = new Date(today.getFullYear() - ageMin, today.getMonth(), today.getDate());
          birthDateConditions.lte = maxBirthDate;
        }

        andConditions.push({
          birthDate: birthDateConditions
        });
      }

      // 最終的なWHERE条件
      if (andConditions.length > 0) {
        where.AND = andConditions;
      }

      // ソート条件
      const orderBy: Prisma.ClientOrderByWithRelationInput = {};
      if (sortBy === 'name') {
        orderBy.lastName = sortOrder;
      } else if (sortBy === 'clientCode') {
        orderBy.clientCode = sortOrder;
      } else {
        orderBy[sortBy] = sortOrder;
      }

      // 総件数を取得
      const total = await this.prisma.client.count({ where });

      // ページネーション計算
      const skip = (page - 1) * limit;
      const totalPages = Math.ceil(total / limit);

      // データを取得
      const clients = await this.prisma.client.findMany({
        where,
        include: { disabilityInfo: true },
        orderBy,
        skip,
        take: limit
      });

      // 年齢を計算して追加
      const clientsWithAge = clients.map(client => ({
        ...client,
        age: this.calculateAge(client.birthDate)
      }));

      logger.info('対象者検索完了', { 
        criteria, 
        total, 
        page, 
        limit, 
        resultCount: clients.length,
        whereConditions: JSON.stringify(where)
      });

      return {
        clients: clientsWithAge,
        total,
        page,
        limit,
        totalPages
      };
    } catch (error) {
      logger.error('対象者検索エラー', { error, criteria });
      throw error;
    }
  }

  /**
   * 対象者を削除
   */
  async deleteClient(id: string): Promise<void> {
    try {
      logger.info('対象者削除開始', { clientId: id });

      // 対象者の存在確認
      const existingClient = await this.prisma.client.findUnique({
        where: { id }
      });

      if (!existingClient) {
        throw new Error('対象者が見つかりません');
      }

      // 関連データも含めて削除（Cascadeで自動削除される）
      await this.prisma.client.delete({
        where: { id }
      });

      logger.info('対象者削除完了', { clientId: id });
    } catch (error) {
      logger.error('対象者削除エラー', { error, clientId: id });
      throw error;
    }
  }

  /**
   * 有効期限アラートを取得
   */
  async getExpiryAlerts(daysAhead: number = 90): Promise<ExpiryAlert[]> {
    try {
      const today = new Date();
      const alertDate = new Date(today);
      alertDate.setDate(alertDate.getDate() + daysAhead);

      const clients = await this.prisma.client.findMany({
        include: { disabilityInfo: true },
        where: {
          disabilityInfo: {
            OR: [
              {
                handbookExpiryDate: {
                  lte: alertDate,
                  gte: today
                }
              },
              {
                supportLevelExpiryDate: {
                  lte: alertDate,
                  gte: today
                }
              }
            ]
          }
        }
      });

      const alerts: ExpiryAlert[] = [];

      for (const client of clients) {
        if (!client.disabilityInfo) continue;

        const clientName = `${client.lastName} ${client.firstName}`;

        // 手帳有効期限チェック
        if (client.disabilityInfo.handbookExpiryDate) {
          const daysUntilExpiry = Math.ceil(
            (client.disabilityInfo.handbookExpiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
          );

          if (daysUntilExpiry >= 0 && daysUntilExpiry <= daysAhead) {
            alerts.push({
              clientId: client.id,
              clientName,
              alertType: 'handbook',
              expiryDate: client.disabilityInfo.handbookExpiryDate,
              daysUntilExpiry,
              severity: daysUntilExpiry <= 30 ? 'critical' : daysUntilExpiry <= 60 ? 'warning' : 'info'
            });
          }
        }

        // 支援区分有効期限チェック
        if (client.disabilityInfo.supportLevelExpiryDate) {
          const daysUntilExpiry = Math.ceil(
            (client.disabilityInfo.supportLevelExpiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
          );

          if (daysUntilExpiry >= 0 && daysUntilExpiry <= daysAhead) {
            alerts.push({
              clientId: client.id,
              clientName,
              alertType: 'supportLevel',
              expiryDate: client.disabilityInfo.supportLevelExpiryDate,
              daysUntilExpiry,
              severity: daysUntilExpiry <= 30 ? 'critical' : daysUntilExpiry <= 60 ? 'warning' : 'info'
            });
          }
        }
      }

      // 期限が近い順にソート
      alerts.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);

      logger.info('有効期限アラート取得完了', { 
        daysAhead, 
        alertCount: alerts.length,
        criticalCount: alerts.filter(a => a.severity === 'critical').length
      });

      return alerts;
    } catch (error) {
      logger.error('有効期限アラート取得エラー', { error, daysAhead });
      throw error;
    }
  }

  /**
   * 対象者統計情報を取得
   */
  async getClientStatistics(): Promise<{
    total: number;
    byHandbookType: Record<string, number>;
    bySupportLevel: Record<string, number>;
    byAgeGroup: Record<string, number>;
    recentlyAdded: number;
  }> {
    try {
      const [
        total,
        handbookStats,
        supportLevelStats,
        allClients,
        recentCount
      ] = await Promise.all([
        // 総数
        this.prisma.client.count(),
        
        // 手帳種別統計
        this.prisma.disabilityInfo.groupBy({
          by: ['handbookType'],
          _count: { handbookType: true }
        }),
        
        // 支援区分統計
        this.prisma.disabilityInfo.groupBy({
          by: ['supportLevel'],
          _count: { supportLevel: true },
          where: { supportLevel: { not: null } }
        }),
        
        // 年齢計算用の全クライアント
        this.prisma.client.findMany({
          select: { birthDate: true }
        }),
        
        // 最近追加された対象者数（30日以内）
        this.prisma.client.count({
          where: {
            createdAt: {
              gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
            }
          }
        })
      ]);

      // 手帳種別統計を整形
      const byHandbookType: Record<string, number> = {};
      handbookStats.forEach(stat => {
        byHandbookType[stat.handbookType] = stat._count.handbookType;
      });

      // 支援区分統計を整形
      const bySupportLevel: Record<string, number> = {};
      supportLevelStats.forEach(stat => {
        if (stat.supportLevel !== null) {
          bySupportLevel[`区分${stat.supportLevel}`] = stat._count.supportLevel;
        }
      });

      // 年齢グループ統計を計算
      const byAgeGroup: Record<string, number> = {
        '0-17': 0,
        '18-39': 0,
        '40-64': 0,
        '65+': 0
      };

      allClients.forEach(client => {
        const age = this.calculateAge(client.birthDate);
        if (age < 18) {
          byAgeGroup['0-17']++;
        } else if (age < 40) {
          byAgeGroup['18-39']++;
        } else if (age < 65) {
          byAgeGroup['40-64']++;
        } else {
          byAgeGroup['65+']++;
        }
      });

      return {
        total,
        byHandbookType,
        bySupportLevel,
        byAgeGroup,
        recentlyAdded: recentCount
      };
    } catch (error) {
      logger.error('対象者統計情報取得エラー', { error });
      throw error;
    }
  }

  /**
   * 年齢を計算
   */
  private calculateAge(birthDate: Date): number {
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    
    return age;
  }
}

export const clientService = new ClientService();
export default ClientService;