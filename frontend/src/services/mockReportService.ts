import { 
  ReportConfig, 
  ReportRequest, 
  ReportData, 
  ReportHistory,
  KitakyushuReportTemplate 
} from '@/types/report';
import { KITAKYUSHU_WARDS, HANDBOOK_TYPES, RECORD_TYPES } from '@/utils/constants';

// 北九州市向けレポートテンプレート
const mockReportConfigs: ReportConfig[] = [
  {
    id: 'monthly-summary',
    title: '月次サマリーレポート',
    description: '対象者数、記録数、アラート状況の月次まとめ',
    type: 'statistics',
    template: {
      id: 'monthly-summary-template',
      name: '月次サマリーテンプレート',
      description: '北九州市向け月次統計レポート',
      sections: [
        { id: 'overview', title: '概要', type: 'summary', order: 1, config: {}, isRequired: true, isCustomizable: false },
        { id: 'client-stats', title: '対象者統計', type: 'chart', order: 2, config: {}, isRequired: true, isCustomizable: true },
        { id: 'record-stats', title: '記録統計', type: 'chart', order: 3, config: {}, isRequired: true, isCustomizable: true },
        { id: 'alerts', title: 'アラート一覧', type: 'table', order: 4, config: {}, isRequired: false, isCustomizable: true },
      ],
      layout: 'portrait',
      pageSize: 'A4',
      includeCharts: true,
      includeTables: true,
    },
    parameters: [
      {
        id: 'period',
        name: 'period',
        label: '対象期間',
        type: 'dateRange',
        required: true,
      },
      {
        id: 'wards',
        name: 'wards',
        label: '対象区',
        type: 'multiSelect',
        required: false,
        options: KITAKYUSHU_WARDS.map(ward => ({ value: ward, label: ward })),
      },
    ],
    outputFormats: ['pdf', 'csv', 'excel'],
    isCustomizable: true,
  },
  {
    id: 'client-detail',
    title: '対象者詳細レポート',
    description: '特定の対象者の詳細情報と支援履歴',
    type: 'client',
    template: {
      id: 'client-detail-template',
      name: '対象者詳細テンプレート',
      description: '個別対象者の詳細レポート',
      sections: [
        { id: 'basic-info', title: '基本情報', type: 'summary', order: 1, config: {}, isRequired: true, isCustomizable: false },
        { id: 'disability-info', title: '障害情報', type: 'table', order: 2, config: {}, isRequired: true, isCustomizable: false },
        { id: 'support-history', title: '支援履歴', type: 'table', order: 3, config: {}, isRequired: true, isCustomizable: true },
        { id: 'record-timeline', title: '記録タイムライン', type: 'chart', order: 4, config: {}, isRequired: false, isCustomizable: true },
      ],
      layout: 'portrait',
      pageSize: 'A4',
      includeCharts: true,
      includeTables: true,
    },
    parameters: [
      {
        id: 'clientId',
        name: 'clientId',
        label: '対象者',
        type: 'select',
        required: true,
        options: [
          { value: 'client-1', label: '田中太郎' },
          { value: 'client-2', label: '鈴木花子' },
          { value: 'client-3', label: '山田次郎' },
          { value: 'client-4', label: '渡辺美咲' },
          { value: 'client-5', label: '小林健一' },
        ],
      },
      {
        id: 'period',
        name: 'period',
        label: '記録対象期間',
        type: 'dateRange',
        required: true,
      },
    ],
    outputFormats: ['pdf', 'excel'],
    isCustomizable: true,
  },
  {
    id: 'ward-analysis',
    title: '区別分析レポート',
    description: '北九州市各区の対象者分布と支援状況分析',
    type: 'statistics',
    template: {
      id: 'ward-analysis-template',
      name: '区別分析テンプレート',
      description: '北九州市7区の詳細分析レポート',
      sections: [
        { id: 'ward-overview', title: '区別概要', type: 'chart', order: 1, config: {}, isRequired: true, isCustomizable: false },
        { id: 'demographic', title: '人口統計', type: 'table', order: 2, config: {}, isRequired: true, isCustomizable: true },
        { id: 'service-usage', title: 'サービス利用状況', type: 'chart', order: 3, config: {}, isRequired: true, isCustomizable: true },
        { id: 'facility-info', title: '施設情報', type: 'table', order: 4, config: {}, isRequired: false, isCustomizable: true },
      ],
      layout: 'landscape',
      pageSize: 'A4',
      includeCharts: true,
      includeTables: true,
    },
    parameters: [
      {
        id: 'targetWard',
        name: 'targetWard',
        label: '対象区',
        type: 'select',
        required: false,
        options: [
          { value: 'all', label: 'すべての区' },
          ...KITAKYUSHU_WARDS.map(ward => ({ value: ward, label: ward })),
        ],
        defaultValue: 'all',
      },
      {
        id: 'period',
        name: 'period',
        label: '分析期間',
        type: 'dateRange',
        required: true,
      },
    ],
    outputFormats: ['pdf', 'excel'],
    isCustomizable: true,
  },
  {
    id: 'activity-report',
    title: '活動実績レポート',
    description: '支援者の活動実績と記録作成状況',
    type: 'activity',
    template: {
      id: 'activity-report-template',
      name: '活動実績テンプレート',
      description: '支援者活動の詳細レポート',
      sections: [
        { id: 'activity-summary', title: '活動概要', type: 'summary', order: 1, config: {}, isRequired: true, isCustomizable: false },
        { id: 'supporter-ranking', title: '支援者別実績', type: 'table', order: 2, config: {}, isRequired: true, isCustomizable: true },
        { id: 'record-trends', title: '記録作成推移', type: 'chart', order: 3, config: {}, isRequired: true, isCustomizable: true },
        { id: 'category-analysis', title: '記録分類分析', type: 'chart', order: 4, config: {}, isRequired: false, isCustomizable: true },
      ],
      layout: 'portrait',
      pageSize: 'A4',
      includeCharts: true,
      includeTables: true,
    },
    parameters: [
      {
        id: 'period',
        name: 'period',
        label: '対象期間',
        type: 'dateRange',
        required: true,
      },
      {
        id: 'supporterId',
        name: 'supporterId',
        label: '対象支援者',
        type: 'select',
        required: false,
        options: [
          { value: 'all', label: 'すべての支援者' },
          { value: 'supporter-1', label: '佐藤支援員' },
          { value: 'supporter-2', label: '高橋ケースワーカー' },
          { value: 'supporter-3', label: '中村支援員' },
        ],
        defaultValue: 'all',
      },
    ],
    outputFormats: ['pdf', 'csv', 'excel'],
    isCustomizable: true,
  },
];

