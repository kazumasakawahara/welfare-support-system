import { ClientService } from '../services/client.service';
import { MockPrismaClient, createTestClient, createTestUser } from './test-setup';

// Mock the Prisma client
const mockPrisma = new MockPrismaClient();
jest.mock('../config/database', () => ({
  prisma: mockPrisma
}));

describe('ClientService', () => {
  let clientService: ClientService;

  beforeEach(() => {
    clientService = new ClientService();
    jest.clearAllMocks();
  });

  describe('createClient', () => {
    it('新しい対象者を正常に作成できること', async () => {
      const clientData = {
        firstName: '太郎',
        lastName: '田中',
        firstNameKana: 'タロウ',
        lastNameKana: 'タナカ',
        dateOfBirth: new Date('1995-01-01'),
        gender: 'male' as const,
        address: '福岡県北九州市小倉北区',
        phoneNumber: '093-123-4567',
        emergencyContact: '093-123-4568',
        districtId: 'kitakyushu-kokura-kita',
        handbookType: 'intellectual' as const,
        handbookGrade: 'B1',
        handbookExpiry: new Date('2025-12-31'),
        supportLevel: 3,
        supportLevelExpiry: new Date('2025-06-30'),
        issuingAuthority: '北九州市'
      };

      const createdClient = createTestClient(clientData);
      mockPrisma.client.create.mockResolvedValue(createdClient);

      const result = await clientService.createClient(clientData);

      expect(result).toEqual(createdClient);
      expect(mockPrisma.client.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          firstName: clientData.firstName,
          lastName: clientData.lastName,
          districtId: clientData.districtId
        })
      });
    });

    it('必須フィールドが不足している場合にエラーを投げること', async () => {
      const incompleteData = {
        firstName: '太郎',
        // lastName が不足
        dateOfBirth: new Date('1995-01-01')
      };

      await expect(clientService.createClient(incompleteData as any))
        .rejects.toThrow('必須フィールドが不足しています');
    });

    it('無効な支援区分でエラーを投げること', async () => {
      const clientData = createTestClient({
        supportLevel: 7 // 無効な支援区分
      });

      await expect(clientService.createClient(clientData as any))
        .rejects.toThrow('支援区分は1-6の範囲で指定してください');
    });
  });

  describe('getClient', () => {
    it('対象者IDで対象者を取得できること', async () => {
      const client = createTestClient();
      mockPrisma.client.findUnique.mockResolvedValue(client);

      const result = await clientService.getClient(client.id);

      expect(result).toEqual(client);
      expect(mockPrisma.client.findUnique).toHaveBeenCalledWith({
        where: { id: client.id },
        include: expect.any(Object)
      });
    });

    it('存在しない対象者IDでnullを返すこと', async () => {
      mockPrisma.client.findUnique.mockResolvedValue(null);

      const result = await clientService.getClient('non-existent-id');

      expect(result).toBeNull();
    });
  });

  describe('updateClient', () => {
    it('対象者情報を正常に更新できること', async () => {
      const clientId = 'test-client-1';
      const updateData = {
        firstName: '次郎',
        phoneNumber: '093-999-8888'
      };

      const existingClient = createTestClient({ id: clientId });
      const updatedClient = { ...existingClient, ...updateData };

      mockPrisma.client.findUnique.mockResolvedValue(existingClient);
      mockPrisma.client.update.mockResolvedValue(updatedClient);

      const result = await clientService.updateClient(clientId, updateData);

      expect(result).toEqual(updatedClient);
      expect(mockPrisma.client.update).toHaveBeenCalledWith({
        where: { id: clientId },
        data: updateData,
        include: expect.any(Object)
      });
    });

    it('存在しない対象者の更新でエラーを投げること', async () => {
      const clientId = 'non-existent-id';
      const updateData = { firstName: '次郎' };

      mockPrisma.client.findUnique.mockResolvedValue(null);

      await expect(clientService.updateClient(clientId, updateData))
        .rejects.toThrow('対象者が見つかりません');
    });
  });

  describe('deleteClient', () => {
    it('対象者を正常に削除できること', async () => {
      const clientId = 'test-client-1';
      const client = createTestClient({ id: clientId });

      mockPrisma.client.findUnique.mockResolvedValue(client);
      mockPrisma.client.delete.mockResolvedValue(client);

      const result = await clientService.deleteClient(clientId);

      expect(result).toBe(true);
      expect(mockPrisma.client.delete).toHaveBeenCalledWith({
        where: { id: clientId }
      });
    });

    it('存在しない対象者の削除でエラーを投げること', async () => {
      const clientId = 'non-existent-id';

      mockPrisma.client.findUnique.mockResolvedValue(null);

      await expect(clientService.deleteClient(clientId))
        .rejects.toThrow('対象者が見つかりません');
    });
  });

  describe('searchClients', () => {
    it('検索条件に基づいて対象者を検索できること', async () => {
      const searchCriteria = {
        name: '田中',
        districtId: 'kitakyushu-kokura-kita',
        handbookType: 'intellectual' as const,
        supportLevel: 3
      };

      const clients = [
        createTestClient({ lastName: '田中', firstName: '太郎' }),
        createTestClient({ lastName: '田中', firstName: '花子' })
      ];

      mockPrisma.client.findMany.mockResolvedValue(clients);

      const result = await clientService.searchClients(searchCriteria);

      expect(result).toEqual(clients);
      expect(mockPrisma.client.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { firstName: { contains: '田中' } },
            { lastName: { contains: '田中' } }
          ]),
          districtId: searchCriteria.districtId,
          handbookType: searchCriteria.handbookType,
          supportLevel: searchCriteria.supportLevel
        }),
        include: expect.any(Object),
        orderBy: { updatedAt: 'desc' }
      });
    });

    it('空の検索条件で全対象者を取得できること', async () => {
      const clients = [
        createTestClient({ id: 'client-1' }),
        createTestClient({ id: 'client-2' })
      ];

      mockPrisma.client.findMany.mockResolvedValue(clients);

      const result = await clientService.searchClients({});

      expect(result).toEqual(clients);
      expect(mockPrisma.client.findMany).toHaveBeenCalledWith({
        where: {},
        include: expect.any(Object),
        orderBy: { updatedAt: 'desc' }
      });
    });
  });

  describe('getClientStatistics', () => {
    it('対象者統計情報を正しく取得できること', async () => {
      const mockStats = [
        { districtId: 'kitakyushu-kokura-kita', _count: { id: 15 } },
        { districtId: 'kitakyushu-kokura-minami', _count: { id: 12 } }
      ];

      const mockHandbookStats = [
        { handbookType: 'intellectual', _count: { id: 20 } },
        { handbookType: 'mental', _count: { id: 7 } }
      ];

      const mockSupportLevelStats = [
        { supportLevel: 1, _count: { id: 3 } },
        { supportLevel: 2, _count: { id: 8 } },
        { supportLevel: 3, _count: { id: 10 } },
        { supportLevel: 4, _count: { id: 4 } },
        { supportLevel: 5, _count: { id: 2 } }
      ];

      mockPrisma.client.groupBy
        .mockResolvedValueOnce(mockStats)
        .mockResolvedValueOnce(mockHandbookStats)
        .mockResolvedValueOnce(mockSupportLevelStats);

      mockPrisma.client.findMany.mockResolvedValue([
        createTestClient({ handbookExpiry: new Date('2024-12-31') }),
        createTestClient({ supportLevelExpiry: new Date('2024-11-30') })
      ]);

      const result = await clientService.getClientStatistics();

      expect(result).toEqual({
        total: 27,
        byDistrict: {
          'kitakyushu-kokura-kita': 15,
          'kitakyushu-kokura-minami': 12
        },
        byHandbookType: {
          intellectual: 20,
          mental: 7
        },
        bySupportLevel: {
          1: 3,
          2: 8,
          3: 10,
          4: 4,
          5: 2
        },
        expiringHandbooks: 1,
        expiringSupportLevels: 1
      });
    });
  });

  describe('getExpiringItems', () => {
    it('期限切れ間近のアイテムを正しく取得できること', async () => {
      const now = new Date();
      const soonExpiring = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30日後

      const clients = [
        createTestClient({
          id: 'client-1',
          firstName: '太郎',
          lastName: '田中',
          handbookExpiry: soonExpiring
        }),
        createTestClient({
          id: 'client-2',
          firstName: '花子',
          lastName: '佐藤',
          supportLevelExpiry: soonExpiring
        })
      ];

      mockPrisma.client.findMany.mockResolvedValue(clients);

      const result = await clientService.getExpiringItems(60); // 60日以内

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        clientId: 'client-1',
        clientName: '田中 太郎',
        type: 'handbook',
        expiryDate: soonExpiring,
        daysUntilExpiry: expect.any(Number)
      });
    });
  });

  describe('北九州市特有の機能', () => {
    it('北九州市の行政区で対象者をフィルタリングできること', async () => {
      const kitakyushuDistricts = [
        'kitakyushu-moji',
        'kitakyushu-kokura-kita',
        'kitakyushu-kokura-minami',
        'kitakyushu-wakamatsu',
        'kitakyushu-yahata-higashi',
        'kitakyushu-yahata-nishi',
        'kitakyushu-tobata'
      ];

      const clients = kitakyushuDistricts.map((district, index) =>
        createTestClient({
          id: `client-${index + 1}`,
          districtId: district
        })
      );

      mockPrisma.client.findMany.mockResolvedValue(clients);

      const result = await clientService.searchClients({
        districtIds: kitakyushuDistricts
      });

      expect(result).toHaveLength(7);
      expect(mockPrisma.client.findMany).toHaveBeenCalledWith({
        where: {
          districtId: { in: kitakyushuDistricts }
        },
        include: expect.any(Object),
        orderBy: { updatedAt: 'desc' }
      });
    });

    it('北九州市の障害福祉課情報を含む対象者データを取得できること', async () => {
      const client = createTestClient({
        issuingAuthority: '北九州市',
        districtId: 'kitakyushu-kokura-kita'
      });

      mockPrisma.client.findUnique.mockResolvedValue(client);

      const result = await clientService.getClient(client.id);

      expect(result?.issuingAuthority).toBe('北九州市');
      expect(result?.districtId).toBe('kitakyushu-kokura-kita');
    });
  });
});