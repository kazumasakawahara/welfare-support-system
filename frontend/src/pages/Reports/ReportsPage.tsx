import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Box,
  Paper,
  Button,
  Grid,
  Tabs,
  Tab,
  Alert,
  CircularProgress,
  Snackbar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  GetApp as DownloadIcon,
  History as HistoryIcon,
  Assessment as ReportIcon,
  Visibility as PreviewIcon,
  Schedule as ScheduleIcon,
  Settings as SettingsIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import ReportConfig from '@/components/Reports/ReportConfig';
import ReportPreview from '@/components/Reports/ReportPreview';
import ReportHistory from '@/components/Reports/ReportHistory';
import ReportScheduler from '@/components/Reports/ReportScheduler';
import ReportTemplateCustomizer from '@/components/Reports/ReportTemplateCustomizer';
import mockReportService from '@/services/mockReportService';
import { exportReportToPDF, exportReportToCSV, exportReportToExcel } from '@/utils/reportExport';
import { ReportConfig as ReportConfigType, ReportRequest, ReportData, ReportTemplate } from '@/types/report';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`report-tabpanel-${index}`}
      aria-labelledby={`report-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ py: 3 }}>{children}</Box>}
    </div>
  );
}

const ReportsPage: React.FC = () => {
  const [tabValue, setTabValue] = useState(0);
  const [generatedReport, setGeneratedReport] = useState<ReportData | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [templateCustomizerOpen, setTemplateCustomizerOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ReportTemplate | null>(null);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error' | 'info';
  }>({
    open: false,
    message: '',
    severity: 'info',
  });

  // モックスケジュールデータ
  const [schedules, setSchedules] = useState([
    {
      id: 'schedule-1',
      name: '月次サマリーレポート（自動）',
      templateId: 'monthly-summary',
      templateName: '月次サマリーレポート',
      frequency: 'monthly' as const,
      scheduledTime: new Date(2024, 1, 1, 9, 0),
      parameters: { wards: ['小倉北区', '八幡西区'] },
      outputFormat: 'pdf' as const,
      recipients: ['admin@kitakyushu.jp', 'manager@welfare.jp'],
      isActive: true,
      lastRun: new Date(2024, 0, 1, 9, 0),
      nextRun: new Date(2024, 2, 1, 9, 0),
      createdAt: new Date(2023, 11, 15),
      createdBy: '佐藤管理者',
    },
  ]);

  const queryClient = useQueryClient();

  // レポート設定を取得
  const { data: reportConfigs, isLoading: configsLoading } = useQuery({
    queryKey: ['reportConfigs'],
    queryFn: () => mockReportService.getReportConfigs(),
  });

  // レポート履歴を取得
  const { data: reportHistory, isLoading: historyLoading } = useQuery({
    queryKey: ['reportHistory'],
    queryFn: () => mockReportService.getReportHistory(),
  });

  // レポート生成
  const generateReportMutation = useMutation({
    mutationFn: (request: ReportRequest) => mockReportService.generateReport(request),
    onSuccess: (data) => {
      setGeneratedReport(data);
      setPreviewOpen(true);
      setSnackbar({
        open: true,
        message: 'レポートが正常に生成されました',
        severity: 'success',
      });
      queryClient.invalidateQueries({ queryKey: ['reportHistory'] });
    },
    onError: (error: any) => {
      setSnackbar({
        open: true,
        message: `レポート生成エラー: ${error.message}`,
        severity: 'error',
      });
    },
  });

  // 高度なPDF出力
  const handleExportPdf = async () => {
    if (!generatedReport) return;
    
    try {
      await exportReportToPDF(generatedReport, 'report-preview');
      setSnackbar({
        open: true,
        message: 'PDFファイルをダウンロードしました',
        severity: 'success',
      });
    } catch (error: any) {
      setSnackbar({
        open: true,
        message: `PDF出力エラー: ${error.message}`,
        severity: 'error',
      });
    }
  };

  // CSV出力
  const handleExportCsv = () => {
    if (!generatedReport) return;
    
    try {
      exportReportToCSV(generatedReport);
      setSnackbar({
        open: true,
        message: 'CSVファイルをダウンロードしました',
        severity: 'success',
      });
    } catch (error: any) {
      setSnackbar({
        open: true,
        message: `CSV出力エラー: ${error.message}`,
        severity: 'error',
      });
    }
  };

  // Excel出力
  const handleExportExcel = async () => {
    if (!generatedReport) return;
    
    try {
      await exportReportToExcel(generatedReport);
      setSnackbar({
        open: true,
        message: 'Excelファイルをダウンロードしました',
        severity: 'success',
      });
    } catch (error: any) {
      setSnackbar({
        open: true,
        message: `Excel出力エラー: ${error.message}`,
        severity: 'error',
      });
    }
  };

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleGenerateReport = (request: ReportRequest) => {
    generateReportMutation.mutate(request);
  };

  // スケジュール関連のハンドラー
  const handleScheduleCreate = (schedule: any) => {
    const newSchedule = {
      ...schedule,
      id: `schedule-${Date.now()}`,
      createdAt: new Date(),
      createdBy: '現在のユーザー',
    };
    setSchedules(prev => [...prev, newSchedule]);
    setSnackbar({
      open: true,
      message: 'スケジュールを作成しました',
      severity: 'success',
    });
  };

  const handleScheduleUpdate = (id: string, updates: any) => {
    setSchedules(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
    setSnackbar({
      open: true,
      message: 'スケジュールを更新しました',
      severity: 'success',
    });
  };

  const handleScheduleDelete = (id: string) => {
    setSchedules(prev => prev.filter(s => s.id !== id));
    setSnackbar({
      open: true,
      message: 'スケジュールを削除しました',
      severity: 'success',
    });
  };

  const handleScheduleRun = (id: string) => {
    const schedule = schedules.find(s => s.id === id);
    if (schedule) {
      setSnackbar({
        open: true,
        message: `${schedule.name} を実行しました`,
        severity: 'success',
      });
    }
  };

  // テンプレートカスタマイザー関連
  const handleTemplateCustomize = (template: ReportConfigType) => {
    setEditingTemplate(template.template);
    setTemplateCustomizerOpen(true);
  };

  const handleTemplateSave = (template: ReportTemplate) => {
    setSnackbar({
      open: true,
      message: 'テンプレートを保存しました',
      severity: 'success',
    });
    setTemplateCustomizerOpen(false);
    setEditingTemplate(null);
  };

  const handleCloseSnackbar = () => {
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  const handleClosePreview = () => {
    setPreviewOpen(false);
  };

  if (configsLoading) {
    return (
      <Container maxWidth="lg">
        <Box py={4} display="flex" justifyContent="center">
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg">
      <Box py={4}>
        {/* ヘッダー */}
        <Grid container justifyContent="space-between" alignItems="center" mb={3}>
          <Grid item>
            <Typography variant="h4" component="h1">
              レポート・分析
            </Typography>
            <Typography variant="body1" color="text.secondary">
              期間指定レポート生成、チャート・グラフ表示、PDF・CSV出力機能
            </Typography>
          </Grid>
          <Grid item>
            <Button
              variant="outlined"
              startIcon={<PreviewIcon />}
              onClick={() => setPreviewOpen(true)}
              disabled={!generatedReport}
              sx={{ mr: 1 }}
            >
              プレビュー
            </Button>
            <Button
              variant="outlined"
              startIcon={<SettingsIcon />}
              onClick={() => reportConfigs && handleTemplateCustomize(reportConfigs[0])}
              sx={{ mr: 1 }}
            >
              テンプレート
            </Button>
            <Button
              variant="contained"
              startIcon={<ReportIcon />}
              onClick={() => setTabValue(0)}
            >
              新規レポート
            </Button>
          </Grid>
        </Grid>

        {/* タブナビゲーション */}
        <Paper sx={{ mb: 3 }}>
          <Tabs
            value={tabValue}
            onChange={handleTabChange}
            aria-label="レポートタブ"
            sx={{ borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab
              icon={<ReportIcon />}
              label="レポート生成"
              id="report-tab-0"
              aria-controls="report-tabpanel-0"
            />
            <Tab
              icon={<HistoryIcon />}
              label="レポート履歴"
              id="report-tab-1"
              aria-controls="report-tabpanel-1"
            />
            <Tab
              icon={<ScheduleIcon />}
              label="スケジュール"
              id="report-tab-2"
              aria-controls="report-tabpanel-2"
            />
          </Tabs>

          {/* レポート生成タブ */}
          <TabPanel value={tabValue} index={0}>
            {reportConfigs && (
              <ReportConfig
                reportConfigs={reportConfigs}
                onGenerateReport={handleGenerateReport}
                loading={generateReportMutation.isPending}
              />
            )}
          </TabPanel>

          {/* レポート履歴タブ */}
          <TabPanel value={tabValue} index={1}>
            {reportHistory ? (
              <ReportHistory 
                reports={reportHistory}
                loading={historyLoading}
                onDownload={(reportId) => mockReportService.downloadReport(reportId)}
                onDelete={(reportId) => {
                  mockReportService.deleteReport(reportId).then(() => {
                    queryClient.invalidateQueries({ queryKey: ['reportHistory'] });
                  });
                }}
                onRefresh={() => queryClient.invalidateQueries({ queryKey: ['reportHistory'] })}
              />
            ) : (
              <Alert severity="info">
                レポート履歴がありません
              </Alert>
            )}
          </TabPanel>

          {/* スケジュールタブ */}
          <TabPanel value={tabValue} index={2}>
            <ReportScheduler
              schedules={schedules}
              templates={reportConfigs?.map(config => ({ id: config.id, title: config.title })) || []}
              onScheduleCreate={handleScheduleCreate}
              onScheduleUpdate={handleScheduleUpdate}
              onScheduleDelete={handleScheduleDelete}
              onScheduleRun={handleScheduleRun}
            />
          </TabPanel>
        </Paper>

        {/* 北九州市向け機能説明 */}
        <Paper sx={{ p: 3, bgcolor: '#f8f9fa' }}>
          <Typography variant="h6" gutterBottom color="primary">
            北九州市向けカスタムレポートテンプレート
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Typography variant="body2" paragraph>
                <strong>月次サマリーレポート:</strong> 各区の対象者数、記録数、アラート状況の月次統計
              </Typography>
              <Typography variant="body2" paragraph>
                <strong>対象者詳細レポート:</strong> 個別対象者の詳細情報と支援履歴
              </Typography>
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="body2" paragraph>
                <strong>区別分析レポート:</strong> 北九州市7区の対象者分布と支援状況分析
              </Typography>
              <Typography variant="body2" paragraph>
                <strong>活動実績レポート:</strong> 支援者の活動実績と記録作成状況
              </Typography>
            </Grid>
          </Grid>
        </Paper>

        {/* レポートプレビューダイアログ */}
        <Dialog
          open={previewOpen}
          onClose={handleClosePreview}
          maxWidth="lg"
          fullWidth
          PaperProps={{
            sx: { height: '90vh' }
          }}
        >
          <DialogTitle>
            <Box display="flex" justifyContent="space-between" alignItems="center">
              <Typography variant="h6">
                レポートプレビュー
              </Typography>
              <Box>
                <Button
                  variant="outlined"
                  startIcon={<DownloadIcon />}
                  onClick={handleExportCsv}
                  sx={{ mr: 1 }}
                >
                  CSV出力
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<DownloadIcon />}
                  onClick={handleExportExcel}
                  sx={{ mr: 1 }}
                >
                  Excel出力
                </Button>
                <Button
                  variant="contained"
                  startIcon={<DownloadIcon />}
                  onClick={handleExportPdf}
                >
                  PDF出力
                </Button>
              </Box>
            </Box>
          </DialogTitle>
          <DialogContent dividers sx={{ p: 0 }}>
            {generatedReport && (
              <Box id="report-preview">
                <ReportPreview reportData={generatedReport} showCharts={true} />
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={handleClosePreview}>
              閉じる
            </Button>
          </DialogActions>
        </Dialog>

        {/* テンプレートカスタマイザーダイアログ */}
        <Dialog
          open={templateCustomizerOpen}
          onClose={() => setTemplateCustomizerOpen(false)}
          maxWidth="lg"
          fullWidth
          PaperProps={{
            sx: { height: '90vh' }
          }}
        >
          <DialogTitle>レポートテンプレートカスタマイズ</DialogTitle>
          <DialogContent>
            {editingTemplate && (
              <ReportTemplateCustomizer
                template={editingTemplate}
                onSave={handleTemplateSave}
                onCancel={() => setTemplateCustomizerOpen(false)}
              />
            )}
          </DialogContent>
        </Dialog>

        {/* スナックバー */}
        <Snackbar
          open={snackbar.open}
          autoHideDuration={6000}
          onClose={handleCloseSnackbar}
        >
          <Alert
            onClose={handleCloseSnackbar}
            severity={snackbar.severity}
            sx={{ width: '100%' }}
          >
            {snackbar.message}
          </Alert>
        </Snackbar>
      </Box>
    </Container>
  );
};

export default ReportsPage;