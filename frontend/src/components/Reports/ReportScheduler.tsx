import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  Card,
  CardContent,
  CardHeader,
  CardActions,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Switch,
  FormControlLabel,
  Chip,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Alert,
  Divider,
} from '@mui/material';
import {
  Schedule as ScheduleIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  PlayArrow as RunIcon,
  Pause as PauseIcon,
  Add as AddIcon,
} from '@mui/icons-material';
import {
  DateTimePicker,
  LocalizationProvider,
} from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFnsV2';
import { ja } from 'date-fns/locale/ja';
import { format, addDays, addWeeks, addMonths } from 'date-fns';

interface ReportSchedule {
  id: string;
  name: string;
  templateId: string;
  templateName: string;
  frequency: 'once' | 'daily' | 'weekly' | 'monthly';
  scheduledTime: Date;
  parameters: Record<string, any>;
  outputFormat: 'pdf' | 'csv' | 'excel';
  recipients: string[];
  isActive: boolean;
  lastRun?: Date;
  nextRun?: Date;
  createdAt: Date;
  createdBy: string;
}

interface ReportSchedulerProps {
  schedules: ReportSchedule[];
  templates: Array<{ id: string; title: string }>;
  onScheduleCreate: (schedule: Omit<ReportSchedule, 'id' | 'createdAt' | 'createdBy'>) => void;
  onScheduleUpdate: (id: string, schedule: Partial<ReportSchedule>) => void;
  onScheduleDelete: (id: string) => void;
  onScheduleRun: (id: string) => void;
}

