import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import { PrismaClient, HandbookType, Gender } from '@prisma/client';
import { clientService, CreateClientRequest } from '../services/client.service';

// テスト用のPrismaクライアント
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.TEST_DATABASE_URL || process.env.DATABASE_URL
    }
  }
});

describe('ClientService', () => {
  beforeAll(async () => {
    // テスト用データベースに接続
    await prisma.$connect();
  });

  afterAll(async () => {
    // テスト後のクリーンアップ
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    // 各テスト前にデータをクリア
    await prisma.attachment.deleteMany();
    await prisma.supportRecord.deleteMany();
    await prisma.disabilityInfo.deleteMany();
    await prisma.client.deleteMany();
  });

  describe('createClient', () => {
    it('基本情報のみで対象者を作成できること', async () => {
      const clientData: CreateClientRequest = {
        firstName: '太郎',
        lastName: '田中',
        birthDate: new Date('1990-01-01'),
        gender: Gender.MALE,
        address: '北九州市小倉北区',
        phone: '093-123-4567'
      };

      const result = await clientService.createClient(clientData);

      expect(result).toBeDefined();
      expect(result.firstName).toBe('太郎');
      expect(result.lastName).toBe('田中');
      expect(result.clientCode).toMatch(/^\d{8}\d{3}$/); // YYYYMMDD + 3桁連番
      expect(result.age).toBe(34); // 2024年基準
      expect(result.disabilityInfo).toBeNull();
    });

    it('障害情報付きで対象者を作成できること', async () => {
      const clientData: CreateClientRequest = {
        firstName: '花子',
        lastName: '佐藤',
        firstNameKana: 'ハナコ',
        lastNameKana: 'サトウ',
        birthDate: new Date('1985-05-15'),
        gender: Gender.FEMALE,
        disabilityInfo: {
          handbookType: HandbookType.INTELLECTUAL,
          handbookGrade: 'B1',
          handbookIssueDate: new Date('2020-01-01'),
          handbookExpiryDate: new Date('2025-12-31'),
          supportLevel: 3,
          supportLevelIssueDate: new Date('2020-01-01'),
          supportLevelExpiryDate: new Date('2023-12-31'),
          issuingAuthority: '北九州市'
        }
      };

      const result = await clientService.createClient(clientData);

      expect(result).toBeDefined();
      expect(result.disabilityInfo).toBeDefined();
      expect(result.disabilityInfo!.handbookType).toBe(HandbookType.INTELLECTUAL);
      expect(result.disabilityInfo!.supportLevel).toBe(3);
    });

    it('同日に複数の対象者を作成した場合、連番が正しく付与されること', async () => {
      const clientData1: CreateClientRequest = {
        firstName: '一郎',
        lastName: '山田',
        birthDate: new Date('1990-01-01'),
        gender: Gender.MALE
      };

      const clientData2: CreateClientRequest = {
        firstName: '二郎',
        lastName: '山田',
        birthDate: new Date('1992-01-01'),
        gender: Gender.MALE
      };

      const result1 = await clientService.createClient(clientData1);
      const result2 = await clientService.createClient(clientData2);

      expect(result1.clientCode).toMatch(/001$/);
      expect(result2.clientCode).toMatch(/002$/);
    });
  });

  describe('updateClient', () => {
    let clientId: string;

    beforeEach(async () => {
      const clientData: CreateClientRequest = {
        firstName: '太郎',
        lastName: '田中',
        birthDate: new Date('1990-01-01'),
        gender: Gender.MALE
      };
      const client = await clientService.createClient(clientData);
      clientId = client.id;
    });

    it('基本情報を更新できること', async () => {
      const updateData = {
        firstName: '次郎',
        phone: '093-999-8888'
      };

      const result = await clientService.updateClient(clientId, updateData);

      expect(result.firstName).toBe('次郎');
      expect(result.lastName).toBe('田中'); // 変更されていない
      expect(result.phone).toBe('093-999-8888');
    });

    it('障害情報を新規追加できること', async () => {
      const updateData = {
        disabilityInfo: {
          handbookType: HandbookType.MENTAL,
          handbookGrade: '2級',
          handbookIssueDate: new Date('2023-01-01')
        }
      };

      const result = await clientService.updateClient(clientId, updateData);

      expect(result.disabilityInfo).toBeDefined();
      expect(result.disabilityInfo!.handbookType).toBe(HandbookType.MENTAL);
      expect(result.disabilityInfo!.handbookGrade).toBe('2級');
    });

    it('存在しない対象者の更新でエラーが発生すること', async () => {
      const nonExistentId = '00000000-0000-0000-0000-000000000000';
      const updateData = { firstName: '更新' };

      await expect(clientService.updateClient(nonExistentId, updateData))
        .rejects.toThrow('対象者が見つかりません');
    });
  });

  describe('getClient', () => {
    let clientId: string;

    beforeEach(async () => {
      const clientData: CreateClientRequest = {
        firstName: '太郎',
        lastName: '田中',
        birthDate: new Date('1990-01-01'),
        gender: Gender.MALE,
        disabilityInfo: {
          handbookType: HandbookType.INTELLECTUAL,
          handbookGrade: 'A',
          handbookIssueDate: new Date('2020-01-01'),
          supportLevel: 4
        }
      };
      const client = await clientService.createClient(clientData);
      clientId = client.id;
    });

    it('対象者詳細を取得できること', async () => {
      const result = await clientService.getClient(clientId);

      expect(result).toBeDefined();
      expect(result!.firstName).toBe('太郎');
      expect(result!.disabilityInfo).toBeDefined();
      expect(result!.age).toBeDefined();
    });

    it('存在しない対象者でnullが返されること', async () => {
      const nonExistentId = '00000000-0000-0000-0000-000000000000';
      const result = await clientService.getClient(nonExistentId);

      expect(result).toBeNull();
    });
  });

  describe('searchClients', () => {
    beforeEach(async () => {
      // テストデータを作成
      const clients = [
        {
          firstName: '太郎',
          lastName: '田中',
          birthDate: new Date('1990-01-01'),
          gender: Gender.MALE,
          disabilityInfo: {
            handbookType: HandbookType.INTELLECTUAL,
            handbookGrade: 'A',
            handbookIssueDate: new Date('2020-01-01'),
            supportLevel: 3
          }
        },
        {
          firstName: '花子',
          lastName: '佐藤',
          birthDate: new Date('1985-05-15'),
          gender: Gender.FEMALE,
          disabilityInfo: {
            handbookType: HandbookType.MENTAL,
            handbookGrade: '2級',
            handbookIssueDate: new Date('2021-01-01'),
            supportLevel: 5
          }
        },
        {
          firstName: '次郎',
          lastName: '山田',
          birthDate: new Date('2000-12-25'),
          gender: Gender.MALE
        }
      ];

      for (const clientData of clients) {
        await clientService.createClient(clientData);
      }
    });

    it('全対象者を取得できること', async () => {
      const result = await clientService.searchClients({});

      expect(result.clients).toHaveLength(3);
      expect(result.total).toBe(3);
      expect(result.totalPages).toBe(1);
    });

    it('名前で検索できること', async () => {
      const result = await clientService.searchClients({ name: '田中' });

      expect(result.clients).toHaveLength(1);
      expect(result.clients[0].lastName).toBe('田中');
    });

    it('手帳種別で絞り込みできること', async () => {
      const result = await clientService.searchClients({ 
        handbookType: HandbookType.INTELLECTUAL 
      });

      expect(result.clients).toHaveLength(1);
      expect(result.clients[0].disabilityInfo!.handbookType).toBe(HandbookType.INTELLECTUAL);
    });

    it('支援区分で絞り込みできること', async () => {
      const result = await clientService.searchClients({ supportLevel: 5 });

      expect(result.clients).toHaveLength(1);
      expect(result.clients[0].disabilityInfo!.supportLevel).toBe(5);
    });

    it('年齢範囲で絞り込みできること', async () => {
      const result = await clientService.searchClients({ 
        ageMin: 20, 
        ageMax: 30 
      });

      expect(result.clients).toHaveLength(1);
      expect(result.clients[0].firstName).toBe('次郎'); // 2000年生まれ = 24歳
    });

    it('ページネーションが正しく動作すること', async () => {
      const result = await clientService.searchClients({ 
        page: 1, 
        limit: 2 
      });

      expect(result.clients).toHaveLength(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(2);
      expect(result.totalPages).toBe(2);
    });
  });

  describe('deleteClient', () => {
    let clientId: string;

    beforeEach(async () => {
      const clientData: CreateClientRequest = {
        firstName: '太郎',
        lastName: '田中',
        birthDate: new Date('1990-01-01'),
        gender: Gender.MALE
      };
      const client = await clientService.createClient(clientData);
      clientId = client.id;
    });

    it('対象者を削除できること', async () => {
      await clientService.deleteClient(clientId);

      const result = await clientService.getClient(clientId);
      expect(result).toBeNull();
    });

    it('存在しない対象者の削除でエラーが発生すること', async () => {
      const nonExistentId = '00000000-0000-0000-0000-000000000000';

      await expect(clientService.deleteClient(nonExistentId))
        .rejects.toThrow('対象者が見つかりません');
    });
  });

  describe('getExpiryAlerts', () => {
    beforeEach(async () => {
      const today = new Date();
      const nearExpiry = new Date(today);
      nearExpiry.setDate(nearExpiry.getDate() + 30); // 30日後

      const farExpiry = new Date(today);
      farExpiry.setDate(farExpiry.getDate() + 180); // 180日後

      // 期限が近い対象者
      await clientService.createClient({
        firstName: '期限近',
        lastName: '対象者',
        birthDate: new Date('1990-01-01'),
        gender: Gender.MALE,
        disabilityInfo: {
          handbookType: HandbookType.INTELLECTUAL,
          handbookGrade: 'A',
          handbookIssueDate: new Date('2020-01-01'),
          handbookExpiryDate: nearExpiry,
          supportLevel: 3,
          supportLevelIssueDate: new Date('2020-01-01'),
          supportLevelExpiryDate: nearExpiry
        }
      });

      // 期限が遠い対象者
      await clientService.createClient({
        firstName: '期限遠',
        lastName: '対象者',
        birthDate: new Date('1990-01-01'),
        gender: Gender.MALE,
        disabilityInfo: {
          handbookType: HandbookType.MENTAL,
          handbookGrade: '2級',
          handbookIssueDate: new Date('2020-01-01'),
          handbookExpiryDate: farExpiry
        }
      });
    });

    it('有効期限アラートを取得できること', async () => {
      const alerts = await clientService.getExpiryAlerts(90);

      expect(alerts).toHaveLength(2); // 手帳と支援区分の2つのアラート
      expect(alerts[0].severity).toBe('critical'); // 30日以内なのでcritical
      expect(alerts[0].alertType).toBe('handbook');
      expect(alerts[1].alertType).toBe('supportLevel');
    });

    it('指定日数内のアラートのみ取得されること', async () => {
      const alerts = await clientService.getExpiryAlerts(60);

      expect(alerts).toHaveLength(2); // 30日後の期限なので含まれる
    });

    it('指定日数外のアラートは取得されないこと', async () => {
      const alerts = await clientService.getExpiryAlerts(20);

      expect(alerts).toHaveLength(0); // 30日後の期限なので含まれない
    });
  });

  describe('getClientStatistics', () => {
    beforeEach(async () => {
      // 統計用テストデータを作成
      const clients = [
        {
          firstName: '太郎',
          lastName: '田中',
          birthDate: new Date('1990-01-01'),
          gender: Gender.MALE,
          disabilityInfo: {
            handbookType: HandbookType.INTELLECTUAL,
            handbookGrade: 'A',
            handbookIssueDate: new Date('2020-01-01'),
            supportLevel: 3
          }
        },
        {
          firstName: '花子',
          lastName: '佐藤',
          birthDate: new Date('1985-05-15'),
          gender: Gender.FEMALE,
          disabilityInfo: {
            handbookType: HandbookType.MENTAL,
            handbookGrade: '2級',
            handbookIssueDate: new Date('2021-01-01'),
            supportLevel: 5
          }
        },
        {
          firstName: '次郎',
          lastName: '山田',
          birthDate: new Date('2000-12-25'),
          gender: Gender.MALE,
          disabilityInfo: {
            handbookType: HandbookType.INTELLECTUAL,
            handbookGrade: 'B',
            handbookIssueDate: new Date('2022-01-01'),
            supportLevel: 3
          }
        }
      ];

      for (const clientData of clients) {
        await clientService.createClient(clientData);
      }
    });

    it('統計情報を正しく取得できること', async () => {
      const stats = await clientService.getClientStatistics();

      expect(stats.total).toBe(3);
      expect(stats.byHandbookType[HandbookType.INTELLECTUAL]).toBe(2);
      expect(stats.byHandbookType[HandbookType.MENTAL]).toBe(1);
      expect(stats.bySupportLevel['区分3']).toBe(2);
      expect(stats.bySupportLevel['区分5']).toBe(1);
      expect(stats.recentlyAdded).toBe(3); // 全て最近追加
    });
  });
});