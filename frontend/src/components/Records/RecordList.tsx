import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Chip,
  Avatar,
  Divider,
  Card,
  CardContent,
  CardActions,
  Button,
  Menu,
  MenuItem,
  Alert,
  Pagination,
  FormControl,
  InputLabel,
  Select,
  Grid,
} from '@mui/material';
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  MoreVert as MoreVertIcon,
  Visibility as ViewIcon,
  AttachFile as AttachFileIcon,
  CalendarToday as CalendarIcon,
  Person as PersonIcon,
  Tag as TagIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale/ja';
import { SupportRecord } from '@/types/record';
import { RECORD_TYPES } from '@/utils/constants';

interface RecordListProps {
  records: SupportRecord[];
  loading: boolean;
  error: string | null;
  totalCount: number;
  page: number;
  rowsPerPage: number;
  onPageChange: (page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  onViewRecord: (record: SupportRecord) => void;
  onEditRecord: (record: SupportRecord) => void;
  onDeleteRecord: (recordId: string) => void;
  viewMode?: 'list' | 'card';
  onViewModeChange?: (mode: 'list' | 'card') => void;
}

const RecordList: React.FC<RecordListProps> = ({
  records,
  loading,
  error,
  totalCount,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  onViewRecord,
  onEditRecord,
  onDeleteRecord,
  viewMode = 'card',
  onViewModeChange,
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedRecord, setSelectedRecord] = useState<SupportRecord | null>(null);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, record: SupportRecord) => {
    setAnchorEl(event.currentTarget);
    setSelectedRecord(record);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedRecord(null);
  };

  const handleView = () => {
    if (selectedRecord) {
      onViewRecord(selectedRecord);
    }
    handleMenuClose();
  };

  const handleEdit = () => {
    if (selectedRecord) {
      onEditRecord(selectedRecord);
    }
    handleMenuClose();
  };

