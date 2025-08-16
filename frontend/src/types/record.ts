export interface SupportRecord {
  id: string;
  clientId: string;
  supporterId: string;
  title: string;
  content: string;
  category: 'positive' | 'issue' | 'response' | 'general';
  tags: string[];
  date: Date;
  attachments?: Attachment[];
  createdAt: Date;
  updatedAt: Date;
  editHistory?: EditHistory[];
}

export interface Attachment {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  uploadedAt: Date;
}

export interface EditHistory {
  id: string;
  editedBy: string;
  editedAt: Date;
  changes: {
    field: string;
    oldValue: any;
    newValue: any;
  }[];
}

export interface CreateRecordRequest {
  clientId: string;
  title: string;
  content: string;
  category: 'positive' | 'issue' | 'response' | 'general';
  tags: string[];
  date: Date;
}

export interface UpdateRecordRequest {
  title?: string;
  content?: string;
  category?: 'positive' | 'issue' | 'response' | 'general';
  tags?: string[];
  date?: Date;
}

export interface RecordSearchCriteria {
  clientId?: string;
  supporterId?: string;
  category?: string;
  tags?: string[];
  dateFrom?: Date;
  dateTo?: Date;
  keyword?: string;
}

export interface RecordStatistics {
  totalRecords: number;
  recordsByCategory: Record<string, number>;
  recordsByMonth: Record<string, number>;
  topTags: { tag: string; count: number }[];
  recentActivity: {
    date: Date;
    count: number;
  }[];
}