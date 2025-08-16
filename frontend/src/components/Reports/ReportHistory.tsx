import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  IconButton,
  Chip,
  Button,
  Menu,
  MenuItem,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Download as DownloadIcon,
  Delete as DeleteIcon,
  MoreVert as MoreVertIcon,
  Refresh as RefreshIcon,
  PictureAsPdf as PdfIcon,
  TableChart as CsvIcon,
  Assessment as ExcelIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale/ja';
import { ReportHistory as ReportHistoryType } from '@/types/report';

interface ReportHistoryProps {
  reports: ReportHistoryType[];
  loading: boolean;
  onDownload: (reportId: string) => void;
  onDelete: (reportId: string) => void;
  onRefresh: () => void;
}

const ReportHistory: React.FC<ReportHistoryProps> = ({
  reports,
  loading,
  onDownload,
  onDelete,
  onRefresh,
}) => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedReport, setSelectedReport] = useState<ReportHistoryType | null>(null);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, report: ReportHistoryType) => {
    setAnchorEl(event.currentTarget);
    setSelectedReport(report);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedReport(null);
  };

  const handleDownload = () => {
    if (selectedReport) {
      onDownload(selectedReport.id);
    }
    handleMenuClose();
  };

  const handleDelete = () => {
    if (selectedReport && window.confirm('このレポートを削除しますか？')) {
      onDelete(selectedReport.id);
    }
    handleMenuClose();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'success';
      case 'generating':
        return 'info';
      case 'failed':
        return 'error';
      case 'expired':
        return 'default';
      default:
        return 'default';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'completed':
        return '完了';
      case 'generating':
        return '生成中';
      case 'failed':
        return '失敗';
      case 'expired':
        return '期限切れ';
      default:
        return status;
    }
  };

  const getFormatIcon = (format: string) => {
    switch (format.toLowerCase()) {
      case 'pdf':
        return <PdfIcon fontSize="small" />;
      case 'csv':
        return <CsvIcon fontSize="small" />;
      case 'excel':
        return <ExcelIcon fontSize="small" />;
      default:
        return null;
    }
  };

  const formatFileSize = (bytes?: number): string => {
    if (!bytes) return '-';
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatParameters = (parameters: Record<string, any>): string => {
    const paramStrings = Object.entries(parameters).map(([key, value]) => {
      if (value instanceof Date) {
        return `${key}: ${format(value, 'yyyy/MM/dd')}`;
      }
      if (Array.isArray(value)) {
        return `${key}: ${value.join(', ')}`;
      }
      return `${key}: ${value}`;
    });
    return paramStrings.join(', ');
  };

  const paginatedReports = reports.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" p={4}>
        <CircularProgress />
      </Box>
    );
  }

  if (reports.length === 0) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="h6" color="text.secondary">
          レポート履歴がありません
        </Typography>
        <Typography variant="body2" color="text.secondary" mt={1}>
          レポートを生成すると、ここに履歴が表示されます
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper>
      <Box p={2} display="flex" justifyContent="space-between" alignItems="center">
        <Typography variant="h6">
          レポート履歴
        </Typography>
        <Button
          variant="outlined"
          startIcon={<RefreshIcon />}
          onClick={onRefresh}
          disabled={loading}
        >
          更新
        </Button>
      </Box>

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>タイトル</TableCell>
              <TableCell>テンプレート</TableCell>
              <TableCell>生成日時</TableCell>
              <TableCell>生成者</TableCell>
              <TableCell>形式</TableCell>
              <TableCell>サイズ</TableCell>
              <TableCell>ステータス</TableCell>
              <TableCell>操作</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {paginatedReports.map((report) => (
              <TableRow key={report.id} hover>
                <TableCell>
                  <Typography variant="body2" fontWeight="medium">
                    {report.title}
                  </Typography>
                  {Object.keys(report.parameters).length > 0 && (
                    <Typography variant="caption" color="text.secondary">
                      {formatParameters(report.parameters)}
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {report.templateName}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {format(new Date(report.generatedAt), 'yyyy/MM/dd HH:mm', { locale: ja })}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {report.generatedBy}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Box display="flex" alignItems="center" gap={0.5}>
                    {getFormatIcon(report.outputFormat)}
                    <Typography variant="body2">
                      {report.outputFormat.toUpperCase()}
                    </Typography>
                  </Box>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {formatFileSize(report.fileSize)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Chip
                    label={getStatusLabel(report.status)}
                    size="small"
                    color={getStatusColor(report.status) as any}
                    variant="outlined"
                  />
                </TableCell>
                <TableCell>
                  <Box display="flex" alignItems="center">
                    {report.status === 'completed' && (
                      <IconButton
                        size="small"
                        onClick={() => onDownload(report.id)}
                        title="ダウンロード"
                      >
                        <DownloadIcon />
                      </IconButton>
                    )}
                    <IconButton
                      size="small"
                      onClick={(e) => handleMenuOpen(e, report)}
                    >
                      <MoreVertIcon />
                    </IconButton>
                  </Box>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        component="div"
        count={reports.length}
        page={page}
        onPageChange={(_, newPage) => setPage(newPage)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(e) => {
          setRowsPerPage(parseInt(e.target.value, 10));
          setPage(0);
        }}
        rowsPerPageOptions={[5, 10, 25]}
        labelRowsPerPage="表示件数:"
        labelDisplayedRows={({ from, to, count }) => 
          `${from}-${to} / ${count !== -1 ? count : `${to}以上`}`
        }
      />

      {/* コンテキストメニュー */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        {selectedReport?.status === 'completed' && (
          <MenuItem onClick={handleDownload}>
            <DownloadIcon sx={{ mr: 1 }} />
            ダウンロード
          </MenuItem>
        )}
        <MenuItem onClick={handleDelete} sx={{ color: 'error.main' }}>
          <DeleteIcon sx={{ mr: 1 }} />
          削除
        </MenuItem>
      </Menu>
    </Paper>
  );
};

export default ReportHistory;