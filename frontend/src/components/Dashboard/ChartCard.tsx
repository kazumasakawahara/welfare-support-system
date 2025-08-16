import React from 'react';
import {
  Card,
  CardHeader,
  CardContent,
  Box,
  Typography,
  useTheme,
} from '@mui/material';
import { ChartData } from '@/types/dashboard';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  data: ChartData;
  type: 'bar' | 'line' | 'pie' | 'doughnut';
  height?: number;
}

// シンプルなSVGベースのチャートコンポーネント
const SimpleBarChart: React.FC<{ data: ChartData; height: number }> = ({ data, height }) => {
  const theme = useTheme();
  const maxValue = Math.max(...data.datasets[0].data);
  const barWidth = 300 / data.labels.length - 10;
  
  // 淡い緑系統の同系色パレット
  const colors = [
    '#E8F5E8', '#C8E6C9', '#A5D6A7', '#81C784', '#66BB6A', 
    '#4CAF50', '#43A047', '#388E3C', '#2E7D32'
  ];
  
  return (
    <Box display="flex" flexDirection="column" alignItems="center">
      <svg width="320" height={height} style={{ overflow: 'visible' }}>
        {data.labels.map((label, index) => {
          const value = data.datasets[0].data[index];
          const barHeight = (value / maxValue) * (height - 40);
          const x = index * (barWidth + 10) + 10;
          const y = height - barHeight - 20;
          
          return (
            <g key={index}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                fill={colors[index % colors.length]}
                rx={2}
              />
              <text
                x={x + barWidth / 2}
                y={height - 5}
                textAnchor="middle"
                fontSize="10"
                fill={theme.palette.text.secondary}
              >
                {label.length > 8 ? `${label.substring(0, 6)}...` : label}
              </text>
              <text
                x={x + barWidth / 2}
                y={y - 5}
                textAnchor="middle"
                fontSize="10"
                fill={theme.palette.text.primary}
                fontWeight="bold"
              >
                {value}
              </text>
            </g>
          );
        })}
      </svg>
    </Box>
  );
};

const SimplePieChart: React.FC<{ data: ChartData; height: number }> = ({ data, height }) => {
  const theme = useTheme();
  const total = data.datasets[0].data.reduce((sum, value) => sum + value, 0);
  const radius = Math.min(height, 300) / 2 - 20;
  const centerX = 160;
  const centerY = height / 2;
  
  let currentAngle = -Math.PI / 2; // Start from top
  
  // 淡い緑系統の同系色パレット
  const colors = [
    '#E8F5E8', // 非常に淡い緑
    '#C8E6C9', // 淡い緑
    '#A5D6A7', // 中程度の淡い緑
    '#81C784', // やや濃い淡い緑
    '#66BB6A', // 中程度の緑
    '#4CAF50', // 標準的な緑
    '#43A047', // やや濃い緑
    '#388E3C', // 濃い緑
    '#2E7D32', // 非常に濃い緑
  ];
  
  return (
    <Box display="flex" alignItems="center" gap={2}>
      <svg width="320" height={height}>
        {data.datasets[0].data.map((value, index) => {
          const percentage = value / total;
          const angle = percentage * 2 * Math.PI;
          const endAngle = currentAngle + angle;
          
          const x1 = centerX + radius * Math.cos(currentAngle);
          const y1 = centerY + radius * Math.sin(currentAngle);
          const x2 = centerX + radius * Math.cos(endAngle);
          const y2 = centerY + radius * Math.sin(endAngle);
          
          const largeArcFlag = angle > Math.PI ? 1 : 0;
          
          const pathData = [
            `M ${centerX} ${centerY}`,
            `L ${x1} ${y1}`,
            `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
            'Z'
          ].join(' ');
          
          const result = (
            <path
              key={index}
              d={pathData}
              fill={colors[index % colors.length]}
              stroke="white"
              strokeWidth="2"
            />
          );
          
          currentAngle = endAngle;
          return result;
        })}
      </svg>
      
      <Box>
        {data.labels.map((label, index) => (
          <Box key={index} display="flex" alignItems="center" gap={1} mb={1}>
            <Box
              width={12}
              height={12}
              bgcolor={colors[index % colors.length]}
              borderRadius="50%"
            />
            <Typography variant="body2">
              {label}: {data.datasets[0].data[index]} ({((data.datasets[0].data[index] / total) * 100).toFixed(1)}%)
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

const SimpleLineChart: React.FC<{ data: ChartData; height: number }> = ({ data, height }) => {
  const theme = useTheme();
  const maxValue = Math.max(...data.datasets[0].data);
  const minValue = Math.min(...data.datasets[0].data);
  const range = maxValue - minValue || 1;
  const pointSpacing = 280 / (data.labels.length - 1);
  
  const points = data.datasets[0].data.map((value, index) => {
    const x = 20 + index * pointSpacing;
    const y = height - 40 - ((value - minValue) / range) * (height - 60);
    return { x, y, value };
  });
  
  const pathData = points.map((point, index) => 
    `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
  ).join(' ');
  
  return (
    <Box display="flex" flexDirection="column" alignItems="center">
      <svg width="320" height={height} style={{ overflow: 'visible' }}>
        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, index) => {
          const y = height - 40 - ratio * (height - 60);
          return (
            <line
              key={index}
              x1={20}
              y1={y}
              x2={300}
              y2={y}
              stroke={theme.palette.divider}
              strokeWidth={1}
              strokeDasharray="2,2"
            />
          );
        })}
        
        {/* Line */}
        <path
          d={pathData}
          fill="none"
          stroke="#4CAF50"
          strokeWidth={2}
        />
        
        {/* Points */}
        {points.map((point, index) => (
          <g key={index}>
            <circle
              cx={point.x}
              cy={point.y}
              r={4}
              fill="#388E3C"
              stroke="white"
              strokeWidth={2}
            />
            <text
              x={point.x}
              y={point.y - 10}
              textAnchor="middle"
              fontSize="10"
              fill={theme.palette.text.primary}
              fontWeight="bold"
            >
              {point.value}
            </text>
          </g>
        ))}
        
        {/* X-axis labels */}
        {data.labels.map((label, index) => (
          <text
            key={index}
            x={20 + index * pointSpacing}
            y={height - 10}
            textAnchor="middle"
            fontSize="10"
            fill={theme.palette.text.secondary}
          >
            {label.length > 6 ? `${label.substring(0, 4)}...` : label}
          </text>
        ))}
      </svg>
    </Box>
  );
};

const ChartCard: React.FC<ChartCardProps> = ({ 
  title, 
  subtitle, 
  data, 
  type, 
  height = 200 
}) => {
  const renderChart = () => {
    if (!data.datasets.length || !data.datasets[0].data.length) {
      return (
        <Box 
          display="flex" 
          alignItems="center" 
          justifyContent="center" 
          height={height}
        >
          <Typography color="text.secondary">
            データがありません
          </Typography>
        </Box>
      );
    }

    switch (type) {
      case 'bar':
        return <SimpleBarChart data={data} height={height} />;
      case 'line':
        return <SimpleLineChart data={data} height={height} />;
      case 'pie':
      case 'doughnut':
        return <SimplePieChart data={data} height={height} />;
      default:
        return <SimpleBarChart data={data} height={height} />;
    }
  };

  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader
        title={title}
        subheader={subtitle}
      />
      <CardContent>
        {renderChart()}
      </CardContent>
    </Card>
  );
};

export default ChartCard;