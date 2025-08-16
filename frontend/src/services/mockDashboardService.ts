import { DashboardStats, MetricCard } from '@/types/dashboard';
import { KITAKYUSHU_WARDS, HANDBOOK_TYPES, RECORD_TYPES } from '@/utils/constants';

// モックダッシュボードデータ
const generateMockDashboardStats = (): DashboardStats => {
  const currentDate = new Date();
  const lastMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
  
  return {
    overview: {
      totalClients: 127,
      totalRecords: 1543,
      totalSupporters: 23,
      totalFacilities: 15,
      activeServices: 8,
    },
    clients: {
      totalClients: 127,
      newClientsThisMonth: 8,
      clientsByWard: [
        { ward: '小倉北区', count: 25 },
        { ward: '小倉南区', count: 22 },
        { ward: '八幡西区', count: 20 },
        { ward: '門司区', count: 18 },
        { ward: '八幡東区', count: 16 },
        { ward: '若松区', count: 14 },
        { ward: '戸畑区', count: 12 },
      ],
      clientsByHandbookType: [
        { type: '療育手帳', count: 68 },
        { type: '精神障害者保健福祉手帳', count: 35 },
        { type: '身体障害者手帳', count: 24 },
      ],
      clientsBySupportLevel: [
        { level: 1, count: 15 },
        { level: 2, count: 22 },
        { level: 3, count: 28 },
        { level: 4, count: 25 },
        { level: 5, count: 20 },
        { level: 6, count: 17 },
      ],
      clientsByAgeGroup: [
        { ageGroup: '18歳未満', count: 12 },
        { ageGroup: '18-39歳', count: 45 },
        { ageGroup: '40-64歳', count: 52 },
        { ageGroup: '65歳以上', count: 18 },
      ],
    },
    records: {
      totalRecords: 1543,
      recordsThisMonth: 234,
      recordsByCategory: [
        { category: '良かったこと', count: 456 },
        { category: '一般', count: 398 },
        { category: '対応', count: 378 },
        { category: '問題', count: 311 },
      ],
      recordsByMonth: [
        { month: '2024-01', count: 198 },
        { month: '2024-02', count: 215 },
        { month: '2024-03', count: 187 },
        { month: '2024-04', count: 223 },
        { month: '2024-05', count: 201 },
        { month: '2024-06', count: 234 },
      ],
      topTags: [
        { tag: '就労支援', count: 89 },
        { tag: '生活支援', count: 76 },
        { tag: '体調管理', count: 65 },
        { tag: 'コミュニケーション', count: 54 },
        { tag: '移動支援', count: 43 },
      ],
      averageRecordsPerClient: 12.1,
    },
    alerts: {
      totalAlerts: 23,
      criticalAlerts: 8,
      warningAlerts: 15,
      expiryAlerts: [
        {
          id: 'alert-1',
          clientId: 'client-1',
          clientName: '田中太郎',
          alertType: 'handbook',
          expiryDate: new Date('2024-02-15'),
          daysUntilExpiry: 5,
          severity: 'critical',
          ward: '小倉北区',
        },
        {
          id: 'alert-2',
          clientId: 'client-2',
          clientName: '鈴木花子',
          alertType: 'supportLevel',
          expiryDate: new Date('2024-02-28'),
          daysUntilExpiry: 18,
          severity: 'warning',
          ward: '八幡西区',
        },
        {
          id: 'alert-3',
          clientId: 'client-3',
          clientName: '山田次郎',
          alertType: 'handbook',
          expiryDate: new Date('2024-03-10'),
          daysUntilExpiry: 28,
          severity: 'warning',
          ward: '門司区',
        },
        {
          id: 'alert-4',
          clientId: 'client-4',
          clientName: '渡辺美咲',
          alertType: 'supportLevel',
          expiryDate: new Date('2024-02-12'),
          daysUntilExpiry: 2,
          severity: 'critical',
          ward: '若松区',
        },
        {
          id: 'alert-5',
          clientId: 'client-5',
          clientName: '小林健一',
          alertType: 'handbook',
          expiryDate: new Date('2024-02-08'),
          daysUntilExpiry: -2,
          severity: 'critical',
          ward: '八幡東区',
        },
      ],
    },
    activities: {
      recentActivities: [
        {
          id: 'activity-1',
          type: 'record_created',
          title: '支援記録を作成しました',
          description: '田中太郎さんの就労支援記録を作成',
          timestamp: new Date('2024-02-10T14:30:00'),
          userId: 'user-1',
          userName: '佐藤支援員',
          clientId: 'client-1',
          clientName: '田中太郎',
        },
        {
          id: 'activity-2',
          type: 'client_created',
          title: '新しい対象者を登録しました',
          description: '新規対象者の基本情報を登録',
          timestamp: new Date('2024-02-10T10:15:00'),
          userId: 'user-2',
          userName: '高橋ケースワーカー',
          clientId: 'client-6',
          clientName: '新規対象者',
        },
        {
          id: 'activity-3',
          type: 'alert_generated',
          title: '有効期限アラートが発生しました',
          description: '鈴木花子さんの支援区分有効期限が近づいています',
          timestamp: new Date('2024-02-10T09:00:00'),
          clientId: 'client-2',
          clientName: '鈴木花子',
        },
        {
          id: 'activity-4',
          type: 'record_updated',
          title: '支援記録を更新しました',
          description: '山田次郎さんの移動支援記録を更新',
          timestamp: new Date('2024-02-09T16:45:00'),
          userId: 'user-1',
          userName: '佐藤支援員',
          clientId: 'client-3',
          clientName: '山田次郎',
        },
        {
          id: 'activity-5',
          type: 'record_created',
          title: '支援記録を作成しました',
          description: '渡辺美咲さんの生活支援記録を作成',
          timestamp: new Date('2024-02-09T11:20:00'),
          userId: 'user-3',
          userName: '中村支援員',
          clientId: 'client-4',
          clientName: '渡辺美咲',
        },
      ],
      supporterActivities: [
        { supporterId: 'user-1', supporterName: '佐藤支援員', recordCount: 45 },
        { supporterId: 'user-2', supporterName: '高橋ケースワーカー', recordCount: 38 },
        { supporterId: 'user-3', supporterName: '中村支援員', recordCount: 32 },
        { supporterId: 'user-4', supporterName: '伊藤支援員', recordCount: 28 },
        { supporterId: 'user-5', supporterName: '松本支援員', recordCount: 25 },
      ],
      facilityActivities: [
        { facilityId: 'facility-1', facilityName: 'ひまわり工房', clientCount: 25 },
        { facilityId: 'facility-2', facilityName: 'くろさき福祉作業所', clientCount: 22 },
        { facilityId: 'facility-3', facilityName: 'わかば園', clientCount: 18 },
        { facilityId: 'facility-4', facilityName: 'やまびこ作業所', clientCount: 15 },
        { facilityId: 'facility-5', facilityName: 'とばた生活支援センター', clientCount: 12 },
      ],
    },
  };
};

