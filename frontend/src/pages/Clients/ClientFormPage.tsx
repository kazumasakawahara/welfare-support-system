import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  Box,
  Paper,
  Breadcrumbs,
  Link,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Home as HomeIcon,
  People as PeopleIcon,
  PersonAdd as PersonAddIcon,
  Edit as EditIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ClientForm } from '@/components/Clients';
import { useClients } from '@/hooks/useClients';
import clientService from '@/services/clientService';
import { CreateClientRequest, UpdateClientRequest } from '@/types/client';
import { getErrorMessage } from '@/utils/helpers';

const ClientFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isEdit = !!id;

  const [submitError, setSubmitError] = useState<string | null>(null);

  // 編集時のクライアントデータ取得
  const {
    data: client,
    isLoading: clientLoading,
    error: clientError,
  } = useQuery({
    queryKey: ['client', id],
    queryFn: () => clientService.getClient(id!),
    enabled: isEdit,
    retry: 1,
  });

  // 作成・更新のミューテーション
  const createMutation = useMutation({
    mutationFn: (data: CreateClientRequest) => clientService.createClient(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      navigate('/clients', {
        state: { message: '対象者を登録しました', severity: 'success' }
      });
    },
    onError: (error) => {
      setSubmitError(getErrorMessage(error));
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: UpdateClientRequest) => clientService.updateClient(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      queryClient.invalidateQueries({ queryKey: ['client', id] });
      navigate('/clients', {
        state: { message: '対象者情報を更新しました', severity: 'success' }
      });
    },
    onError: (error) => {
      setSubmitError(getErrorMessage(error));
    },
  });

  const handleSubmit = async (data: CreateClientRequest | UpdateClientRequest) => {
    setSubmitError(null);
    
    if (isEdit) {
      updateMutation.mutate(data as UpdateClientRequest);
    } else {
      createMutation.mutate(data as CreateClientRequest);
    }
  };

  const handleCancel = () => {
    navigate('/clients');
  };

  // ローディング状態
  if (isEdit && clientLoading) {
    return (
      <Container maxWidth="lg">
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  // エラー状態
  if (isEdit && clientError) {
    return (
      <Container maxWidth="lg">
        <Box py={4}>
          <Alert severity="error">
            対象者情報の取得に失敗しました: {getErrorMessage(clientError)}
          </Alert>
        </Box>
      </Container>
    );
  }

  const pageTitle = isEdit ? '対象者編集' : '対象者新規登録';
  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <Container maxWidth="lg">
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
          <Link
            color="inherit"
            href="/clients"
            sx={{ display: 'flex', alignItems: 'center' }}
          >
            <PeopleIcon sx={{ mr: 0.5 }} fontSize="inherit" />
            対象者管理
          </Link>
          <Typography
            color="text.primary"
            sx={{ display: 'flex', alignItems: 'center' }}
          >
            {isEdit ? (
              <EditIcon sx={{ mr: 0.5 }} fontSize="inherit" />
            ) : (
              <PersonAddIcon sx={{ mr: 0.5 }} fontSize="inherit" />
            )}
            {pageTitle}
          </Typography>
        </Breadcrumbs>

        {/* ページヘッダー */}
        <Box mb={4}>
          <Typography variant="h4" component="h1" gutterBottom>
            {pageTitle}
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {isEdit 
              ? '対象者の基本情報、障害情報、行政情報を編集します'
              : '新しい対象者の基本情報、障害情報、行政情報を登録します'
            }
          </Typography>
        </Box>

        {/* フォーム */}
        <Paper sx={{ p: 4 }}>
          <ClientForm
            client={client}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            loading={isLoading}
            error={submitError}
          />
        </Paper>
      </Box>
    </Container>
  );
};

export default ClientFormPage;