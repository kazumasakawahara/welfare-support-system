import apiService from './api';
import { API_ENDPOINTS } from '@/utils/constants';
import { 
  SupportRecord, 
  CreateRecordRequest, 
  UpdateRecordRequest, 
  RecordSearchCriteria 
} from '@/types/record';
import { PaginatedResponse, PaginationParams } from '@/types/api';
import mockRecordService from './mockRecordService';

// 開発環境でモックサービスを使用するかどうか
const USE_MOCK_SERVICE = import.meta.env.VITE_USE_MOCK_RECORD_SERVICE === 'true' || 
                        import.meta.env.DEV;

class RecordService {
  async getRecords(params?: PaginationParams): Promise<PaginatedResponse<SupportRecord>> {
    if (USE_MOCK_SERVICE) {
      return mockRecordService.getRecords(params);
    }

    try {
      const response = await apiService.get<PaginatedResponse<SupportRecord>>(
        API_ENDPOINTS.RECORDS.BASE,
        { params }
      );
      
      if (response.success && response.data) {
        return response.data;
      }
      
      throw new Error(response.message || '記録一覧の取得に失敗しました');
    } catch (error) {
      console.error('Record service error:', error);
      console.warn('APIエラーのためモックサービスを使用します');
      return mockRecordService.getRecords(params);
    }
  }

  async getRecord(id: string): Promise<SupportRecord> {
    if (USE_MOCK_SERVICE) {
      return mockRecordService.getRecord(id);
    }

    try {
      const response = await apiService.get<SupportRecord>(`${API_ENDPOINTS.RECORDS.BASE}/${id}`);
      
      if (response.success && response.data) {
        return response.data;
      }
      
      throw new Error(response.message || '記録の取得に失敗しました');
    } catch (error) {
      console.error('Get record error:', error);
      console.warn('APIエラーのためモックサービスを使用します');
      return mockRecordService.getRecord(id);
    }
  }

  async createRecord(record: CreateRecordRequest): Promise<SupportRecord> {
    if (USE_MOCK_SERVICE) {
      return mockRecordService.createRecord(record);
    }

    try {
      const response = await apiService.post<SupportRecord>(
        API_ENDPOINTS.RECORDS.BASE,
        record
      );
      
      if (response.success && response.data) {
        return response.data;
      }
      
      throw new Error(response.message || '記録の作成に失敗しました');
    } catch (error) {
      console.error('Create record error:', error);
      throw new Error('記録の作成に失敗しました');
    }
  }

  async updateRecord(id: string, updates: UpdateRecordRequest): Promise<SupportRecord> {
    if (USE_MOCK_SERVICE) {
      return mockRecordService.updateRecord(id, updates);
    }

    try {
      const response = await apiService.put<SupportRecord>(
        `${API_ENDPOINTS.RECORDS.BASE}/${id}`,
        updates
      );
      
      if (response.success && response.data) {
        return response.data;
      }
      
      throw new Error(response.message || '記録の更新に失敗しました');
    } catch (error) {
      console.error('Update record error:', error);
      throw new Error('記録の更新に失敗しました');
    }
  }

  async deleteRecord(id: string): Promise<void> {
    if (USE_MOCK_SERVICE) {
      return mockRecordService.deleteRecord(id);
    }

    try {
      const response = await apiService.delete(`${API_ENDPOINTS.RECORDS.BASE}/${id}`);
      
      if (!response.success) {
        throw new Error(response.message || '記録の削除に失敗しました');
      }
    } catch (error) {
      console.error('Delete record error:', error);
      throw new Error('記録の削除に失敗しました');
    }
  }

  async searchRecords(criteria: RecordSearchCriteria): Promise<SupportRecord[]> {
    if (USE_MOCK_SERVICE) {
      return mockRecordService.searchRecords(criteria);
    }

    try {
      const response = await apiService.post<SupportRecord[]>(
        API_ENDPOINTS.RECORDS.SEARCH,
        criteria
      );
      
      if (response.success && response.data) {
        return response.data;
      }
      
      throw new Error(response.message || '記録の検索に失敗しました');
    } catch (error) {
      console.error('Search records error:', error);
      console.warn('APIエラーのためモックサービスを使用します');
      return mockRecordService.searchRecords(criteria);
    }
  }

  async getCommonTags(): Promise<string[]> {
    if (USE_MOCK_SERVICE) {
      return mockRecordService.getCommonTags();
    }

    try {
      const response = await apiService.get<string[]>(`${API_ENDPOINTS.RECORDS.BASE}/tags`);
      
      if (response.success && response.data) {
        return response.data;
      }
      
      throw new Error(response.message || 'タグ一覧の取得に失敗しました');
    } catch (error) {
      console.error('Get tags error:', error);
      console.warn('APIエラーのためモックサービスを使用します');
      return mockRecordService.getCommonTags();
    }
  }

  async getAvailableClients(): Promise<{ id: string; name: string }[]> {
    if (USE_MOCK_SERVICE) {
      return mockRecordService.getAvailableClients();
    }

    try {
      const response = await apiService.get<{ id: string; name: string }[]>('/clients/simple');
      
      if (response.success && response.data) {
        return response.data;
      }
      
      throw new Error(response.message || '対象者一覧の取得に失敗しました');
    } catch (error) {
      console.error('Get clients error:', error);
      console.warn('APIエラーのためモックサービスを使用します');
      return mockRecordService.getAvailableClients();
    }
  }
}

export default new RecordService();