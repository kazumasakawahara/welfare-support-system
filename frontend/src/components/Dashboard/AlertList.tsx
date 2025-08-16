import React from 'react';
import {
  Card,
  CardHeader,
  CardContent,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondaryAction,
  Chip,
  Typography,
  Box,
  IconButton,
  Tooltip,
  Alert,
} from '@mui/material';
import {
  Warning as WarningIcon,
  Error as ErrorIcon,
  Info as InfoIcon,
  Visibility as ViewIcon,
  NotificationsActive as AlertIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale/ja';
import { ExpiryAlert } from '@/types/dashboard';

interface AlertListProps {
  alerts: ExpiryAlert[];
  onViewClient?: (clientId: string) => void;
  maxItems?: number;
}

const AlertList: React.FC<AlertListProps> = ({ 
  alerts, 
  onViewClient,
  maxItems = 5 
}) => {
  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <ErrorIcon color="error" />;
      case 'warning':
        return <WarningIcon color="warning" />;
      case 'info':
        return <InfoIcon color="info" />;
      default:
        return <InfoIcon />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'error';
      case 'warning':
        return 'warning';
      case 'info':
        return 'info';
      default:
        return 'default';
    }
  };

  const getAlertTypeLabel = (type: string) => {
    switch (type) {
      case 'handbook':
        return '手帳期限';
      case 'supportLevel':
        return '支援区分期限';
      default:
        return type;
    }
  };

  const getDaysText = (days: number) => {
    if (days === 0) return '今日';
    if (days === 1) return '明日';
    if (days < 0) return `${Math.abs(days)}日経過`;
    return `${days}日後`;
  };

  const displayAlerts = alerts.slice(0, maxItems);
  const hasMoreAlerts = alerts.length > maxItems;

  if (alerts.length === 0) {
    return (
      <Card>
        <CardHeader
          avatar={<AlertIcon />}
          title="有効期限アラート"
          subheader="期限切れ間近の項目はありません"
        />
        <CardContent>
          <Alert severity="success">
            現在、期限切れ間近の手帳や支援区分はありません。
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        avatar={<AlertIcon />}
        title="有効期限アラート"
        subheader={`${alerts.length}件のアラートがあります`}
        action={
          <Box display="flex" gap={1}>
            <Chip
              label={`重要: ${alerts.filter(a => a.severity === 'critical').length}`}
              size="small"
              color="error"
              variant="outlined"
            />
            <Chip
              label={`警告: ${alerts.filter(a => a.severity === 'warning').length}`}
              size="small"
              color="warning"
              variant="outlined"
            />
          </Box>
        }
      />
      <CardContent sx={{ pt: 0 }}>
        <List>
          {displayAlerts.map((alert) => (
            <ListItem key={alert.id} divider>
              <ListItemIcon>
                {getSeverityIcon(alert.severity)}
              </ListItemIcon>
              <ListItemText
                primary={
                  <Box display="flex" alignItems="center" gap={1} mb={0.5}>
                    <Typography variant="subtitle2">
                      {alert.clientName}
                    </Typography>
                    <Chip
                      label={getAlertTypeLabel(alert.alertType)}
                      size="small"
                      color={getSeverityColor(alert.severity) as any}
                      variant="outlined"
                    />
                    <Chip
                      label={alert.ward}
                      size="small"
                      variant="outlined"
                    />
                  </Box>
                }
                secondary={
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      期限: {format(new Date(alert.expiryDate), 'yyyy年MM月dd日', { locale: ja })}
                    </Typography>
                    <Typography 
                      variant="body2" 
                      color={alert.daysUntilExpiry <= 0 ? 'error.main' : 'text.secondary'}
                      fontWeight={alert.daysUntilExpiry <= 7 ? 'bold' : 'normal'}
                    >
                      {getDaysText(alert.daysUntilExpiry)}
                    </Typography>
                  </Box>
                }
              />
              <ListItemSecondaryAction>
                {onViewClient && (
                  <Tooltip title="対象者詳細を表示">
                    <IconButton
                      edge="end"
                      onClick={() => onViewClient(alert.clientId)}
                    >
                      <ViewIcon />
                    </IconButton>
                  </Tooltip>
                )}
              </ListItemSecondaryAction>
            </ListItem>
          ))}
        </List>
        
        {hasMoreAlerts && (
          <Box textAlign="center" mt={2}>
            <Typography variant="body2" color="text.secondary">
              他に{alerts.length - maxItems}件のアラートがあります
            </Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default AlertList;