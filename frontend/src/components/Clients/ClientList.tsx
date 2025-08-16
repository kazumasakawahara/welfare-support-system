import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Chip,
  IconButton,
  Typography,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Visibility as ViewIcon,
  Edit as EditIcon,
  Warning as WarningIcon,
} from '@mui/icons-material';
import { Client } from '@/types/client';
import { HANDBOOK_TYPES, KITAKYUSHU_WARDS } from '@/utils/constants';
import { formatDate, isExpiryNear } from '@/utils/helpers';

interface ClientListProps {
  clients: Client[];
  loading: boolean;
  error: string | null;
  totalCount: number;
  page: number;
  rowsPerPage: number;
  onPageChange: (page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  onViewClient: (clientId: string) => void;
  onEditClient: (clientId: string) => void;
}

const ClientList: React.FC<ClientListProps> = ({
  clients,
  loading,
  error,
  totalCount,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  onViewClient,
  onEditClient,
}) => {
  if (loading) {
    return (
      <Box display="flex" justifyContent="center" p={4}>
        <CircularProgress />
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

  if (clients.length === 0) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="h6" color="text.secondary">
          対象者が見つかりませんでした
        </Typography>
        <Typography variant="body2" color="text.secondary" mt={1}>
          検索条件を変更するか、新しい対象者を登録してください
        </Typography>
      </Paper>
    );
  }

  const handleChangePage = (event: unknown, newPage: number) => {
    onPageChange(newPage);
  };

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    onRowsPerPageChange(parseInt(event.target.value, 10));
  };

  const getExpiryStatus = (client: Client) => {
    const handbookExpiry = new Date(client.disabilityInfo.handbookExpiry);
    const supportLevelExpiry = new Date(client.disabilityInfo.supportLevelExpiry);
    
    const handbookNearExpiry = isExpiryNear(handbookExpiry);
    const supportLevelNearExpiry = isExpiryNear(supportLevelExpiry);
    
    if (handbookNearExpiry || supportLevelNearExpiry) {
      return {
        hasAlert: true,
        message: handbookNearExpiry && supportLevelNearExpiry 
          ? '手帳・支援区分期限切れ間近'
          : handbookNearExpiry 
          ? '手帳期限切れ間近'
          : '支援区分期限切れ間近'
      };
    }
    
    return { hasAlert: false, message: '' };
  };

  return (
    <Paper>
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>氏名</TableCell>
              <TableCell>区</TableCell>
              <TableCell>手帳種別</TableCell>
              <TableCell>支援区分</TableCell>
              <TableCell>期限状況</TableCell>
              <TableCell>操作</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {clients.map((client) => {
              const expiryStatus = getExpiryStatus(client);
              return (
                <TableRow key={client.id} hover>
                  <TableCell>
                    <Box>
                      <Typography variant="body2" fontWeight="medium">
                        {client.personalInfo.lastName} {client.personalInfo.firstName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {client.personalInfo.lastNameKana} {client.personalInfo.firstNameKana}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Chip 
                      label={client.personalInfo.address.ward}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    <Chip 
                      label={HANDBOOK_TYPES[client.disabilityInfo.handbookType]}
                      size="small"
                      color="primary"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    <Chip 
                      label={`区分${client.disabilityInfo.supportLevel}`}
                      size="small"
                      color="secondary"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    {expiryStatus.hasAlert ? (
                      <Box display="flex" alignItems="center" gap={1}>
                        <WarningIcon color="warning" fontSize="small" />
                        <Typography variant="caption" color="warning.main">
                          {expiryStatus.message}
                        </Typography>
                      </Box>
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        正常
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Box display="flex" gap={1}>
                      <IconButton
                        size="small"
                        onClick={() => onViewClient(client.id)}
                        title="詳細表示"
                      >
                        <ViewIcon />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={() => onEditClient(client.id)}
                        title="編集"
                      >
                        <EditIcon />
                      </IconButton>
                    </Box>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={totalCount}
        page={page}
        onPageChange={handleChangePage}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={handleChangeRowsPerPage}
        rowsPerPageOptions={[10, 25, 50]}
        labelRowsPerPage="表示件数:"
        labelDisplayedRows={({ from, to, count }) => 
          `${from}-${to} / ${count !== -1 ? count : `${to}以上`}`
        }
      />
    </Paper>
  );
};

export default ClientList;