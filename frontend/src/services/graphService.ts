import apiService from './api';
import { API_ENDPOINTS } from '@/utils/constants';
import { 
  SupportNetwork, 
  GraphResult, 
  CypherQuery 
} from '@/types/graph';

class GraphService {
  async getSupportNetwork(clientId: string): Promise<SupportNetwork> {
    const response = await apiService.get<SupportNetwork>(
      `${API_ENDPOINTS.GRAPH.NETWORK}/${clientId}`
    );
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || '支援ネットワークの取得に失敗しました');
  }

  async queryGraph(query: CypherQuery): Promise<GraphResult> {
    const response = await apiService.post<GraphResult>(
      API_ENDPOINTS.GRAPH.QUERY,
      query
    );
    
    if (response.success && response.data) {
      return response.data;
    }
    
    throw new Error(response.message || 'グラフクエリの実行に失敗しました');
  }

  async exportGraph(
    clientId: string, 
    format: 'json' | 'csv' | 'pdf'
  ): Promise<void> {
    await apiService.downloadFile(
      `${API_ENDPOINTS.GRAPH.EXPORT}/${clientId}?format=${format}`,
      `support-network-${clientId}.${format}`
    );
  }

  async updateRelationship(
    relationshipId: string, 
    properties: Record<string, any>
  ): Promise<void> {
    const response = await apiService.put(
      `${API_ENDPOINTS.GRAPH.BASE}/relationships/${relationshipId}`,
      { properties }
    );
    
    if (!response.success) {
      throw new Error(response.message || '関係性の更新に失敗しました');
    }
  }

  async createRelationship(
    sourceId: string,
    targetId: string,
    type: string,
    properties?: Record<string, any>
  ): Promise<void> {
    const response = await apiService.post(
      `${API_ENDPOINTS.GRAPH.BASE}/relationships`,
      {
        sourceId,
        targetId,
        type,
        properties: properties || {}
      }
    );
    
    if (!response.success) {
      throw new Error(response.message || '関係性の作成に失敗しました');
    }
  }

  async deleteRelationship(relationshipId: string): Promise<void> {
    const response = await apiService.delete(
      `${API_ENDPOINTS.GRAPH.BASE}/relationships/${relationshipId}`
    );
    
    if (!response.success) {
      throw new Error(response.message || '関係性の削除に失敗しました');
    }
  }
}

export default new GraphService();