  const handleDelete = () => {
    if (selectedRecord && window.confirm('この記録を削除しますか？')) {
      onDeleteRecord(selectedRecord.id);
    }
    handleMenuClose();
  };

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

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" p={4}>
        <Typography>読み込み中...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {error}
      </Alert>
    );
  }

  if (records.length === 0) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="h6" color="text.secondary">
          記録が見つかりませんでした
        </Typography>
        <Typography variant="body2" color="text.secondary" mt={1}>
          検索条件を変更するか、新しい記録を作成してください
        </Typography>
      </Paper>
    );
  }

  const totalPages = Math.ceil(totalCount / rowsPerPage);

  return (
    <Box>
      {/* 表示設定 */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="body2" color="text.secondary">
          {totalCount}件の記録
        </Typography>
        <Box display="flex" gap={1} alignItems="center">
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>表示件数</InputLabel>
            <Select
              value={rowsPerPage}
              onChange={(e) => onRowsPerPageChange(Number(e.target.value))}
              label="表示件数"
            >
              <MenuItem value={10}>10件</MenuItem>
              <MenuItem value={20}>20件</MenuItem>
              <MenuItem value={50}>50件</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </Box>

      {/* 記録一覧 */}
      {viewMode === 'card' ? (
        <Grid container spacing={2}>
          {records.map((record) => (
            <Grid item xs={12} md={6} lg={4} key={record.id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ flexGrow: 1 }}>
                  <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={1}>
                    <Box display="flex" alignItems="center" gap={1}>
                      <Typography variant="body2">
                        {getCategoryIcon(record.category)}
                      </Typography>
                      <Chip
                        label={RECORD_TYPES[record.category]}
                        size="small"
                        color={getCategoryColor(record.category) as any}
                        variant="outlined"
                      />
                    </Box>
                    <IconButton
                      size="small"
                      onClick={(e) => handleMenuOpen(e, record)}
                    >
                      <MoreVertIcon />
                    </IconButton>
                  </Box>

                  <Typography variant="h6" gutterBottom noWrap>
                    {record.title}
                  </Typography>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      mb: 2,
                    }}
                  >
                    {record.content.replace(/<[^>]*>/g, '')} {/* HTMLタグを除去 */}
                  </Typography>

                  <Box display="flex" alignItems="center" gap={1} mb={1}>
                    <CalendarIcon fontSize="small" color="action" />
                    <Typography variant="caption" color="text.secondary">
                      {format(new Date(record.date), 'yyyy年MM月dd日', { locale: ja })}
                    </Typography>
                  </Box>

                  {record.attachments && record.attachments.length > 0 && (
                    <Box display="flex" alignItems="center" gap={1} mb={1}>
                      <AttachFileIcon fontSize="small" color="action" />
                      <Typography variant="caption" color="text.secondary">
                        {record.attachments.length}個の添付ファイル
                      </Typography>
                    </Box>
                  )}

                  {record.tags.length > 0 && (
                    <Box display="flex" flexWrap="wrap" gap={0.5} mt={1}>
                      {record.tags.slice(0, 3).map((tag, index) => (
                        <Chip
                          key={index}
                          label={tag}
                          size="small"
                          variant="outlined"
                          sx={{ fontSize: '0.7rem', height: 20 }}
                        />
                      ))}
                      {record.tags.length > 3 && (
                        <Chip
                          label={`+${record.tags.length - 3}`}
                          size="small"
                          variant="outlined"
                          sx={{ fontSize: '0.7rem', height: 20 }}
                        />
                      )}
                    </Box>
                  )}
                </CardContent>

                <CardActions>
                  <Button size="small" onClick={() => onViewRecord(record)}>
                    詳細
                  </Button>
                  <Button size="small" onClick={() => onEditRecord(record)}>
                    編集
                  </Button>
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      ) : (
        <Paper>
          <List>
            {records.map((record, index) => (
              <React.Fragment key={record.id}>
                <ListItem alignItems="flex-start">
                  <Avatar sx={{ mr: 2, mt: 0.5 }}>
                    {getCategoryIcon(record.category)}
                  </Avatar>
                  <ListItemText
                    primary={
                      <Box display="flex" alignItems="center" gap={1} mb={0.5}>
                        <Typography variant="subtitle1" component="span">
                          {record.title}
                        </Typography>
                        <Chip
                          label={RECORD_TYPES[record.category]}
                          size="small"
                          color={getCategoryColor(record.category) as any}
                          variant="outlined"
                        />
                      </Box>
                    }
                    secondary={
                      <Box>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ mb: 1 }}
                        >
                          {record.content.replace(/<[^>]*>/g, '').substring(0, 100)}
                          {record.content.length > 100 && '...'}
                        </Typography>
                        <Box display="flex" alignItems="center" gap={2} flexWrap="wrap">
                          <Box display="flex" alignItems="center" gap={0.5}>
                            <CalendarIcon fontSize="small" />
                            <Typography variant="caption">
                              {format(new Date(record.date), 'MM/dd', { locale: ja })}
                            </Typography>
                          </Box>
                          {record.attachments && record.attachments.length > 0 && (
                            <Box display="flex" alignItems="center" gap={0.5}>
                              <AttachFileIcon fontSize="small" />
                              <Typography variant="caption">
                                {record.attachments.length}
                              </Typography>
                            </Box>
                          )}
                          {record.tags.length > 0 && (
                            <Box display="flex" alignItems="center" gap={0.5}>
                              <TagIcon fontSize="small" />
                              <Typography variant="caption">
                                {record.tags.slice(0, 2).join(', ')}
                                {record.tags.length > 2 && '...'}
                              </Typography>
                            </Box>
                          )}
                        </Box>
                      </Box>
                    }
                  />
                  <ListItemSecondaryAction>
                    <IconButton
                      edge="end"
                      onClick={(e) => handleMenuOpen(e, record)}
                    >
                      <MoreVertIcon />
                    </IconButton>
                  </ListItemSecondaryAction>
                </ListItem>
                {index < records.length - 1 && <Divider variant="inset" component="li" />}
              </React.Fragment>
            ))}
          </List>
        </Paper>
      )}

      {/* ページネーション */}
      {totalPages > 1 && (
        <Box display="flex" justifyContent="center" mt={3}>
          <Pagination
            count={totalPages}
            page={page + 1}
            onChange={(_, newPage) => onPageChange(newPage - 1)}
            color="primary"
            showFirstButton
            showLastButton
          />
        </Box>
      )}

      {/* コンテキストメニュー */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={handleView}>
          <ViewIcon sx={{ mr: 1 }} />
          詳細表示
        </MenuItem>
        <MenuItem onClick={handleEdit}>
          <EditIcon sx={{ mr: 1 }} />
          編集
        </MenuItem>
        <MenuItem onClick={handleDelete} sx={{ color: 'error.main' }}>
          <DeleteIcon sx={{ mr: 1 }} />
          削除
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default RecordList;