// モックレポート履歴
const mockReportHistory: ReportHistory[] = [
  {
    id: 'report-1',
    title: '2024年1月 月次サマリーレポート',
    templateName: '月次サマリーテンプレート',
    generatedAt: new Date('2024-02-01T09:00:00'),
    generatedBy: '佐藤管理者',
    parameters: {
      period_start: '2024-01-01',
      period_end: '2024-01-31',
      wards: ['小倉北区', '八幡西区'],
    },
    outputFormat: 'pdf',
    fileSize: 2048576, // 2MB
    status: 'completed',
  },
  {
    id: 'report-2',
    title: '田中太郎さん 詳細レポート',
    templateName: '対象者詳細テンプレート',
    generatedAt: new Date('2024-01-28T14:30:00'),
    generatedBy: '高橋ケースワーカー',
    parameters: {
      clientId: 'client-1',
      period_start: '2023-12-01',
      period_end: '2024-01-31',
    },
    outputFormat: 'excel',
    fileSize: 1536000, // 1.5MB
    status: 'completed',
  },
  {
    id: 'report-3',
    title: '小倉北区 分析レポート',
    templateName: '区別分析テンプレート',
    generatedAt: new Date('2024-01-25T11:15:00'),
    generatedBy: '中村支援員',
    parameters: {
      targetWard: '小倉北区',
      period_start: '2024-01-01',
      period_end: '2024-01-31',
    },
    outputFormat: 'pdf',
    fileSize: 3072000, // 3MB
    status: 'completed',
  },
  {
    id: 'report-4',
    title: '支援者活動実績レポート',
    templateName: '活動実績テンプレート',
    generatedAt: new Date('2024-02-10T10:00:00'),
    generatedBy: '佐藤管理者',
    parameters: {
      period_start: '2024-01-01',
      period_end: '2024-01-31',
      supporterId: 'all',
    },
    outputFormat: 'csv',
    status: 'generating',
  },
];