const ReportScheduler: React.FC<ReportSchedulerProps> = ({
  schedules,
  templates,
  onScheduleCreate,
  onScheduleUpdate,
  onScheduleDelete,
  onScheduleRun,
}) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<Partial<ReportSchedule> | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const frequencyOptions = [
    { value: 'once', label: '一回のみ' },
    { value: 'daily', label: '毎日' },
    { value: 'weekly', label: '毎週' },
    { value: 'monthly', label: '毎月' },
  ];

  const outputFormatOptions = [
    { value: 'pdf', label: 'PDF' },
    { value: 'csv', label: 'CSV' },
    { value: 'excel', label: 'Excel' },
  ];

  const handleCreateNew = () => {
    setEditingSchedule({
      name: '',
      templateId: '',
      templateName: '',
      frequency: 'monthly',
      scheduledTime: new Date(),
      parameters: {},
      outputFormat: 'pdf',
      recipients: [],
      isActive: true,
    });
    setIsEditing(false);
    setDialogOpen(true);
  };

  const handleEdit = (schedule: ReportSchedule) => {
    setEditingSchedule({ ...schedule });
    setIsEditing(true);
    setDialogOpen(true);
  };

  const handleSave = () => {
    if (!editingSchedule) return;

    if (isEditing && editingSchedule.id) {
      onScheduleUpdate(editingSchedule.id, editingSchedule);
    } else {
      onScheduleCreate(editingSchedule as Omit<ReportSchedule, 'id' | 'createdAt' | 'createdBy'>);
    }

    setDialogOpen(false);
    setEditingSchedule(null);
  };

  const handleDelete = (id: string) => {
    if (window.confirm('このスケジュールを削除しますか？')) {
      onScheduleDelete(id);
    }
  };

  const handleToggleActive = (id: string, isActive: boolean) => {
    onScheduleUpdate(id, { isActive });
  };

  const calculateNextRun = (scheduledTime: Date, frequency: string): Date => {
    const now = new Date();
    let nextRun = new Date(scheduledTime);

    switch (frequency) {
      case 'once':
        return nextRun;
      case 'daily':
        while (nextRun <= now) {
          nextRun = addDays(nextRun, 1);
        }
        break;
      case 'weekly':
        while (nextRun <= now) {
          nextRun = addWeeks(nextRun, 1);
        }
        break;
      case 'monthly':
        while (nextRun <= now) {
          nextRun = addMonths(nextRun, 1);
        }
        break;
    }

    return nextRun;
  };

  const getStatusColor = (schedule: ReportSchedule) => {
    if (!schedule.isActive) return 'default';
    if (schedule.nextRun && schedule.nextRun < new Date()) return 'warning';
    return 'success';
  };

  const getStatusLabel = (schedule: ReportSchedule) => {
    if (!schedule.isActive) return '停止中';
    if (schedule.nextRun && schedule.nextRun < new Date()) return '実行待ち';
    return 'アクティブ';
  };

  const handlePropertyChange = (key: string, value: any) => {
    if (!editingSchedule) return;

    let updatedSchedule = { ...editingSchedule, [key]: value };

    // テンプレートが変更された場合、テンプレート名も更新
    if (key === 'templateId') {
      const template = templates.find(t => t.id === value);
      updatedSchedule.templateName = template?.title || '';
    }

    // スケジュール時間や頻度が変更された場合、次回実行時間を計算
    if (key === 'scheduledTime' || key === 'frequency') {
      const scheduledTime = key === 'scheduledTime' ? value : updatedSchedule.scheduledTime;
      const frequency = key === 'frequency' ? value : updatedSchedule.frequency;
      if (scheduledTime && frequency) {
        updatedSchedule.nextRun = calculateNextRun(scheduledTime, frequency);
      }
    }

    setEditingSchedule(updatedSchedule);
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ja}>
      <Box>
        {/* ヘッダー */}
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <Typography variant="h6">
            レポートスケジュール
          </Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleCreateNew}
          >
            新規スケジュール
          </Button>
        </Box>

        {/* スケジュール一覧 */}
        <Grid container spacing={2}>
          {schedules.map((schedule) => (
            <Grid item xs={12} md={6} lg={4} key={schedule.id}>
              <Card>
                <CardHeader
                  title={schedule.name}
                  subheader={schedule.templateName}
                  action={
                    <Chip
                      label={getStatusLabel(schedule)}
                      color={getStatusColor(schedule) as any}
                      size="small"
                    />
                  }
                />
                <CardContent>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    頻度: {frequencyOptions.find(f => f.value === schedule.frequency)?.label}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    出力形式: {schedule.outputFormat.toUpperCase()}
                  </Typography>
                  {schedule.nextRun && (
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      次回実行: {format(schedule.nextRun, 'yyyy/MM/dd HH:mm')}
                    </Typography>
                  )}
                  {schedule.lastRun && (
                    <Typography variant="body2" color="text.secondary">
                      前回実行: {format(schedule.lastRun, 'yyyy/MM/dd HH:mm')}
                    </Typography>
                  )}
                  {schedule.recipients.length > 0 && (
                    <Box mt={1}>
                      <Typography variant="caption" color="text.secondary">
                        送信先: {schedule.recipients.length}件
                      </Typography>
                    </Box>
                  )}
                </CardContent>
                <CardActions>
                  <Button
                    size="small"
                    startIcon={<RunIcon />}
                    onClick={() => onScheduleRun(schedule.id)}
                    disabled={!schedule.isActive}
                  >
                    実行
                  </Button>
                  <Button
                    size="small"
                    startIcon={<EditIcon />}
                    onClick={() => handleEdit(schedule)}
                  >
                    編集
                  </Button>
                  <Switch
                    size="small"
                    checked={schedule.isActive}
                    onChange={(e) => handleToggleActive(schedule.id, e.target.checked)}
                  />
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>

        {schedules.length === 0 && (
          <Paper sx={{ p: 4, textAlign: 'center' }}>
            <ScheduleIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
            <Typography variant="h6" color="text.secondary" gutterBottom>
              スケジュールされたレポートがありません
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>
              定期的なレポート生成を自動化できます
            </Typography>
            <Button variant="contained" onClick={handleCreateNew}>
              最初のスケジュールを作成
            </Button>
          </Paper>
        )}

        {/* スケジュール編集ダイアログ */}
        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          maxWidth="md"
          fullWidth
        >
          <DialogTitle>
            {isEditing ? 'スケジュール編集' : '新規スケジュール作成'}
          </DialogTitle>
          <DialogContent>
            {editingSchedule && (
              <Grid container spacing={3} sx={{ mt: 1 }}>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="スケジュール名"
                    value={editingSchedule.name || ''}
                    onChange={(e) => handlePropertyChange('name', e.target.value)}
                  />
                </Grid>

                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>レポートテンプレート</InputLabel>
                    <Select
                      value={editingSchedule.templateId || ''}
                      onChange={(e) => handlePropertyChange('templateId', e.target.value)}
                      label="レポートテンプレート"
                    >
                      {templates.map((template) => (
                        <MenuItem key={template.id} value={template.id}>
                          {template.title}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>実行頻度</InputLabel>
                    <Select
                      value={editingSchedule.frequency || 'monthly'}
                      onChange={(e) => handlePropertyChange('frequency', e.target.value)}
                      label="実行頻度"
                    >
                      {frequencyOptions.map((option) => (
                        <MenuItem key={option.value} value={option.value}>
                          {option.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} md={6}>
                  <DateTimePicker
                    label="実行日時"
                    value={editingSchedule.scheduledTime || new Date()}
                    onChange={(date) => handlePropertyChange('scheduledTime', date)}
                    slotProps={{
                      textField: {
                        fullWidth: true,
                      },
                    }}
                  />
                </Grid>

                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>出力形式</InputLabel>
                    <Select
                      value={editingSchedule.outputFormat || 'pdf'}
                      onChange={(e) => handlePropertyChange('outputFormat', e.target.value)}
                      label="出力形式"
                    >
                      {outputFormatOptions.map((option) => (
                        <MenuItem key={option.value} value={option.value}>
                          {option.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    multiline
                    rows={3}
                    label="送信先メールアドレス（カンマ区切り）"
                    value={editingSchedule.recipients?.join(', ') || ''}
                    onChange={(e) => {
                      const recipients = e.target.value
                        .split(',')
                        .map(email => email.trim())
                        .filter(email => email.length > 0);
                      handlePropertyChange('recipients', recipients);
                    }}
                    helperText="複数のメールアドレスをカンマで区切って入力してください"
                  />
                </Grid>

                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={editingSchedule.isActive || false}
                        onChange={(e) => handlePropertyChange('isActive', e.target.checked)}
                      />
                    }
                    label="スケジュールを有効にする"
                  />
                </Grid>

                {editingSchedule.nextRun && (
                  <Grid item xs={12}>
                    <Alert severity="info">
                      次回実行予定: {format(editingSchedule.nextRun, 'yyyy年MM月dd日 HH:mm', { locale: ja })}
                    </Alert>
                  </Grid>
                )}
              </Grid>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialogOpen(false)}>
              キャンセル
            </Button>
            <Button
              onClick={handleSave}
              variant="contained"
              disabled={!editingSchedule?.name || !editingSchedule?.templateId}
            >
              {isEditing ? '更新' : '作成'}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </LocalizationProvider>
  );
};

export default ReportScheduler;