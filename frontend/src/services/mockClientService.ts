import { Client, SearchCriteria } from '@/types/client';
import { PaginatedResponse, PaginationParams } from '@/types/api';
import { KITAKYUSHU_WARDS } from '@/utils/constants';

// モックデータ
const mockClients: Client[] = [
  {
    id: 'client-1',
    personalInfo: {
      firstName: '太郎',
      lastName: '田中',
      firstNameKana: 'タロウ',
      lastNameKana: 'タナカ',
      birthDate: new Date('1990-04-15'),
      gender: 'male',
      address: {
        postalCode: '803-0812',
        prefecture: '福岡県',
        city: '北九州市',
        ward: '小倉北区',
        streetAddress: '室町1-1-1',
        building: 'リバーウォーク北九州 3F',
      },
      phoneNumber: '093-123-4567',
      emergencyContact: {
        name: '田中 花子',
        relationship: '配偶者',
        phoneNumber: '093-123-4568',
      },
    },
    disabilityInfo: {
      handbookType: 'intellectual',
      handbookGrade: 'A',
      handbookExpiry: new Date('2025-03-31'),
      supportLevel: 3,
      supportLevelExpiry: new Date('2024-12-31'),
      issuingAuthority: '北九州市',
    },
    administrativeInfo: {
      assignedWard: '小倉北区',
      caseworker: '佐藤 一郎',
      caseworkerContact: '093-582-2222',
      lastAssessment: new Date('2024-01-15'),
      nextAssessment: new Date('2025-01-15'),
    },
    createdAt: new Date('2023-04-01'),
    updatedAt: new Date('2024-01-15'),
  },
  {
    id: 'client-2',
    personalInfo: {
      firstName: '花子',
      lastName: '鈴木',
      firstNameKana: 'ハナコ',
      lastNameKana: 'スズキ',
      birthDate: new Date('1985-08-22'),
      gender: 'female',
      address: {
        postalCode: '806-0021',
        prefecture: '福岡県',
        city: '北九州市',
        ward: '八幡西区',
        streetAddress: '黒崎3-15-3',
      },
      phoneNumber: '093-456-7890',
    },
    disabilityInfo: {
      handbookType: 'mental',
      handbookGrade: '2級',
      handbookExpiry: new Date('2025-06-30'),
      supportLevel: 4,
      supportLevelExpiry: new Date('2024-11-30'),
      issuingAuthority: '北九州市',
    },
    administrativeInfo: {
      assignedWard: '八幡西区',
      caseworker: '高橋 美咲',
      caseworkerContact: '093-642-3333',
      lastAssessment: new Date('2024-02-10'),
      nextAssessment: new Date('2025-02-10'),
    },
    createdAt: new Date('2023-05-15'),
    updatedAt: new Date('2024-02-10'),
  },
  {
    id: 'client-3',
    personalInfo: {
      firstName: '次郎',
      lastName: '山田',
      firstNameKana: 'ジロウ',
      lastNameKana: 'ヤマダ',
      birthDate: new Date('1978-12-03'),
      gender: 'male',
      address: {
        postalCode: '801-0841',
        prefecture: '福岡県',
        city: '北九州市',
        ward: '門司区',
        streetAddress: '大里本町3-5-7',
      },
      phoneNumber: '093-789-0123',
      emergencyContact: {
        name: '山田 恵子',
        relationship: '母',
        phoneNumber: '093-789-0124',
      },
    },
    disabilityInfo: {
      handbookType: 'physical',
      handbookGrade: '1級',
      handbookExpiry: new Date('2026-01-31'),
      supportLevel: 6,
      supportLevelExpiry: new Date('2025-01-31'),
      issuingAuthority: '北九州市',
    },
    administrativeInfo: {
      assignedWard: '門司区',
      caseworker: '伊藤 健太',
      caseworkerContact: '093-331-4444',
      lastAssessment: new Date('2023-12-20'),
      nextAssessment: new Date('2024-12-20'),
    },
    createdAt: new Date('2023-03-10'),
    updatedAt: new Date('2023-12-20'),
  },
  {
    id: 'client-4',
    personalInfo: {
      firstName: '美咲',
      lastName: '渡辺',
      firstNameKana: 'ミサキ',
      lastNameKana: 'ワタナベ',
      birthDate: new Date('1992-06-18'),
      gender: 'female',
      address: {
        postalCode: '808-0034',
        prefecture: '福岡県',
        city: '北九州市',
        ward: '若松区',
        streetAddress: '本町3-13-1',
      },
      phoneNumber: '093-234-5678',
    },
    disabilityInfo: {
      handbookType: 'intellectual',
      handbookGrade: 'B1',
      handbookExpiry: new Date('2025-09-30'),
      supportLevel: 2,
      supportLevelExpiry: new Date('2025-03-31'),
      issuingAuthority: '北九州市',
    },
    administrativeInfo: {
      assignedWard: '若松区',
      caseworker: '中村 雅子',
      caseworkerContact: '093-761-5555',
      lastAssessment: new Date('2024-03-05'),
      nextAssessment: new Date('2025-03-05'),
    },
    createdAt: new Date('2023-06-20'),
    updatedAt: new Date('2024-03-05'),
  },
  {
    id: 'client-5',
    personalInfo: {
      firstName: '健一',
      lastName: '小林',
      firstNameKana: 'ケンイチ',
      lastNameKana: 'コバヤシ',
      birthDate: new Date('1980-11-30'),
      gender: 'male',
      address: {
        postalCode: '805-0071',
        prefecture: '福岡県',
        city: '北九州市',
        ward: '八幡東区',
        streetAddress: '西本町4-3-8',
      },
      phoneNumber: '093-345-6789',
      emergencyContact: {
        name: '小林 由美',
        relationship: '配偶者',
        phoneNumber: '093-345-6790',
      },
    },
    disabilityInfo: {
      handbookType: 'mental',
      handbookGrade: '3級',
      handbookExpiry: new Date('2024-12-31'),
      supportLevel: 1,
      supportLevelExpiry: new Date('2024-10-31'),
      issuingAuthority: '北九州市',
    },
    administrativeInfo: {
      assignedWard: '八幡東区',
      caseworker: '松本 正樹',
      caseworkerContact: '093-671-6666',
      lastAssessment: new Date('2023-11-15'),
      nextAssessment: new Date('2024-11-15'),
    },
    createdAt: new Date('2023-02-28'),
    updatedAt: new Date('2023-11-15'),
  },
];

