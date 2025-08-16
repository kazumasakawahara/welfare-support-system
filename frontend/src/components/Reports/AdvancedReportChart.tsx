import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Typography,
  IconButton,
  Menu,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Grid,
  Switch,
  FormControlLabel,
  Slider,
  useTheme,
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  Settings as SettingsIcon,
  Download as DownloadIcon,
  Fullscreen as FullscreenIcon,
} from '@mui/icons-material';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  ChartOptions,
} from 'chart.js';
import {
  Bar,
  Line,
  Pie,
  Doughnut,
} from 'react-chartjs-2';
import html2canvas from 'html2canvas';
import { saveAs } from 'file-saver';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

interface ChartCustomization {
  showLegend: boolean;
  showGrid: boolean;
  showValues: boolean;
  colorScheme: 'default' | 'kitakyushu' | 'accessibility' | 'monochrome';
  chartHeight: number;
  fontSize: number;
}

interface AdvancedReportChartProps {
  title: string;
  type: 'bar' | 'line' | 'pie' | 'doughnut';
  data: any;
  height?: number;
  customizable?: boolean;
  exportable?: boolean;
}

const AdvancedReportChart: React.FC<AdvancedReportChartProps> = ({
  title,
  type,
  data,
  height = 300,
  customizable = true,
  exportable = true,
}) => {
  const theme = useTheme();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [customization, setCustomization] = useState<ChartCustomization>({
    showLegend: true,
    showGrid: true,
    showValues: false,
    colorScheme: 'kitakyushu',
    chartHeight: height,
    fontSize: 12,
  });

  const chartId = `chart-${title.replace(/\s+/g, '-').toLowerCase()}`;

  // 北九州市カラーパレット
  const colorSchemes = {
    default: [
      theme.palette.primary.main,
      theme.palette.secondary.main,
      theme.palette.error.main,
      theme.palette.warning.main,
      theme.palette.info.main,
      theme.palette.success.main,
    ],
    kitakyushu: [
      '#2E7D32', // 深緑（北九州の自然）
      '#1976D2', // 青（響灘）
      '#F57C00', // オレンジ（工業）
      '#7B1FA2', // 紫（文化）
      '#C62828', // 赤（活力）
      '#00796B', // ティール（環境）
      '#5D4037', // 茶（歴史）
    ],
    accessibility: [
      '#1f77b4', '#ff7f0e', '#2ca02c', '#d62728',
      '#9467bd', '#8c564b', '#e377c2', '#7f7f7f',
    ],
    monochrome: [
      '#000000', '#333333', '#666666', '#999999',
      '#CCCCCC', '#E0E0E0', '#F5F5F5',
    ],
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleSettingsOpen = () => {
    setSettingsOpen(true);
    handleMenuClose();
  };

  const handleFullscreenOpen = () => {
    setFullscreenOpen(true);
    handleMenuClose();
  };

  const handleExportChart = async () => {
    const element = document.getElementById(chartId);
    if (!element) return;

    try {
      const canvas = await html2canvas(element, {
        backgroundColor: '#ffffff',
        scale: 2,
      });
      
      canvas.toBlob((blob) => {
        if (blob) {
          saveAs(blob, `${title}_chart.png`);
        }
      });
    } catch (error) {
      console.error('チャート出力エラー:', error);
    }
    
    handleMenuClose();
  };

  const getChartOptions = (): ChartOptions => {
    const colors = colorSchemes[customization.colorScheme];
    
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: customization.showLegend,
          position: 'top' as const,
          labels: {
            font: {
              family: theme.typography.fontFamily,
              size: customization.fontSize,
            },
            color: theme.palette.text.primary,
          },
        },
        title: {
          display: false,
        },
        tooltip: {
          backgroundColor: theme.palette.background.paper,
          titleColor: theme.palette.text.primary,
          bodyColor: theme.palette.text.primary,
          borderColor: theme.palette.divider,
          borderWidth: 1,
          titleFont: {
            size: customization.fontSize,
          },
          bodyFont: {
            size: customization.fontSize - 1,
          },
        },
        datalabels: customization.showValues ? {
          display: true,
          color: theme.palette.text.primary,
          font: {
            size: customization.fontSize - 2,
          },
        } : {
          display: false,
        },
      },
      scales: (type === 'bar' || type === 'line') ? {
        x: {
          display: true,
          grid: {
            display: customization.showGrid,
            color: theme.palette.divider,
          },
          ticks: {
            color: theme.palette.text.secondary,
            font: {
              family: theme.typography.fontFamily,
              size: customization.fontSize - 1,
            },
          },
        },
        y: {
          display: true,
          grid: {
            display: customization.showGrid,
            color: theme.palette.divider,
          },
          ticks: {
            color: theme.palette.text.secondary,
            font: {
              family: theme.typography.fontFamily,
              size: customization.fontSize - 1,
            },
          },
        },
      } : undefined,
    };
  };

  const getThemedData = () => {
    const colors = colorSchemes[customization.colorScheme];
    
    return {
      ...data,
      datasets: data.datasets?.map((dataset: any, index: number) => ({
        ...dataset,
        backgroundColor: type === 'pie' || type === 'doughnut' 
          ? colors.slice(0, data.labels?.length || colors.length)
          : colors[index % colors.length],
        borderColor: type === 'line' 
          ? colors[index % colors.length]
          : theme.palette.background.paper,
        borderWidth: type === 'line' ? 3 : 1,
        tension: type === 'line' ? 0.4 : undefined,
      })),
    };
  };

  const renderChart = () => {
    const chartProps = {
      data: getThemedData(),
      options: getChartOptions(),
    };

    switch (type) {
      case 'bar':
        return <Bar {...chartProps} />;
      case 'line':
        return <Line {...chartProps} />;
      case 'pie':
        return <Pie {...chartProps} />;
      case 'doughnut':
        return <Doughnut {...chartProps} />;
      default:
        return (
          <Typography color="error" textAlign="center">
            サポートされていないチャートタイプ: {type}
          </Typography>
        );
    }
  };

  const handleCustomizationChange = (key: keyof ChartCustomization, value: any) => {
    setCustomization(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  return (
    <>
      <Card sx={{ mb: 2 }}>
        <CardHeader
          title={title}
          titleTypographyProps={{
            variant: 'h6',
            color: 'primary',
          }}
          action={
            (customizable || exportable) && (
              <IconButton onClick={handleMenuOpen}>
                <MoreVertIcon />
              </IconButton>
            )
          }
        />
        <CardContent>
          <Box 
            id={chartId}
            sx={{ 
              height: customization.chartHeight, 
              position: 'relative',
              p: 1,
            }}
          >
            {renderChart()}
          </Box>
        </CardContent>
      </Card>

      {/* コンテキストメニュー */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        {customizable && (
          <MenuItem onClick={handleSettingsOpen}>
            <SettingsIcon sx={{ mr: 1 }} />
            カスタマイズ
          </MenuItem>
        )}
        <MenuItem onClick={handleFullscreenOpen}>
          <FullscreenIcon sx={{ mr: 1 }} />
          拡大表示
        </MenuItem>
        {exportable && (
          <MenuItem onClick={handleExportChart}>
            <DownloadIcon sx={{ mr: 1 }} />
            画像として保存
          </MenuItem>
        )}
      </Menu>

      {/* カスタマイズダイアログ */}
      <Dialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>チャートカスタマイズ</DialogTitle>
        <DialogContent>
          <Grid container spacing={3} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>カラースキーム</InputLabel>
                <Select
                  value={customization.colorScheme}
                  onChange={(e) => handleCustomizationChange('colorScheme', e.target.value)}
                  label="カラースキーム"
                >
                  <MenuItem value="kitakyushu">北九州市カラー</MenuItem>
                  <MenuItem value="default">デフォルト</MenuItem>
                  <MenuItem value="accessibility">アクセシビリティ</MenuItem>
                  <MenuItem value="monochrome">モノクローム</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            
            <Grid item xs={6}>
              <FormControlLabel
                control={
                  <Switch
                    checked={customization.showLegend}
                    onChange={(e) => handleCustomizationChange('showLegend', e.target.checked)}
                  />
                }
                label="凡例を表示"
              />
            </Grid>
            
            <Grid item xs={6}>
              <FormControlLabel
                control={
                  <Switch
                    checked={customization.showGrid}
                    onChange={(e) => handleCustomizationChange('showGrid', e.target.checked)}
                  />
                }
                label="グリッドを表示"
              />
            </Grid>
            
            <Grid item xs={12}>
              <Typography gutterBottom>チャートの高さ</Typography>
              <Slider
                value={customization.chartHeight}
                onChange={(_, value) => handleCustomizationChange('chartHeight', value)}
                min={200}
                max={600}
                step={50}
                marks
                valueLabelDisplay="auto"
                valueLabelFormat={(value) => `${value}px`}
              />
            </Grid>
            
            <Grid item xs={12}>
              <Typography gutterBottom>フォントサイズ</Typography>
              <Slider
                value={customization.fontSize}
                onChange={(_, value) => handleCustomizationChange('fontSize', value)}
                min={8}
                max={18}
                step={1}
                marks
                valueLabelDisplay="auto"
                valueLabelFormat={(value) => `${value}px`}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSettingsOpen(false)}>
            キャンセル
          </Button>
          <Button onClick={() => setSettingsOpen(false)} variant="contained">
            適用
          </Button>
        </DialogActions>
      </Dialog>

      {/* フルスクリーンダイアログ */}
      <Dialog
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        maxWidth="lg"
        fullWidth
        PaperProps={{
          sx: { height: '90vh' }
        }}
      >
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">{title}</Typography>
            <IconButton onClick={handleExportChart}>
              <DownloadIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ height: '100%', p: 2 }}>
            {renderChart()}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFullscreenOpen(false)}>
            閉じる
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default AdvancedReportChart;