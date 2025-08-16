export interface DashboardStats {
  overview: OverviewStats;
  clients: ClientStats;
  records: RecordStats;
  alerts: AlertStats;
  activities: ActivityStats;
}

export interface OverviewStats {
  totalClients: number;
  totalRecords: number;
  totalSupporters: number;
  totalFacilities: number;
  activeServices: number;
}

export interface ClientStats {
  totalClients: number;
  newClientsThisMonth: number;
  clientsByWard: { ward: string; count: number }[];
  clientsByHandbookType: { type: string; count: number }[];
  clientsBySupportLevel: { level: number; count: number }[];
  clientsByAgeGroup: { ageGroup: string; count: number }[];
}

export interface RecordStats {
  totalRecords: number;
  recordsThisMonth: number;
  recordsByCategory: { category: string; count: number }[];
  recordsByMonth: { month: string; count: number }[];
  topTags: { tag: string; count: number }[];
  averageRecordsPerClient: number;
}

export interface AlertStats {
  totalAlerts: number;
  criticalAlerts: number;
  warningAlerts: number;
  expiryAlerts: ExpiryAlert[];
}

export interface ExpiryAlert {
  id: string;
  clientId: string;
  clientName: string;
  alertType: 'handbook' | 'supportLevel';
  expiryDate: Date;
  daysUntilExpiry: number;
  severity: 'critical' | 'warning' | 'info';
  ward: string;
}

export interface ActivityStats {
  recentActivities: RecentActivity[];
  supporterActivities: { supporterId: string; supporterName: string; recordCount: number }[];
  facilityActivities: { facilityId: string; facilityName: string; clientCount: number }[];
}

export interface RecentActivity {
  id: string;
  type: 'client_created' | 'record_created' | 'record_updated' | 'alert_generated';
  title: string;
  description: string;
  timestamp: Date;
  userId?: string;
  userName?: string;
  clientId?: string;
  clientName?: string;
}

export interface ChartData {
  labels: string[];
  datasets: {
    label: string;
    data: number[];
    backgroundColor?: string | string[];
    borderColor?: string | string[];
    borderWidth?: number;
  }[];
}

export interface MetricCard {
  title: string;
  value: number | string;
  change?: number;
  changeType?: 'increase' | 'decrease' | 'neutral';
  icon: string;
  color: 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info';
  description?: string;
}