class MockClientService {
  private delay(ms: number = 500): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async getClients(params?: PaginationParams): Promise<PaginatedResponse<Client>> {
    await this.delay();
    
    const page = (params?.page || 1) - 1; // 0ベースに変換
    const limit = params?.limit || 10;
    const startIndex = page * limit;
    const endIndex = startIndex + limit;
    
    const paginatedClients = mockClients.slice(startIndex, endIndex);
    
    return {
      data: paginatedClients,
      total: mockClients.length,
      page: page + 1, // 1ベースに戻す
      limit,
      totalPages: Math.ceil(mockClients.length / limit),
    };
  }

  async getClient(id: string): Promise<Client> {
    await this.delay();
    
    const client = mockClients.find(c => c.id === id);
    if (!client) {
      throw new Error('対象者が見つかりません');
    }
    
    return client;
  }

  async searchClients(criteria: SearchCriteria): Promise<Client[]> {
    await this.delay();
    
    console.log('MockClientService: searchClients called with criteria:', criteria);
    let filteredClients = [...mockClients];
    console.log('MockClientService: Initial client count:', filteredClients.length);
    
    // 名前検索（部分一致、1文字から検索可能）
    if (criteria.name && criteria.name.trim().length > 0) {
      const searchTerm = criteria.name.toLowerCase().trim();
      filteredClients = filteredClients.filter(client => {
        const fullName = `${client.personalInfo.lastName}${client.personalInfo.firstName}`.toLowerCase();
        const fullNameKana = `${client.personalInfo.lastNameKana}${client.personalInfo.firstNameKana}`.toLowerCase();
        const fullNameWithSpace = `${client.personalInfo.lastName} ${client.personalInfo.firstName}`.toLowerCase();
        const fullNameKanaWithSpace = `${client.personalInfo.lastNameKana} ${client.personalInfo.firstNameKana}`.toLowerCase();
        
        return fullName.includes(searchTerm) ||
               fullNameKana.includes(searchTerm) ||
               fullNameWithSpace.includes(searchTerm) ||
               fullNameKanaWithSpace.includes(searchTerm) ||
               client.personalInfo.firstName.toLowerCase().includes(searchTerm) ||
               client.personalInfo.lastName.toLowerCase().includes(searchTerm) ||
               client.personalInfo.firstNameKana.toLowerCase().includes(searchTerm) ||
               client.personalInfo.lastNameKana.toLowerCase().includes(searchTerm);
      });
    }
    
    // 区検索
    if (criteria.ward) {
      filteredClients = filteredClients.filter(client => 
        client.personalInfo.address.ward === criteria.ward
      );
    }
    
    // 手帳種別検索
    if (criteria.handbookType) {
      filteredClients = filteredClients.filter(client => 
        client.disabilityInfo.handbookType === criteria.handbookType
      );
    }
    
    // 支援区分検索
    if (criteria.supportLevel) {
      filteredClients = filteredClients.filter(client => 
        client.disabilityInfo.supportLevel === criteria.supportLevel
      );
    }
    
    // 期限状況検索
    if (criteria.expiryStatus) {
      const now = new Date();
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
      
      filteredClients = filteredClients.filter(client => {
        const handbookExpiry = new Date(client.disabilityInfo.handbookExpiry);
        const supportLevelExpiry = new Date(client.disabilityInfo.supportLevelExpiry);
        
        switch (criteria.expiryStatus) {
          case 'expiring_soon':
            return handbookExpiry <= thirtyDaysFromNow || supportLevelExpiry <= thirtyDaysFromNow;
          case 'handbook_expiring':
            return handbookExpiry <= thirtyDaysFromNow && handbookExpiry >= now;
          case 'support_level_expiring':
            return supportLevelExpiry <= thirtyDaysFromNow && supportLevelExpiry >= now;
          case 'expired':
            return handbookExpiry < now || supportLevelExpiry < now;
          default:
            return true;
        }
      });
    }

    // 期限切れ間近検索（緊急アラート）
    if (criteria.expiryAlert) {
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
      
      filteredClients = filteredClients.filter(client => {
        const handbookExpiry = new Date(client.disabilityInfo.handbookExpiry);
        const supportLevelExpiry = new Date(client.disabilityInfo.supportLevelExpiry);
        
        return handbookExpiry <= sevenDaysFromNow || supportLevelExpiry <= sevenDaysFromNow;
      });
    }
    
    console.log('MockClientService: Filtered client count:', filteredClients.length);
    return filteredClients;
  }

