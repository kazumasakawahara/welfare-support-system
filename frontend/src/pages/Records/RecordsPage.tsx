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
  Breadcrumbs,
  Link,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import {
  Add as AddIcon,
  Refresh as RefreshIcon,
  Home as HomeIcon,
  Assignment as RecordIcon,
  ViewList as ListViewIcon,
  ViewModule as CardViewIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  RecordList, 
  RecordSearchFilter, 
  RecordDetail, 
  RecordForm 
} from '@/components/Records';
import recordService from '@/services/recordService';
import { 
  SupportRecord, 
  CreateRecordRequest, 
  UpdateRecordRequest, 
  RecordSearchCriteria 
} from '@/types/record';
import { getErrorMessage } from '@/utils/helpers';

const RecordsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [selectedRecord, setSelectedRecord] = useState<SupportRecord | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState<SupportRecord | null>(null);
  const [searchCriteria, setSearchCriteria] = useState<RecordSearchCriteria>({});
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [viewMode, setViewMode] = useState<'list' | 'card'>('card');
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
      navigate(location.pathname, { replace: true });
    }
  }, [location.state, navigate, location.pathname]);

  // 記録一覧取得
  const {
    data: recordsData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['records', page, rowsPerPage, searchCriteria],
    queryFn: async () => {
      if (Object.keys(searchCriteria).length > 0) {
        const searchResults = await recordService.searchRecords(searchCriteria);
        const startIndex = page * rowsPerPage;
        const endIndex = startIndex + rowsPerPage;
        const paginatedResults = searchResults.slice(startIndex, endIndex);
        
        return {
          data: paginatedResults,
          total: searchResults.length,
          page: page + 1,
          limit: rowsPerPage,
        };
      }

      return await recordService.getRecords({
        page: page + 1,
        limit: rowsPerPage,
      });
    },
    staleTime: 5 * 60 * 1000,
  });

  // 利用可能な対象者一覧取得
  const { data: availableClients = [] } = useQuery({
    queryKey: ['availableClients'],
    queryFn: () => recordService.getAvailableClients(),
    staleTime: 10 * 60 * 1000,
  });

  // よく使用されるタグ取得
  const { data: commonTags = [] } = useQuery({
    queryKey: ['commonTags'],
    queryFn: () => recordService.getCommonTags(),
    staleTime: 10 * 60 * 1000,
  });

  // 記録作成
  const createMutation = useMutation({
    mutationFn: (data: CreateRecordRequest) => recordService.createRecord(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      setShowForm(false);
      setSnackbar({
        open: true,
        message: '記録を作成しました',
        severity: 'success',
      });
    },
    onError: (error) => {
      setSnackbar({
        open: true,
        message: getErrorMessage(error),
        severity: 'error',
      });
    },
  });

  // 記録更新
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateRecordRequest }) => 
      recordService.updateRecord(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      setShowForm(false);
      setEditingRecord(null);
      setSnackbar({
        open: true,
        message: '記録を更新しました',
        severity: 'success',
      });
    },
    onError: (error) => {
      setSnackbar({
        open: true,
        message: getErrorMessage(error),
        severity: 'error',
      });
    },
  });

  // 記録削除
  const deleteMutation = useMutation({
    mutationFn: (id: string) => recordService.deleteRecord(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['records'] });
      setShowDetail(false);
      setSelectedRecord(null);
      setSnackbar({
        open: true,
        message: '記録を削除しました',
        severity: 'success',
      });
    },
    onError: (error) => {
      setSnackbar({
        open: true,
        message: getErrorMessage(error),
        severity: 'error',
      });
    },
  });

  const handleViewRecord = (record: SupportRecord) => {
    setSelectedRecord(record);
    setShowDetail(true);
  };

  const handleEditRecord = (record: SupportRecord) => {
    setEditingRecord(record);
    setShowForm(true);
  };

  const handleDeleteRecord = (recordId: string) => {
    if (window.confirm('この記録を削除しますか？')) {
      deleteMutation.mutate(recordId);
    }
  };

  const handleAddRecord = () => {
    setEditingRecord(null);
    setShowForm(true);
  };

  const handleFormSubmit = async (data: CreateRecordRequest | UpdateRecordRequest) => {
    if (editingRecord) {
      updateMutation.mutate({ id: editingRecord.id, data: data as UpdateRecordRequest });
    } else {
      createMutation.mutate(data as CreateRecordRequest);
    }
  };

  const handleSearch = (criteria: RecordSearchCriteria) => {
    setSearchCriteria(criteria);
    setPage(0);
  };

  const handleClearSearch = () => {
    setSearchCriteria({});
    setPage(0);
  };

  const handleRefresh = () => {
    refetch();
    setSnackbar({
      open: true,
      message: 'データを更新しました',
      severity: 'success',
    });
  };

  const handleCloseSnackbar = () => {
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  const getClientName = (clientId: string) => {
    return availableClients.find(c => c.id === clientId)?.name || clientId;
  };

  return (
    <Container maxWidth="xl">
      <Box py={4}>
        {/* パンくずリスト */}
        <Breadcrumbs sx={{ mb: 3 }}>
          <Link
            color="inherit"
            href="/dashboard"
            sx={{ display: 'flex', alignItems: 'center' }}
          >
            <HomeIcon sx={{ mr: 0.5 }} fontSize="inherit" />
            ダッシュボード
          </Link>
          <Typography
            color="text.primary"
            sx={{ display: 'flex', alignItems: 'center' }}
          >
            <RecordIcon sx={{ mr: 0.5 }} fontSize="inherit" />
            支援記録
          </Typography>
        </Breadcrumbs>

        {/* ページヘッダー */}
        <Grid container justifyContent="space-between" alignItems="center" mb={3}>
          <Grid item>
            <Typography variant="h4" component="h1">
              支援記録
            </Typography>
            <Typography variant="body1" color="text.secondary">
              日々の支援記録を作成・管理します
            </Typography>
          </Grid>
          <Grid item>
            <Box display="flex" gap={1} alignItems="center">
              <ToggleButtonGroup
                value={viewMode}
                exclusive
                onChange={(_, newMode) => newMode && setViewMode(newMode)}
                size="small"
              >
                <ToggleButton value="list">
                  <ListViewIcon />
                </ToggleButton>
                <ToggleButton value="card">
                  <CardViewIcon />
                </ToggleButton>
              </ToggleButtonGroup>
              <Button
                variant="outlined"
                startIcon={<RefreshIcon />}
                onClick={handleRefresh}
                disabled={isLoading}
              >
                更新
              </Button>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                size="large"
                onClick={handleAddRecord}
              >
                新規作成
              </Button>
            </Box>
          </Grid>
        </Grid>

        {/* 検索・フィルター */}
        <RecordSearchFilter
          onSearch={handleSearch}
          onClear={handleClearSearch}
          loading={isLoading}
          availableClients={availableClients}
          availableTags={commonTags}
        />

        {/* 記録一覧 */}
        <RecordList
          records={recordsData?.data || []}
          loading={isLoading}
          error={error ? getErrorMessage(error) : null}
          totalCount={recordsData?.total || 0}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={setPage}
          onRowsPerPageChange={setRowsPerPage}
          onViewRecord={handleViewRecord}
          onEditRecord={handleEditRecord}
          onDeleteRecord={handleDeleteRecord}
          viewMode={viewMode}
        />

        {/* 記録詳細ダイアログ */}
        <Dialog
          open={showDetail}
          onClose={() => setShowDetail(false)}
          maxWidth="md"
          fullWidth
          PaperProps={{
            sx: { minHeight: '80vh' }
          }}
        >
          <DialogTitle>
            記録詳細
          </DialogTitle>
          <DialogContent>
            {selectedRecord && (
              <RecordDetail
                record={selectedRecord}
                clientName={getClientName(selectedRecord.clientId)}
                onEdit={() => {
                  setShowDetail(false);
                  handleEditRecord(selectedRecord);
                }}
                onDelete={() => handleDeleteRecord(selectedRecord.id)}
              />
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setShowDetail(false)}>
              閉じる
            </Button>
          </DialogActions>
        </Dialog>

        {/* 記録作成・編集ダイアログ */}
        <Dialog
          open={showForm}
          onClose={() => setShowForm(false)}
          maxWidth="lg"
          fullWidth
          PaperProps={{
            sx: { minHeight: '80vh' }
          }}
        >
          <DialogTitle>
            {editingRecord ? '記録編集' : '記録作成'}
          </DialogTitle>
          <DialogContent>
            <RecordForm
              record={editingRecord || undefined}
              onSubmit={handleFormSubmit}
              onCancel={() => setShowForm(false)}
              loading={createMutation.isPending || updateMutation.isPending}
              availableClients={availableClients}
              commonTags={commonTags}
            />
          </DialogContent>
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

export default RecordsPage;