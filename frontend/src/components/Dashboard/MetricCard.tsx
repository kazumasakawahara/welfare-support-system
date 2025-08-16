import React from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Avatar,
  Chip,
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  TrendingFlat as TrendingFlatIcon,
} from '@mui/icons-material';
import { MetricCard as MetricCardType } from '@/types/dashboard';

interface MetricCardProps {
  metric: MetricCardType;
  onClick?: () => void;
}

const MetricCard: React.FC<MetricCardProps> = ({ metric, onClick }) => {
  const getChangeIcon = () => {
    if (!metric.change) return null;
    
    switch (metric.changeType) {
      case 'increase':
        return <TrendingUpIcon fontSize="small" color="success" />;
      case 'decrease':
        return <TrendingDownIcon fontSize="small" color="error" />;
      case 'neutral':
        return <TrendingFlatIcon fontSize="small" color="action" />;
      default:
        return null;
    }
  };

  const getChangeColor = () => {
    switch (metric.changeType) {
      case 'increase':
        return 'success';
      case 'decrease':
        return 'error';
      case 'neutral':
        return 'default';
      default:
        return 'default';
    }
  };

  const formatValue = (value: number | string): string => {
    if (typeof value === 'number') {
      if (value >= 1000000) {
        return `${(value / 1000000).toFixed(1)}M`;
      } else if (value >= 1000) {
        return `${(value / 1000).toFixed(1)}K`;
      }
      return value.toLocaleString();
    }
    return value;
  };

  return (
    <Card
      sx={{
        height: '100%',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 0.2s ease-in-out',
        '&:hover': onClick ? {
          transform: 'translateY(-2px)',
          boxShadow: 4,
        } : {},
      }}
      onClick={onClick}
    >
      <CardContent>
        <Box display="flex" alignItems="flex-start" justifyContent="space-between">
          <Box flex={1}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {metric.title}
            </Typography>
            <Typography variant="h4" component="div" fontWeight="bold" mb={1}>
              {formatValue(metric.value)}
            </Typography>
            
            {metric.change !== undefined && (
              <Box display="flex" alignItems="center" gap={0.5} mb={1}>
                {getChangeIcon()}
                <Chip
                  label={`${metric.change > 0 ? '+' : ''}${metric.change}%`}
                  size="small"
                  color={getChangeColor() as any}
                  variant="outlined"
                />
              </Box>
            )}
            
            {metric.description && (
              <Typography variant="caption" color="text.secondary">
                {metric.description}
              </Typography>
            )}
          </Box>
          
          <Avatar
            sx={{
              bgcolor: `${metric.color}.main`,
              width: 56,
              height: 56,
            }}
          >
            <span style={{ fontSize: '24px' }}>{metric.icon}</span>
          </Avatar>
        </Box>
      </CardContent>
    </Card>
  );
};

export default MetricCard;