import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Button,
  Card,
  CardContent,
  CardActions,
  Chip,
  FormControlLabel,
  Checkbox,
  Divider,
  Alert,
} from '@mui/material';
import {
  DatePicker,
  LocalizationProvider,
} from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFnsV2';
import { ja } from 'date-fns/locale/ja';
import {
  PictureAsPdf as PdfIcon,
  TableChart as CsvIcon,
  Assessment as ExcelIcon,
  BarChart as ChartIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { ReportConfig as ReportConfigType, ReportRequest } from '@/types/report';
import { KITAKYUSHU_WARDS } from '@/utils/constants';

interface ReportConfigProps {
  reportConfigs: ReportConfigType[];
  onGenerateReport: (request: ReportRequest) => void;
  loading?: boolean;
}

const ReportConfig: React.FC<ReportConfigProps> = ({
  reportConfigs,
  onGenerateReport,
  loading = false,
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<ReportConfigType | null>(null);
  const [parameters, setParameters] = useState<Record<string, any>>({});
  const [outputFormat, setOutputFormat] = useState<'pdf' | 'csv' | 'excel'>('pdf');
  const [includeCharts, setIncludeCharts] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleTemplateSelect = (template: ReportConfigType) => {
    setSelectedTemplate(template);
    // パラメータの初期値を設定
    const initialParams: Record<string, any> = {};
    template.parameters.forEach(param => {
      if (param.defaultValue !== undefined) {
        initialParams[param.id] = param.defaultValue;
      } else if (param.type === 'dateRange') {
        // デフォルトで今月の範囲を設定
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        initialParams[`${param.id}_start`] = startOfMonth;
        initialParams[`${param.id}_end`] = endOfMonth;
      }
    });
    setParameters(initialParams);
    setErrors({});
  };

  const handleParameterChange = (paramId: string, value: any) => {
    setParameters(prev => ({
      ...prev,
      [paramId]: value,
    }));
    
    // エラーをクリア
    if (errors[paramId]) {
      setErrors(prev => ({
        ...prev,
        [paramId]: '',
      }));
    }
  };

  const validateParameters = (): boolean => {
    if (!selectedTemplate) return false;
    
    const newErrors: Record<string, string> = {};
    
    selectedTemplate.parameters.forEach(param => {
      if (param.required) {
        if (param.type === 'dateRange') {
          const startValue = parameters[`${param.id}_start`];
          const endValue = parameters[`${param.id}_end`];
          if (!startValue || !endValue) {
            newErrors[param.id] = `${param.label}は必須です`;
          } else if (startValue >= endValue) {
            newErrors[param.id] = '開始日は終了日より前である必要があります';
          }
        } else {
          const value = parameters[param.id];
          if (value === undefined || value === null || value === '') {
            newErrors[param.id] = `${param.label}は必須です`;
          }
        }
      }
      
      // バリデーション
      if (param.validation && parameters[param.id] !== undefined) {
        const value = parameters[param.id];
        if (param.validation.min !== undefined && value < param.validation.min) {
          newErrors[param.id] = `${param.label}は${param.validation.min}以上である必要があります`;
        }
        if (param.validation.max !== undefined && value > param.validation.max) {
          newErrors[param.id] = `${param.label}は${param.validation.max}以下である必要があります`;
        }
      }
    });
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleGenerate = () => {
    if (!selectedTemplate || !validateParameters()) {
      return;
    }
    
    const request: ReportRequest = {
      templateId: selectedTemplate.id,
      parameters,
      outputFormat,
      includeCharts: includeCharts && selectedTemplate.template.includeCharts,
    };
    
    onGenerateReport(request);
  };

  const renderParameterInput = (param: any) => {
    const value = parameters[param.id];
    const error = errors[param.id];
    
    switch (param.type) {
      case 'date':
        return (
          <DatePicker
            label={param.label}
            value={value || null}
            onChange={(date) => handleParameterChange(param.id, date)}
            slotProps={{
              textField: {
                fullWidth: true,
                required: param.required,
                error: !!error,
                helperText: error,
              },
            }}
          />
        );
        
      case 'dateRange':
        return (
          <Grid container spacing={2}>
            <Grid item xs={6}>
              <DatePicker
                label={`${param.label} (開始)`}
                value={parameters[`${param.id}_start`] || null}
                onChange={(date) => handleParameterChange(`${param.id}_start`, date)}
                slotProps={{
                  textField: {
                    fullWidth: true,
                    required: param.required,
                    error: !!error,
                  },
                }}
              />
            </Grid>
            <Grid item xs={6}>
              <DatePicker
                label={`${param.label} (終了)`}
                value={parameters[`${param.id}_end`] || null}
                onChange={(date) => handleParameterChange(`${param.id}_end`, date)}
                slotProps={{
                  textField: {
                    fullWidth: true,
                    required: param.required,
                    error: !!error,
                    helperText: error,
                  },
                }}
              />
            </Grid>
          </Grid>
        );
        
      case 'select':
        return (
          <FormControl fullWidth required={param.required} error={!!error}>
            <InputLabel>{param.label}</InputLabel>
            <Select
              value={value || ''}
              onChange={(e) => handleParameterChange(param.id, e.target.value)}
              label={param.label}
            >
              {param.options?.map((option: any) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
            {error && (
              <Typography variant="caption" color="error" sx={{ mt: 0.5 }}>
                {error}
              </Typography>
            )}
          </FormControl>
        );
        
      case 'multiSelect':
        return (
          <FormControl fullWidth required={param.required} error={!!error}>
            <InputLabel>{param.label}</InputLabel>
            <Select
              multiple
              value={value || []}
              onChange={(e) => handleParameterChange(param.id, e.target.value)}
              label={param.label}
              renderValue={(selected) => (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {(selected as string[]).map((val) => {
                    const option = param.options?.find((opt: any) => opt.value === val);
                    return (
                      <Chip key={val} label={option?.label || val} size="small" />
                    );
                  })}
                </Box>
              )}
            >
              {param.options?.map((option: any) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
            {error && (
              <Typography variant="caption" color="error" sx={{ mt: 0.5 }}>
                {error}
              </Typography>
            )}
          </FormControl>
        );
        
      case 'text':
        return (
          <TextField
            fullWidth
            label={param.label}
            value={value || ''}
            onChange={(e) => handleParameterChange(param.id, e.target.value)}
            required={param.required}
            error={!!error}
            helperText={error}
          />
        );
        
      case 'number':
        return (
          <TextField
            fullWidth
            type="number"
            label={param.label}
            value={value || ''}
            onChange={(e) => handleParameterChange(param.id, Number(e.target.value))}
            required={param.required}
            error={!!error}
            helperText={error}
            inputProps={{
              min: param.validation?.min,
              max: param.validation?.max,
            }}
          />
        );
        
      case 'boolean':
        return (
          <FormControlLabel
            control={
              <Checkbox
                checked={value || false}
                onChange={(e) => handleParameterChange(param.id, e.target.checked)}
              />
            }
            label={param.label}
          />
        );
        
      default:
        return null;
    }
  };

  const getFormatIcon = (format: string) => {
    switch (format) {
      case 'pdf':
        return <PdfIcon />;
      case 'csv':
        return <CsvIcon />;
      case 'excel':
        return <ExcelIcon />;
      default:
        return null;
    }
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ja}>
      <Box>
        {/* テンプレート選択 */}
        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            レポートテンプレート選択
          </Typography>
          <Grid container spacing={2}>
            {reportConfigs.map((config) => (
              <Grid item xs={12} md={6} lg={4} key={config.id}>
                <Card
                  sx={{
                    cursor: 'pointer',
                    border: selectedTemplate?.id === config.id ? 2 : 1,
                    borderColor: selectedTemplate?.id === config.id ? 'primary.main' : 'divider',
                    '&:hover': {
                      boxShadow: 2,
                    },
                  }}
                  onClick={() => handleTemplateSelect(config)}
                >
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      {config.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" paragraph>
                      {config.description}
                    </Typography>
                    <Box display="flex" gap={1} flexWrap="wrap">
                      <Chip label={config.type} size="small" />
                      {config.outputFormats.map((format) => (
                        <Chip
                          key={format}
                          icon={getFormatIcon(format)}
                          label={format.toUpperCase()}
                          size="small"
                          variant="outlined"
                        />
                      ))}
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Paper>

        {/* パラメータ設定 */}
        {selectedTemplate && (
          <Paper sx={{ p: 3, mb: 3 }}>
            <Typography variant="h6" gutterBottom>
              レポート設定
            </Typography>
            
            <Grid container spacing={3}>
              {selectedTemplate.parameters.map((param) => (
                <Grid item xs={12} md={6} key={param.id}>
                  {renderParameterInput(param)}
                </Grid>
              ))}
            </Grid>

            <Divider sx={{ my: 3 }} />

            {/* 出力設定 */}
            <Typography variant="subtitle1" gutterBottom>
              出力設定
            </Typography>
            
            <Grid container spacing={3}>
              <Grid item xs={12} md={4}>
                <FormControl fullWidth>
                  <InputLabel>出力形式</InputLabel>
                  <Select
                    value={outputFormat}
                    onChange={(e) => setOutputFormat(e.target.value as any)}
                    label="出力形式"
                  >
                    {selectedTemplate.outputFormats.map((format) => (
                      <MenuItem key={format} value={format}>
                        <Box display="flex" alignItems="center" gap={1}>
                          {getFormatIcon(format)}
                          {format.toUpperCase()}
                        </Box>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              
              {selectedTemplate.template.includeCharts && (
                <Grid item xs={12} md={4}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={includeCharts}
                        onChange={(e) => setIncludeCharts(e.target.checked)}
                        icon={<ChartIcon />}
                        checkedIcon={<ChartIcon />}
                      />
                    }
                    label="グラフを含める"
                  />
                </Grid>
              )}
            </Grid>

            <Box mt={3} display="flex" justifyContent="flex-end">
              <Button
                variant="contained"
                size="large"
                onClick={handleGenerate}
                disabled={loading}
              >
                {loading ? 'レポート生成中...' : 'レポート生成'}
              </Button>
            </Box>
          </Paper>
        )}

        {/* 説明 */}
        {!selectedTemplate && (
          <Alert severity="info">
            上記からレポートテンプレートを選択してください。各テンプレートには異なるパラメータと出力形式が用意されています。
          </Alert>
        )}
      </Box>
    </LocalizationProvider>
  );
};

export default ReportConfig;