  async createClient(clientData: any): Promise<Client> {
    await this.delay();
    
    // 新しいクライアントを作成
    const newClient: Client = {
      id: `client-${Date.now()}`,
      personalInfo: clientData.personalInfo,
      disabilityInfo: clientData.disabilityInfo,
      administrativeInfo: clientData.administrativeInfo,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    // モックデータに追加（実際のアプリでは永続化されない）
    mockClients.push(newClient);
    
    return newClient;
  }

  async updateClient(id: string, updates: any): Promise<Client> {
    await this.delay();
    
    const clientIndex = mockClients.findIndex(c => c.id === id);
    if (clientIndex === -1) {
      throw new Error('対象者が見つかりません');
    }
    
    // 既存のクライアントを更新
    const existingClient = mockClients[clientIndex];
    const updatedClient: Client = {
      ...existingClient,
      personalInfo: updates.personalInfo || existingClient.personalInfo,
      disabilityInfo: updates.disabilityInfo || existingClient.disabilityInfo,
      administrativeInfo: updates.administrativeInfo || existingClient.administrativeInfo,
      updatedAt: new Date(),
    };
    
    mockClients[clientIndex] = updatedClient;
    
    return updatedClient;
  }

  async deleteClient(id: string): Promise<void> {
    await this.delay();
    
    const clientIndex = mockClients.findIndex(c => c.id === id);
    if (clientIndex === -1) {
      throw new Error('対象者が見つかりません');
    }
    
    // モックデータから削除
    mockClients.splice(clientIndex, 1);
  }
}

export default new MockClientService();