// モックレポートデータ生成
const generateMockReportData = (request: ReportRequest): ReportData => {
  const template = mockReportConfigs.find(c => c.id === request.templateId);
  if (!template) {
    throw new Error('テンプレートが見つかりません');
  }

  const sections = template.template.sections.map(section => {
    switch (section.type) {
      case 'summary':
        return {
          id: section.id,
          title: section.title,
          type: 'summary' as const,
          data: {
            '総対象者数': 127,
            '今月の新規登録': 8,
            '記録総数': 1543,
            '今月の記録数': 234,
            'アラート数': 23,
            '重要アラート': 8,
          },
        };

      case 'chart':
        if (section.id === 'client-stats') {
          return {
            id: section.id,
            title: section.title,
            type: 'chart' as const,
            data: {},
            chartConfig: {
              type: 'pie' as const,
              data: {
                labels: ['小倉北区', '小倉南区', '八幡西区', '門司区', '八幡東区', '若松区', '戸畑区'],
                datasets: [{
                  label: '対象者数',
                  data: [25, 22, 20, 18, 16, 14, 12],
                }]
              },
            },
          };
        }
        return {
          id: section.id,
          title: section.title,
          type: 'chart' as const,
          data: {},
          chartConfig: {
            type: 'bar' as const,
            data: {
              labels: ['良かったこと', '一般', '対応', '問題'],
              datasets: [{
                label: '件数',
                data: [456, 398, 378, 311],
              }]
            },
          },
        };

      case 'table':
        if (section.id === 'alerts') {
          return {
            id: section.id,
            title: section.title,
            type: 'table' as const,
            data: {
              headers: ['対象者名', '区', 'アラート種別', '期限日', '残り日数', '重要度'],
              rows: [
                ['田中太郎', '小倉北区', '手帳期限', '2024-02-15', '5日', '重要'],
                ['鈴木花子', '八幡西区', '支援区分期限', '2024-02-28', '18日', '警告'],
                ['山田次郎', '門司区', '手帳期限', '2024-03-10', '28日', '警告'],
                ['渡辺美咲', '若松区', '支援区分期限', '2024-02-12', '2日', '重要'],
                ['小林健一', '八幡東区', '手帳期限', '2024-02-08', '期限切れ', '重要'],
              ],
            },
          };
        }
        return {
          id: section.id,
          title: section.title,
          type: 'table' as const,
          data: {
            headers: ['項目', '件数', '割合'],
            rows: [
              ['療育手帳', '68', '53.5%'],
              ['精神障害者保健福祉手帳', '35', '27.6%'],
              ['身体障害者手帳', '24', '18.9%'],
            ],
          },
        };

      default:
        return {
          id: section.id,
          title: section.title,
          type: 'text' as const,
          data: {
            content: `${section.title}のデータを表示します。`,
          },
        };
    }
  });

  return {
    id: `report-${Date.now()}`,
    title: template.title,
    generatedAt: new Date(),
    parameters: request.parameters,
    sections,
    metadata: {
      recordCount: 1543,
      generatedBy: '現在のユーザー',
      period: request.parameters.period_start && request.parameters.period_end ? {
        startDate: new Date(request.parameters.period_start),
        endDate: new Date(request.parameters.period_end),
      } : undefined,
    },
  };
};

class MockReportService {
  private delay(ms: number = 1000): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async getReportConfigs(): Promise<ReportConfig[]> {
    await this.delay(300);
    return mockReportConfigs;
  }

  async generateReport(request: ReportRequest): Promise<ReportData> {
    await this.delay(2000); // レポート生成時間をシミュレート
    return generateMockReportData(request);
  }

  async getReportHistory(): Promise<ReportHistory[]> {
    await this.delay(500);
    return mockReportHistory;
  }

  async downloadReport(reportId: string): Promise<void> {
    await this.delay(1000);
    
    const report = mockReportHistory.find(r => r.id === reportId);
    if (!report) {
      throw new Error('レポートが見つかりません');
    }

    // 実際の実装では、サーバーからファイルをダウンロード
    // ここではモックとして、ダウンロードをシミュレート
    const mockContent = `Mock report content for ${report.title}`;
    const blob = new Blob([mockContent], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${report.title}.${report.outputFormat}`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async deleteReport(reportId: string): Promise<void> {
    await this.delay(500);
    
    const index = mockReportHistory.findIndex(r => r.id === reportId);
    if (index === -1) {
      throw new Error('レポートが見つかりません');
    }
    
    mockReportHistory.splice(index, 1);
  }

  async exportToPdf(reportData: ReportData): Promise<Blob> {
    await this.delay(1500);
    
    // 実際の実装では、PDFライブラリを使用してPDFを生成
    const mockPdfContent = `PDF content for ${reportData.title}`;
    return new Blob([mockPdfContent], { type: 'application/pdf' });
  }

  async exportToCsv(reportData: ReportData): Promise<Blob> {
    await this.delay(800);
    
    // CSVデータを生成
    let csvContent = `レポート名,${reportData.title}\n`;
    csvContent += `生成日時,${reportData.generatedAt.toISOString()}\n`;
    csvContent += `生成者,${reportData.metadata.generatedBy}\n\n`;
    
    reportData.sections.forEach(section => {
      if (section.type === 'table' && section.data.headers && section.data.rows) {
        csvContent += `${section.title}\n`;
        csvContent += section.data.headers.join(',') + '\n';
        section.data.rows.forEach((row: any[]) => {
          csvContent += row.join(',') + '\n';
        });
        csvContent += '\n';
      }
    });
    
    return new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  }
}

export default new MockReportService();