import apiService from './api';
import { DashboardStats, MetricCard } from '@/types/dashboard';
import mockDashboardService from './mockDashboardService';

// 開発環境でモックサービスを使用するかどうか
const USE_MOCK_SERVICE = import.meta.env.VITE_USE_MOCK_DASHBOARD_SERVICE === 'true' || 
                        import.meta.env.DEV;

class DashboardService {
  async getDashboardStats(): Promise<DashboardStats> {
    if (USE_MOCK_SERVICE) {
      return mockDashboardService.getDashboardStats();
    }

    try {
      const response = await apiService.get<DashboardStats>('/dashboard/stats');
      
      if (response.success && response.data) {
        return response.data;
      }
      
      throw new Error(response.message || 'ダッシュボード統計の取得に失敗しました');
    } catch (error) {
      console.error('Dashboard service error:', error);
      console.warn('APIエラーのためモックサービスを使用します');
      return mockDashboardService.getDashboardStats();
    }
  }

  async getMetricCards(): Promise<MetricCard[]> {
    if (USE_MOCK_SERVICE) {
      return mockDashboardService.getMetricCards();
    }

    try {
      const response = await apiService.get<MetricCard[]>('/dashboard/metrics');
      
      if (response.success && response.data) {
        return response.data;
      }
      
      throw new Error(response.message || 'メトリクス情報の取得に失敗しました');
    } catch (error) {
      console.error('Get metrics error:', error);
      console.warn('APIエラーのためモックサービスを使用します');
      return mockDashboardService.getMetricCards();
    }
  }

  async getQuickStats(): Promise<{
    totalClients: number;
    totalRecords: number;
    criticalAlerts: number;
    recordsThisWeek: number;
  }> {
    if (USE_MOCK_SERVICE) {
      return mockDashboardService.getQuickStats();
    }

    try {
      const response = await apiService.get<{
        totalClients: number;
        totalRecords: number;
        criticalAlerts: number;
        recordsThisWeek: number;
      }>('/dashboard/quick-stats');
      
      if (response.success && response.data) {
        return response.data;
      }
      
      throw new Error(response.message || 'クイック統計の取得に失敗しました');
    } catch (error) {
      console.error('Get quick stats error:', error);
      console.warn('APIエラーのためモックサービスを使用します');
      return mockDashboardService.getQuickStats();
    }
  }
}

export default new DashboardService();