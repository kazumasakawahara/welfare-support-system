import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  Box,
  Button,
  Alert,
  CircularProgress,
  Breadcrumbs,
  Link,
  Fab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  DialogContentText,
  Snackbar,
} from '@mui/material';
import {
  Home as HomeIcon,
  People as PeopleIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  ArrowBack as BackIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import clientService from '@/services/clientService';
import { ClientDetail } from '@/components/Clients';
import { getErrorMessage } from '@/utils/helpers';

const ClientDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error' | 'info' | 'warning';
  }>({
    open: false,
    message: '',
    severity: 'info',
  });

  // 対象者詳細データ取得
  const {
    data: client,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['client', id],
    queryFn: () => clientService.getClient(id!),
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // 5分間キャッシュ
  });

  // 対象者削除ミューテーション
  const deleteMutation = useMutation({
    mutationFn: (clientId: string) => clientService.deleteClient(clientId),
    onSuccess: () => {
      setSnackbar({
        open: true,
        message: '対象者を削除しました',
        severity: 'success',
      });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      setTimeout(() => navigate('/clients'), 1000); // 1秒後に遷移
    },
    onError: (error) => {
      setSnackbar({
        open: true,
        message: `削除に失敗しました: ${getErrorMessage(error)}`,
        severity: 'error',
      });
    },
  });

  const handleEdit = () => {
    navigate(`/clients/${id}/edit`);
  };

  const handleDelete = () => {
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (id) {
      deleteMutation.mutate(id);
    }
    setDeleteDialogOpen(false);
  };

  const handleDeleteCancel = () => {
    setDeleteDialogOpen(false);
  };

  const handleBack = () => {
    navigate(-1);
  };

  const handleSnackbarClose = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  if (isLoading) {
    return (
      <Container maxWidth="lg">
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg">
        <Box py={4}>
          <Alert severity="error" sx={{ mb: 2 }}>
            対象者の詳細情報の取得に失敗しました: {getErrorMessage(error)}
          </Alert>
          <Button
            variant="outlined"
            startIcon={<BackIcon />}
            onClick={handleBack}
          >
            戻る
          </Button>
        </Box>
      </Container>
    );
  }

  if (!client) {
    return (
      <Container maxWidth="lg">
        <Box py={4}>
          <Alert severity="info" sx={{ mb: 2 }}>
            対象者が見つかりませんでした
          </Alert>
          <Button
            variant="outlined"
            startIcon={<BackIcon />}
            onClick={handleBack}
          >
            戻る
          </Button>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg">
      <Box py={4}>
        {/* パンくずリスト */}
        <Breadcrumbs sx={{ mb: 3 }}>
          <Link
            component="button"
            variant="body1"
            onClick={() => navigate('/')}
            sx={{ display: 'flex', alignItems: 'center' }}
          >
            <HomeIcon sx={{ mr: 0.5 }} fontSize="inherit" />
            ホーム
          </Link>
          <Link
            component="button"
            variant="body1"
            onClick={() => navigate('/clients')}
            sx={{ display: 'flex', alignItems: 'center' }}
          >
            <PeopleIcon sx={{ mr: 0.5 }} fontSize="inherit" />
            対象者管理
          </Link>
          <Typography
            color="text.primary"
            sx={{ display: 'flex', alignItems: 'center' }}
          >
            対象者詳細
          </Typography>
        </Breadcrumbs>

        {/* ページヘッダー */}
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={4}>
          <Box>
            <Typography variant="h4" component="h1" gutterBottom>
              {client.personalInfo.lastName} {client.personalInfo.firstName}
            </Typography>
            <Typography variant="body1" color="text.secondary">
              対象者詳細情報
            </Typography>
          </Box>
          <Box display="flex" gap={1}>
            <Button
              variant="outlined"
              startIcon={<BackIcon />}
              onClick={handleBack}
            >
              戻る
            </Button>
            <Button
              variant="contained"
              startIcon={<EditIcon />}
              onClick={handleEdit}
            >
              編集
            </Button>
            <Button
              variant="outlined"
              color="error"
              startIcon={<DeleteIcon />}
              onClick={handleDelete}
            >
              削除
            </Button>
          </Box>
        </Box>

        {/* 対象者詳細 */}
        <ClientDetail client={client} onEdit={handleEdit} />

        {/* フローティングアクションボタン */}
        <Fab
          color="primary"
          sx={{ position: 'fixed', bottom: 16, right: 16 }}
          onClick={handleEdit}
        >
          <EditIcon />
        </Fab>

        {/* 削除確認ダイアログ */}
        <Dialog
          open={deleteDialogOpen}
          onClose={handleDeleteCancel}
          aria-labelledby="delete-dialog-title"
          aria-describedby="delete-dialog-description"
        >
          <DialogTitle id="delete-dialog-title">
            対象者の削除
          </DialogTitle>
          <DialogContent>
            <DialogContentText id="delete-dialog-description">
              この対象者を削除してもよろしいですか？
              削除すると、関連する支援記録も全て削除されます。
              この操作は取り消すことができません。
            </DialogContentText>
            <Alert severity="warning" sx={{ mt: 2 }}>
              <Typography variant="body2">
                削除対象: {client.personalInfo.lastName} {client.personalInfo.firstName}
              </Typography>
            </Alert>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleDeleteCancel}>
              キャンセル
            </Button>
            <Button
              onClick={handleDeleteConfirm}
              color="error"
              variant="contained"
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? '削除中...' : '削除'}
            </Button>
          </DialogActions>
        </Dialog>

        {/* 通知スナックバー */}
        <Snackbar
          open={snackbar.open}
          autoHideDuration={4000}
          onClose={handleSnackbarClose}
          anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        >
          <Alert
            onClose={handleSnackbarClose}
            severity={snackbar.severity}
            variant="filled"
            sx={{ width: '100%' }}
          >
            {snackbar.message}
          </Alert>
        </Snackbar>
      </Box>
    </Container>
  );
};

export default ClientDetailPage;