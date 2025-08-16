import React from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Typography,
  useTheme,
} from '@mui/material';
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

// Chart.jsの必要なコンポーネントを登録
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

interface ReportChartProps {
  title: string;
  type: 'bar' | 'line' | 'pie' | 'doughnut';
  data: any;
  height?: number;
  options?: ChartOptions;
}

const ReportChart: React.FC<ReportChartProps> = ({
  title,
  type,
  data,
  height = 300,
  options = {},
}) => {
  const theme = useTheme();

  // デフォルトのチャートオプション
  const defaultOptions: ChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          font: {
            family: theme.typography.fontFamily,
          },
        },
      },
      title: {
        display: false, // CardHeaderでタイトルを表示するため
      },
      tooltip: {
        backgroundColor: theme.palette.background.paper,
        titleColor: theme.palette.text.primary,
        bodyColor: theme.palette.text.primary,
        borderColor: theme.palette.divider,
        borderWidth: 1,
      },
    },
    scales: type === 'bar' || type === 'line' ? {
      x: {
        grid: {
          color: theme.palette.divider,
        },
        ticks: {
          color: theme.palette.text.secondary,
          font: {
            family: theme.typography.fontFamily,
          },
        },
      },
      y: {
        grid: {
          color: theme.palette.divider,
        },
        ticks: {
          color: theme.palette.text.secondary,
          font: {
            family: theme.typography.fontFamily,
          },
        },
      },
    } : undefined,
  };

  // オプションをマージ
  const mergedOptions = {
    ...defaultOptions,
    ...options,
  };

  // データにテーマカラーを適用
  const themedData = {
    ...data,
    datasets: data.datasets?.map((dataset: any, index: number) => ({
      ...dataset,
      backgroundColor: dataset.backgroundColor || [
        theme.palette.primary.main,
        theme.palette.secondary.main,
        theme.palette.error.main,
        theme.palette.warning.main,
        theme.palette.info.main,
        theme.palette.success.main,
        '#FF6384',
        '#36A2EB',
        '#FFCE56',
        '#4BC0C0',
      ][index % 10],
      borderColor: dataset.borderColor || theme.palette.primary.main,
      borderWidth: dataset.borderWidth || 1,
    })),
  };

  const renderChart = () => {
    const chartProps = {
      data: themedData,
      options: mergedOptions,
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

  return (
    <Card sx={{ mb: 2 }}>
      <CardHeader
        title={title}
        titleTypographyProps={{
          variant: 'h6',
          color: 'primary',
        }}
      />
      <CardContent>
        <Box sx={{ height, position: 'relative' }}>
          {renderChart()}
        </Box>
      </CardContent>
    </Card>
  );
};

export default ReportChart;