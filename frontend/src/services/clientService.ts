import apiService from './api';
import { API_ENDPOINTS } from '@/utils/constants';
import { 
  Client, 
  CreateClientRequest, 
  UpdateClientRequest, 
  SearchCriteria 
} from '@/types/client';
import { PaginatedResponse, PaginationParams } from '@/types/api';
import { 
  BackendClient, 
  transformBackendClientToFrontend, 
  transformBackendSearchResult 
} from './dataTransform';
import mockClientService from './mockClientService';

// 開発環境でモックサービスを使用するかどうか
const USE_MOCK_SERVICE = true; // 強制的にモックサービスを使用

class ClientService {
  async getClients(params?: PaginationParams): Promise<PaginatedResponse<Client>> {
    if (USE_MOCK_SERVICE) {
      return mockClientService.getClients(params);
    }

    try {
      // バックエンドAPIは検索エンドポイントを使用し、空の検索条件で全件取得
      const searchParams = {
        page: params?.page || 1,
        limit: params?.limit || 10,
        sortBy: params?.sortBy || 'createdAt',
        sortOrder: params?.sortOrder || 'desc',
      };

      const response = await apiService.get<{
        clients: BackendClient[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>(API_ENDPOINTS.CLIENTS.BASE, { params: searchParams });
      
      if (response.success && response.data) {
        return transformBackendSearchResult(response.data);
      }
      
      throw new Error(response.message || '対象者一覧の取得に失敗しました');
    } catch (error) {
      console.error('Client service error:', error);
      // APIエラーの場合はモックサービスにフォールバック
      console.warn('APIエラーのためモックサービスを使用します');
      return mockClientService.getClients(params);
    }
  }

  async getClient(id: string): Promise<Client> {
    if (USE_MOCK_SERVICE) {
      return mockClientService.getClient(id);
    }

    try {
      const response = await apiService.get<BackendClient>(`${API_ENDPOINTS.CLIENTS.BASE}/${id}`);
      
      if (response.success && response.data) {
        return transformBackendClientToFrontend(response.data);
      }
      
      throw new Error(response.message || '対象者情報の取得に失敗しました');
    } catch (error) {
      console.error('Get client error:', error);
      // APIエラーの場合はモックサービスにフォールバック
      console.warn('APIエラーのためモックサービスを使用します');
      return mockClientService.getClient(id);
    }
  }

  async createClient(client: CreateClientRequest): Promise<Client> {
    if (USE_MOCK_SERVICE) {
      return mockClientService.createClient(client);
    }

    try {
      const response = await apiService.post<BackendClient>(
        API_ENDPOINTS.CLIENTS.BASE,
        client
      );
      
      if (response.success && response.data) {
        return transformBackendClientToFrontend(response.data);
      }
      
      throw new Error(response.message || '対象者の登録に失敗しました');
    } catch (error) {
      console.error('Create client error:', error);
      throw new Error('対象者の登録に失敗しました');
    }
  }

  async updateClient(id: string, updates: UpdateClientRequest): Promise<Client> {
    if (USE_MOCK_SERVICE) {
      return mockClientService.updateClient(id, updates);
    }

    try {
      const response = await apiService.put<BackendClient>(
        `${API_ENDPOINTS.CLIENTS.BASE}/${id}`,
        updates
      );
      
      if (response.success && response.data) {
        return transformBackendClientToFrontend(response.data);
      }
      
      throw new Error(response.message || '対象者情報の更新に失敗しました');
    } catch (error) {
      console.error('Update client error:', error);
      throw new Error('対象者情報の更新に失敗しました');
    }
  }

  async deleteClient(id: string): Promise<void> {
    if (USE_MOCK_SERVICE) {
      return mockClientService.deleteClient(id);
    }

    try {
      const response = await apiService.delete(`${API_ENDPOINTS.CLIENTS.BASE}/${id}`);
      
      if (!response.success) {
        throw new Error(response.message || '対象者の削除に失敗しました');
      }
    } catch (error) {
      console.error('Delete client error:', error);
      throw new Error('対象者の削除に失敗しました');
    }
  }

  async searchClients(criteria: SearchCriteria): Promise<Client[]> {
    console.log('ClientService: searchClients called with criteria:', criteria);
    console.log('ClientService: USE_MOCK_SERVICE =', USE_MOCK_SERVICE);
    
    if (USE_MOCK_SERVICE) {
      console.log('ClientService: Using mock service for search');
      return mockClientService.searchClients(criteria);
    }

    try {
      // バックエンドの検索条件を変換
      const backendCriteria = {
        name: criteria.name,
        handbookType: criteria.handbookType?.toUpperCase(),
        supportLevel: criteria.supportLevel,
        // その他の条件も必要に応じて変換
      };

      const response = await apiService.get<{
        clients: BackendClient[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>(API_ENDPOINTS.CLIENTS.BASE, { params: backendCriteria });
      
      if (response.success && response.data) {
        return response.data.clients.map(transformBackendClientToFrontend);
      }
      
      throw new Error(response.message || '対象者の検索に失敗しました');
    } catch (error) {
      console.error('Search clients error:', error);
      // APIエラーの場合はモックサービスにフォールバック
      console.warn('APIエラーのためモックサービスを使用します');
      return mockClientService.searchClients(criteria);
    }
  }
}

export default new ClientService();