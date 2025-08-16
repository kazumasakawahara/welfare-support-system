import { SupportRecord, CreateRecordRequest, UpdateRecordRequest, RecordSearchCriteria } from '@/types/record';
import { PaginatedResponse, PaginationParams } from '@/types/api';

// モックデータ
const mockRecords: SupportRecord[] = [
  {
    id: 'record-1',
    clientId: 'client-1',
    supporterId: 'supporter-1',
    title: '就労支援での良い進展',
    content: '**今日の活動**\n\n田中さんが作業に積極的に取り組んでいました。\n\n• 集中力が向上している\n• 他の利用者との協調性も見られる\n• 作業効率が20%向上\n\n継続して支援していきます。',
    category: 'positive',
    tags: ['就労支援', '作業効率', '協調性'],
    date: new Date('2024-01-15'),
    createdAt: new Date('2024-01-15T10:30:00'),
    updatedAt: new Date('2024-01-15T10:30:00'),
  },
  {
    id: 'record-2',
    clientId: 'client-1',
    supporterId: 'supporter-1',
    title: 'コミュニケーションの課題',
    content: '**発生した問題**\n\n他の利用者との間でトラブルが発生しました。\n\n• 作業分担について意見の相違\n• 感情的になってしまった\n• 作業が一時中断\n\n**対応が必要**\n明日、個別面談を実施予定です。',
    category: 'issue',
    tags: ['コミュニケーション', '対人関係', '個別面談'],
    date: new Date('2024-01-14'),
    createdAt: new Date('2024-01-14T14:20:00'),
    updatedAt: new Date('2024-01-14T14:20:00'),
  },
  {
    id: 'record-3',
    clientId: 'client-1',
    supporterId: 'supporter-1',
    title: 'コミュニケーション課題への対応',
    content: '**実施した対応**\n\n昨日の問題について個別面談を実施しました。\n\n• 本人の気持ちを丁寧に聞き取り\n• 相手の立場についても説明\n• 今後の対応方法を一緒に考えた\n\n**結果**\n理解を示し、謝罪の意思を表明されました。',
    category: 'response',
    tags: ['個別面談', '問題解決', 'フォローアップ'],
    date: new Date('2024-01-15'),
    createdAt: new Date('2024-01-15T16:45:00'),
    updatedAt: new Date('2024-01-15T16:45:00'),
  },
  {
    id: 'record-4',
    clientId: 'client-2',
    supporterId: 'supporter-2',
    title: '新しいサービス利用開始',
    content: '**サービス利用開始**\n\n鈴木さんが就労継続支援B型の利用を開始しました。\n\n• 初日のオリエンテーション実施\n• 作業内容の説明\n• 他の利用者との顔合わせ\n\n緊張されていましたが、意欲的に参加されていました。',
    category: 'general',
    tags: ['サービス開始', 'オリエンテーション', '就労継続支援B型'],
    date: new Date('2024-01-12'),
    createdAt: new Date('2024-01-12T09:15:00'),
    updatedAt: new Date('2024-01-12T09:15:00'),
  },
  {
    id: 'record-5',
    clientId: 'client-2',
    supporterId: 'supporter-2',
    title: '体調管理の改善',
    content: '**体調面での改善**\n\n鈴木さんの体調管理が改善されています。\n\n• 規則正しい生活リズムが定着\n• 服薬管理も適切に実施\n• 疲労感の訴えが減少\n\n**今後の方針**\n現在の生活リズムを維持できるよう支援を継続します。',
    category: 'positive',
    tags: ['体調管理', '生活リズム', '服薬管理'],
    date: new Date('2024-01-13'),
    createdAt: new Date('2024-01-13T11:20:00'),
    updatedAt: new Date('2024-01-13T11:20:00'),
  },
  {
    id: 'record-6',
    clientId: 'client-3',
    supporterId: 'supporter-1',
    title: '移動支援の利用状況',
    content: '**移動支援の状況**\n\n山田さんの移動支援利用状況について報告します。\n\n• 週3回の通院支援を実施\n• 公共交通機関の利用練習も開始\n• 徐々に一人での移動に慣れてきている\n\n自立に向けて順調に進んでいます。',
    category: 'general',
    tags: ['移動支援', '通院', '自立支援'],
    date: new Date('2024-01-11'),
    createdAt: new Date('2024-01-11T15:30:00'),
    updatedAt: new Date('2024-01-11T15:30:00'),
  },
];

// よく使用されるタグ
const commonTags = [
  '就労支援', '生活支援', '移動支援', '体調管理', 'コミュニケーション',
  '対人関係', '作業効率', '自立支援', '個別面談', '服薬管理',
  '生活リズム', 'フォローアップ', '問題解決', 'オリエンテーション',
];