// メトリクスカード用データ
const generateMetricCards = (stats: DashboardStats): MetricCard[] => {
  return [
    {
      title: '総対象者数',
      value: stats.overview.totalClients,
      change: 6.3,
      changeType: 'increase',
      icon: '👥',
      color: 'primary',
      description: '今月8名の新規登録',
    },
    {
      title: '今月の記録数',
      value: stats.records.recordsThisMonth,
      change: 12.5,
      changeType: 'increase',
      icon: '📝',
      color: 'success',
      description: '前月比12.5%増加',
    },
    {
      title: '有効期限アラート',
      value: stats.alerts.totalAlerts,
      change: -15.2,
      changeType: 'decrease',
      icon: '⚠️',
      color: 'warning',
      description: `重要: ${stats.alerts.criticalAlerts}件`,
    },
    {
      title: '活動中の施設',
      value: stats.overview.totalFacilities,
      change: 0,
      changeType: 'neutral',
      icon: '🏢',
      color: 'info',
      description: '北九州市内の事業所',
    },
    {
      title: '支援者数',
      value: stats.overview.totalSupporters,
      change: 4.5,
      changeType: 'increase',
      icon: '👨‍💼',
      color: 'secondary',
      description: '活動中の支援者',
    },
    {
      title: '平均記録数/人',
      value: stats.records.averageRecordsPerClient.toFixed(1),
      change: 8.7,
      changeType: 'increase',
      icon: '📊',
      color: 'success',
      description: '1人あたりの記録数',
    },
  ];
};

class MockDashboardService {
  private delay(ms: number = 500): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async getDashboardStats(): Promise<DashboardStats> {
    await this.delay();
    return generateMockDashboardStats();
  }

  async getMetricCards(): Promise<MetricCard[]> {
    await this.delay(300);
    const stats = generateMockDashboardStats();
    return generateMetricCards(stats);
  }

  async getQuickStats(): Promise<{
    totalClients: number;
    totalRecords: number;
    criticalAlerts: number;
    recordsThisWeek: number;
  }> {
    await this.delay(200);
    return {
      totalClients: 127,
      totalRecords: 1543,
      criticalAlerts: 8,
      recordsThisWeek: 67,
    };
  }
}

export default new MockDashboardService();