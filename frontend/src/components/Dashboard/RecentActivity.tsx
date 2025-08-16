import React from 'react';
import {
  Card,
  CardHeader,
  CardContent,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Avatar,
  Typography,
  Box,
  Chip,
} from '@mui/material';
import {
  PersonAdd as PersonAddIcon,
  Assignment as AssignmentIcon,
  Edit as EditIcon,
  NotificationImportant as AlertIcon,
  Timeline as ActivityIcon,
} from '@mui/icons-material';
import { format, formatDistanceToNow } from 'date-fns';
import { ja } from 'date-fns/locale/ja';
import { RecentActivity as RecentActivityType } from '@/types/dashboard';

interface RecentActivityProps {
  activities: RecentActivityType[];
  maxItems?: number;
}

const RecentActivity: React.FC<RecentActivityProps> = ({ 
  activities, 
  maxItems = 10 
}) => {
  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'client_created':
        return <PersonAddIcon />;
      case 'record_created':
        return <AssignmentIcon />;
      case 'record_updated':
        return <EditIcon />;
      case 'alert_generated':
        return <AlertIcon />;
      default:
        return <ActivityIcon />;
    }
  };

  const getActivityColor = (type: string) => {
    switch (type) {
      case 'client_created':
        return 'success';
      case 'record_created':
        return 'primary';
      case 'record_updated':
        return 'info';
      case 'alert_generated':
        return 'warning';
      default:
        return 'default';
    }
  };

  const getActivityTypeLabel = (type: string) => {
    switch (type) {
      case 'client_created':
        return '対象者登録';
      case 'record_created':
        return '記録作成';
      case 'record_updated':
        return '記録更新';
      case 'alert_generated':
        return 'アラート';
      default:
        return type;
    }
  };

  const displayActivities = activities.slice(0, maxItems);

  if (activities.length === 0) {
    return (
      <Card>
        <CardHeader
          avatar={<ActivityIcon />}
          title="最近のアクティビティ"
          subheader="アクティビティはありません"
        />
        <CardContent>
          <Typography color="text.secondary" textAlign="center">
            最近のアクティビティはありません
          </Typography>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        avatar={<ActivityIcon />}
        title="最近のアクティビティ"
        subheader={`${activities.length}件のアクティビティ`}
      />
      <CardContent sx={{ pt: 0 }}>
        <List>
          {displayActivities.map((activity) => (
            <ListItem key={activity.id} alignItems="flex-start">
              <ListItemIcon>
                <Avatar
                  sx={{
                    bgcolor: `${getActivityColor(activity.type)}.main`,
                    width: 32,
                    height: 32,
                  }}
                >
                  {getActivityIcon(activity.type)}
                </Avatar>
              </ListItemIcon>
              <ListItemText
                primary={
                  <Box display="flex" alignItems="center" gap={1} mb={0.5}>
                    <Typography variant="subtitle2">
                      {activity.title}
                    </Typography>
                    <Chip
                      label={getActivityTypeLabel(activity.type)}
                      size="small"
                      color={getActivityColor(activity.type) as any}
                      variant="outlined"
                    />
                  </Box>
                }
                secondary={
                  <Box>
                    <Typography variant="body2" color="text.secondary" mb={0.5}>
                      {activity.description}
                    </Typography>
                    <Box display="flex" alignItems="center" gap={2} flexWrap="wrap">
                      <Typography variant="caption" color="text.secondary">
                        {formatDistanceToNow(new Date(activity.timestamp), { 
                          addSuffix: true, 
                          locale: ja 
                        })}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {format(new Date(activity.timestamp), 'MM/dd HH:mm')}
                      </Typography>
                      {activity.userName && (
                        <Chip
                          label={activity.userName}
                          size="small"
                          variant="outlined"
                        />
                      )}
                      {activity.clientName && (
                        <Chip
                          label={activity.clientName}
                          size="small"
                          variant="outlined"
                          color="primary"
                        />
                      )}
                    </Box>
                  </Box>
                }
              />
            </ListItem>
          ))}
        </List>
        
        {activities.length > maxItems && (
          <Box textAlign="center" mt={2}>
            <Typography variant="body2" color="text.secondary">
              他に{activities.length - maxItems}件のアクティビティがあります
            </Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default RecentActivity;