class MockRecordService {
  private delay(ms: number = 500): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async getRecords(params?: PaginationParams): Promise<PaginatedResponse<SupportRecord>> {
    await this.delay();
    
    const page = (params?.page || 1) - 1; // 0ベースに変換
    const limit = params?.limit || 10;
    const startIndex = page * limit;
    const endIndex = startIndex + limit;
    
    // 日付順でソート（新しい順）
    const sortedRecords = [...mockRecords].sort((a, b) => 
      new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    
    const paginatedRecords = sortedRecords.slice(startIndex, endIndex);
    
    return {
      data: paginatedRecords,
      total: mockRecords.length,
      page: page + 1, // 1ベースに戻す
      limit,
      totalPages: Math.ceil(mockRecords.length / limit),
    };
  }

  async getRecord(id: string): Promise<SupportRecord> {
    await this.delay();
    
    const record = mockRecords.find(r => r.id === id);
    if (!record) {
      throw new Error('記録が見つかりません');
    }
    
    return record;
  }

  async searchRecords(criteria: RecordSearchCriteria): Promise<SupportRecord[]> {
    await this.delay();
    
    let filteredRecords = [...mockRecords];
    
    // キーワード検索
    if (criteria.keyword) {
      const searchTerm = criteria.keyword.toLowerCase();
      filteredRecords = filteredRecords.filter(record => 
        record.title.toLowerCase().includes(searchTerm) ||
        record.content.toLowerCase().includes(searchTerm) ||
        record.tags.some(tag => tag.toLowerCase().includes(searchTerm))
      );
    }
    
    // 対象者検索
    if (criteria.clientId) {
      filteredRecords = filteredRecords.filter(record => 
        record.clientId === criteria.clientId
      );
    }
    
    // 支援者検索
    if (criteria.supporterId) {
      filteredRecords = filteredRecords.filter(record => 
        record.supporterId === criteria.supporterId
      );
    }
    
    // カテゴリ検索
    if (criteria.category) {
      filteredRecords = filteredRecords.filter(record => 
        record.category === criteria.category
      );
    }
    
    // タグ検索
    if (criteria.tags && criteria.tags.length > 0) {
      filteredRecords = filteredRecords.filter(record => 
        criteria.tags!.some(tag => record.tags.includes(tag))
      );
    }
    
    // 日付範囲検索
    if (criteria.dateFrom) {
      filteredRecords = filteredRecords.filter(record => 
        new Date(record.date) >= criteria.dateFrom!
      );
    }
    
    if (criteria.dateTo) {
      filteredRecords = filteredRecords.filter(record => 
        new Date(record.date) <= criteria.dateTo!
      );
    }
    
    // 日付順でソート（新しい順）
    filteredRecords.sort((a, b) => 
      new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    
    return filteredRecords;
  }

  async createRecord(recordData: CreateRecordRequest): Promise<SupportRecord> {
    await this.delay();
    
    const newRecord: SupportRecord = {
      id: `record-${Date.now()}`,
      ...recordData,
      supporterId: 'current-user-id', // 実際の実装では現在のユーザーIDを使用
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    mockRecords.unshift(newRecord); // 先頭に追加
    
    return newRecord;
  }

  async updateRecord(id: string, updates: UpdateRecordRequest): Promise<SupportRecord> {
    await this.delay();
    
    const recordIndex = mockRecords.findIndex(r => r.id === id);
    if (recordIndex === -1) {
      throw new Error('記録が見つかりません');
    }
    
    const existingRecord = mockRecords[recordIndex];
    const updatedRecord: SupportRecord = {
      ...existingRecord,
      ...updates,
      updatedAt: new Date(),
    };
    
    mockRecords[recordIndex] = updatedRecord;
    
    return updatedRecord;
  }

  async deleteRecord(id: string): Promise<void> {
    await this.delay();
    
    const recordIndex = mockRecords.findIndex(r => r.id === id);
    if (recordIndex === -1) {
      throw new Error('記録が見つかりません');
    }
    
    mockRecords.splice(recordIndex, 1);
  }

  async getCommonTags(): Promise<string[]> {
    await this.delay(200);
    return commonTags;
  }

  async getAvailableClients(): Promise<{ id: string; name: string }[]> {
    await this.delay(200);
    return [
      { id: 'client-1', name: '田中太郎' },
      { id: 'client-2', name: '鈴木花子' },
      { id: 'client-3', name: '山田次郎' },
      { id: 'client-4', name: '渡辺美咲' },
      { id: 'client-5', name: '小林健一' },
    ];
  }
}

export default new MockRecordService();