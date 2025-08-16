import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Chip,
  Divider,
  Card,
  CardContent,
  CardHeader,
  IconButton,
  Tooltip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Avatar,
} from '@mui/material';
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  History as HistoryIcon,
  AttachFile as AttachFileIcon,
  Download as DownloadIcon,
  Person as PersonIcon,
  CalendarToday as CalendarIcon,
  Category as CategoryIcon,
  Tag as TagIcon,
  AccessTime as TimeIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale/ja';
import { SupportRecord } from '@/types/record';
import { RECORD_TYPES } from '@/utils/constants';

interface RecordDetailProps {
  record: SupportRecord;
  onEdit?: () => void;
  onDelete?: () => void;
  clientName?: string;
  supporterName?: string;
}

const RecordDetail: React.FC<RecordDetailProps> = ({
  record,
  onEdit,
  onDelete,
  clientName,
  supporterName,
}) => {
  const [showHistory, setShowHistory] = useState(false);

  const getCategoryColor = (category: string) => {
    const colors = {
      positive: 'success',
      issue: 'error',
      response: 'warning',
      general: 'default',
    };
    return colors[category as keyof typeof colors] || 'default';
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'positive':
        return '😊';
      case 'issue':
        return '⚠️';
      case 'response':
        return '🔧';
      case 'general':
        return '📝';
      default:
        return '📝';
    }
  };

  const renderContent = (content: string) => {
    return content
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/^• (.+)$/gm, '<li>$1</li>')
      .replace(/\n/g, '<br>');
  };

  const handleDownloadAttachment = (attachment: any) => {
    // 実際の実装では、attachment.urlからファイルをダウンロード
    window.open(attachment.url, '_blank');
  };

  return (
    <Box>
      {/* ヘッダー */}
      <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={3}>
        <Box>
          <Box display="flex" alignItems="center" gap={2} mb={1}>
            <Typography variant="h4" component="h1">
              {record.title}
            </Typography>
            <Chip
              label={RECORD_TYPES[record.category]}
              color={getCategoryColor(record.category) as any}
              icon={<span>{getCategoryIcon(record.category)}</span>}
            />
          </Box>
          <Typography variant="body2" color="text.secondary">
            記録ID: {record.id}
          </Typography>
        </Box>
        
        {(onEdit || onDelete) && (
          <Box display="flex" gap={1}>
            {record.editHistory && record.editHistory.length > 0 && (
              <Tooltip title="編集履歴">
                <IconButton onClick={() => setShowHistory(true)}>
                  <HistoryIcon />
                </IconButton>
              </Tooltip>
            )}
            {onEdit && (
              <Tooltip title="編集">
                <IconButton onClick={onEdit} color="primary">
                  <EditIcon />
                </IconButton>
              </Tooltip>
            )}
            {onDelete && (
              <Tooltip title="削除">
                <IconButton onClick={onDelete} color="error">
                  <DeleteIcon />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        )}
      </Box>

      {/* 基本情報 */}
      <Card sx={{ mb: 3 }}>
        <CardHeader title="基本情報" />
        <CardContent>
          <Box display="flex" flexWrap="wrap" gap={3}>
            <Box display="flex" alignItems="center" gap={1}>
              <PersonIcon color="action" />
              <Typography variant="body2" color="text.secondary">
                対象者:
              </Typography>
              <Typography variant="body2" fontWeight="medium">
                {clientName || record.clientId}
              </Typography>
            </Box>

            <Box display="flex" alignItems="center" gap={1}>
              <CalendarIcon color="action" />
              <Typography variant="body2" color="text.secondary">
                記録日:
              </Typography>
              <Typography variant="body2" fontWeight="medium">
                {format(new Date(record.date), 'yyyy年MM月dd日(E)', { locale: ja })}
              </Typography>
            </Box>

            <Box display="flex" alignItems="center" gap={1}>
              <CategoryIcon color="action" />
              <Typography variant="body2" color="text.secondary">
                分類:
              </Typography>
              <Typography variant="body2" fontWeight="medium">
                {RECORD_TYPES[record.category]}
              </Typography>
            </Box>

            <Box display="flex" alignItems="center" gap={1}>
              <TimeIcon color="action" />
              <Typography variant="body2" color="text.secondary">
                作成日時:
              </Typography>
              <Typography variant="body2" fontWeight="medium">
                {format(new Date(record.createdAt), 'yyyy/MM/dd HH:mm', { locale: ja })}
              </Typography>
            </Box>

            {record.updatedAt !== record.createdAt && (
              <Box display="flex" alignItems="center" gap={1}>
                <TimeIcon color="action" />
                <Typography variant="body2" color="text.secondary">
                  最終更新:
                </Typography>
                <Typography variant="body2" fontWeight="medium">
                  {format(new Date(record.updatedAt), 'yyyy/MM/dd HH:mm', { locale: ja })}
                </Typography>
              </Box>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* 内容 */}
      <Card sx={{ mb: 3 }}>
        <CardHeader title="記録内容" />
        <CardContent>
          <Box
            sx={{
              '& strong': { fontWeight: 'bold' },
              '& em': { fontStyle: 'italic' },
              '& li': { listStyle: 'disc', ml: 2 },
              lineHeight: 1.8,
            }}
            dangerouslySetInnerHTML={{ __html: renderContent(record.content) }}
          />
        </CardContent>
      </Card>

      {/* タグ */}
      {record.tags.length > 0 && (
        <Card sx={{ mb: 3 }}>
          <CardHeader 
            title="タグ" 
            avatar={<TagIcon />}
          />
          <CardContent>
            <Box display="flex" flexWrap="wrap" gap={1}>
              {record.tags.map((tag, index) => (
                <Chip
                  key={index}
                  label={tag}
                  variant="outlined"
                  color="primary"
                />
              ))}
            </Box>
          </CardContent>
        </Card>
      )}

      {/* 添付ファイル */}
      {record.attachments && record.attachments.length > 0 && (
        <Card sx={{ mb: 3 }}>
          <CardHeader 
            title="添付ファイル" 
            avatar={<AttachFileIcon />}
          />
          <CardContent>
            <List>
              {record.attachments.map((attachment) => (
                <ListItem
                  key={attachment.id}
                  secondaryAction={
                    <IconButton
                      edge="end"
                      onClick={() => handleDownloadAttachment(attachment)}
                    >
                      <DownloadIcon />
                    </IconButton>
                  }
                >
                  <ListItemIcon>
                    <AttachFileIcon />
                  </ListItemIcon>
                  <ListItemText
                    primary={attachment.originalName}
                    secondary={`${(attachment.size / 1024).toFixed(1)} KB • ${format(new Date(attachment.uploadedAt), 'yyyy/MM/dd HH:mm')}`}
                  />
                </ListItem>
              ))}
            </List>
          </CardContent>
        </Card>
      )}

      {/* 編集履歴ダイアログ */}
      <Dialog
        open={showHistory}
        onClose={() => setShowHistory(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>編集履歴</DialogTitle>
        <DialogContent>
          {record.editHistory && record.editHistory.length > 0 ? (
            <List>
              {record.editHistory.map((history) => (
                <ListItem key={history.id} alignItems="flex-start">
                  <ListItemIcon>
                    <Avatar sx={{ width: 32, height: 32 }}>
                      <HistoryIcon fontSize="small" />
                    </Avatar>
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Box display="flex" alignItems="center" gap={1}>
                        <Typography variant="subtitle2">
                          {history.editedBy}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {format(new Date(history.editedAt), 'yyyy/MM/dd HH:mm')}
                        </Typography>
                      </Box>
                    }
                    secondary={
                      <Box mt={1}>
                        {history.changes.map((change, index) => (
                          <Typography key={index} variant="body2" component="div">
                            <strong>{change.field}</strong>を変更:
                            <br />
                            <span style={{ color: '#d32f2f' }}>- {change.oldValue}</span>
                            <br />
                            <span style={{ color: '#2e7d32' }}>+ {change.newValue}</span>
                          </Typography>
                        ))}
                      </Box>
                    }
                  />
                </ListItem>
              ))}
            </List>
          ) : (
            <Typography color="text.secondary">
              編集履歴はありません
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowHistory(false)}>
            閉じる
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default RecordDetail;