import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Container,
  Typography,
  Box,
  Button,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  Alert,
} from '@mui/material';
import { Add as AddIcon, Refresh as RefreshIcon } from '@mui/icons-material';
import { ClientList, ClientSearchFilter, ClientDetail } from '@/components/Clients';
import { useClients } from '@/hooks/useClients';

const ClientsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error' | 'info' | 'warning';
  }>({
    open: false,
    message: '',
    severity: 'info',
  });

  // ページ遷移時のメッセージ表示
  useEffect(() => {
    if (location.state?.message) {
      setSnackbar({
        open: true,
        message: location.state.message,
        severity: location.state.severity || 'info',
      });
      // stateをクリア
      navigate(location.pathname, { replace: true });
    }
  }, [location.state, navigate, location.pathname]);

  const {
    clients,
    totalCount,
    loading,
    error,
    page,
    rowsPerPage,
    handlePageChange,
    handleRowsPerPageChange,
    handleSearch,
    handleClearSearch,
    handleDeleteClient,
    refreshClients,
    useClient,
  } = useClients();

  // 選択されたクライアントの詳細データ
  const { data: selectedClient, isLoading: clientLoading } = useClient(selectedClientId || '');

  const handleViewClient = (clientId: string) => {
    setSelectedClientId(clientId);
    setShowDetail(true);
  };

  const handleEditClient = (clientId: string) => {
    navigate(`/clients/${clientId}/edit`);
  };

  const handleAddClient = () => {
    navigate('/clients/new');
  };

  const handleCloseDetail = () => {
    setShowDetail(false);
    setSelectedClientId(null);
  };

  const handleCloseSnackbar = () => {
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  const handleRefresh = () => {
    refreshClients();
    setSnackbar({
      open: true,
      message: 'データを更新しました',
      severity: 'success',
    });
  };

  return (
    <Container maxWidth="lg">
      <Box py={4}>
        {/* ヘッダー */}
        <Grid container justifyContent="space-between" alignItems="center" mb={3}>
          <Grid item>
            <Typography variant="h4" component="h1">
              対象者管理
            </Typography>
            <Typography variant="body1" color="text.secondary">
              対象者の基本情報、障害情報、行政情報を管理します
            </Typography>
          </Grid>
          <Grid item>
            <Box display="flex" gap={1}>
              <Button
                variant="outlined"
                startIcon={<RefreshIcon />}
                onClick={handleRefresh}
                disabled={loading}
              >
                更新
              </Button>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                size="large"
                onClick={handleAddClient}
              >
                新規登録
              </Button>
            </Box>
          </Grid>
        </Grid>

        {/* 検索・フィルター */}
        <ClientSearchFilter
          onSearch={handleSearch}
          onClear={handleClearSearch}
          loading={loading}
        />

        {/* 対象者一覧 */}
        <ClientList
          clients={clients}
          loading={loading}
          error={error}
          totalCount={totalCount}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={handlePageChange}
          onRowsPerPageChange={handleRowsPerPageChange}
          onViewClient={handleViewClient}
          onEditClient={handleEditClient}
        />

        {/* 詳細表示ダイアログ */}
        <Dialog
          open={showDetail}
          onClose={handleCloseDetail}
          maxWidth="md"
          fullWidth
          PaperProps={{
            sx: { minHeight: '80vh' }
          }}
        >
          <DialogTitle>
            対象者詳細
          </DialogTitle>
          <DialogContent>
            {clientLoading ? (
              <Box display="flex" justifyContent="center" p={4}>
                <Typography>読み込み中...</Typography>
              </Box>
            ) : selectedClient ? (
              <ClientDetail
                client={selectedClient}
                onEdit={() => {
                  handleCloseDetail();
                  handleEditClient(selectedClient.id);
                }}
              />
            ) : (
              <Typography color="error">
                対象者情報の読み込みに失敗しました
              </Typography>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseDetail}>
              閉じる
            </Button>
          </DialogActions>
        </Dialog>

        {/* スナックバー */}
        <Snackbar
          open={snackbar.open}
          autoHideDuration={6000}
          onClose={handleCloseSnackbar}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        >
          <Alert
            onClose={handleCloseSnackbar}
            severity={snackbar.severity}
            sx={{ width: '100%' }}
          >
            {snackbar.message}
          </Alert>
        </Snackbar>
      </Box>
    </Container>
  );
};

export default ClientsPage;