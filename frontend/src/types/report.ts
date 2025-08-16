export interface ReportConfig {
  id: string;
  title: string;
  description: string;
  type: 'client' | 'record' | 'activity' | 'statistics' | 'custom';
  template: ReportTemplate;
  parameters: ReportParameter[];
  outputFormats: ('pdf' | 'csv' | 'excel')[];
  isCustomizable: boolean;
}

export interface ReportTemplate {
  id: string;
  name: string;
  description: string;
  sections: ReportSection[];
  layout: 'portrait' | 'landscape';
  pageSize: 'A4' | 'A3' | 'letter';
  includeCharts: boolean;
  includeTables: boolean;
  customFields?: string[];
}

export interface ReportSection {
  id: string;
  title: string;
  type: 'summary' | 'chart' | 'table' | 'text' | 'image';
  order: number;
  config: any;
  isRequired: boolean;
  isCustomizable: boolean;
}

export interface ReportParameter {
  id: string;
  name: string;
  label: string;
  type: 'date' | 'dateRange' | 'select' | 'multiSelect' | 'text' | 'number' | 'boolean';
  required: boolean;
  defaultValue?: any;
  options?: { value: any; label: string }[];
  validation?: {
    min?: any;
    max?: any;
    pattern?: string;
  };
}

export interface ReportRequest {
  templateId: string;
  parameters: Record<string, any>;
  outputFormat: 'pdf' | 'csv' | 'excel';
  includeCharts: boolean;
  customSections?: string[];
}

export interface ReportData {
  id: string;
  title: string;
  generatedAt: Date;
  parameters: Record<string, any>;
  sections: ReportSectionData[];
  metadata: {
    totalPages?: number;
    recordCount: number;
    generatedBy: string;
    period?: {
      startDate: Date;
      endDate: Date;
    };
  };
}

export interface ReportSectionData {
  id: string;
  title: string;
  type: 'summary' | 'chart' | 'table' | 'text';
  data: any;
  chartConfig?: {
    type: 'bar' | 'line' | 'pie' | 'doughnut';
    data: any;
    options?: any;
  };
}

export interface ReportHistory {
  id: string;
  title: string;
  templateName: string;
  generatedAt: Date;
  generatedBy: string;
  parameters: Record<string, any>;
  outputFormat: string;
  fileSize?: number;
  downloadUrl?: string;
  status: 'generating' | 'completed' | 'failed' | 'expired';
}

// 北九州市向けカスタムレポートテンプレート
export interface KitakyushuReportTemplate extends ReportTemplate {
  wardSpecific: boolean;
  includeDistrictInfo: boolean;
  includeGovernmentData: boolean;
  complianceLevel: 'basic' | 'standard' | 'comprehensive';
  reportingPeriod: 'monthly' | 'quarterly' | 'annual';
}