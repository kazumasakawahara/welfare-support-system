import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  Box,
  Grid,
  Paper,
  Button,
  Alert,
  CircularProgress,
  Breadcrumbs,
  Link,
} from '@mui/material';
import {
  Home as HomeIcon,
  Dashboard as DashboardIcon,
  Refresh as RefreshIcon,
  Assessment as ReportIcon,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import dashboardService from '@/services/dashboardService';
import { 
  MetricCard, 
  AlertList, 
  ChartCard, 
  RecentActivity 
} from '@/components/Dashboard';
import { getErrorMessage } from '@/utils/helpers';

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [refreshKey, setRefreshKey] = useState(0);

  // ダッシュボード統計データ取得
  const {
    data: dashboardStats,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['dashboardStats', refreshKey],
    queryFn: () => dashboardService.getDashboardStats(),
    staleTime: 5 * 60 * 1000, // 5分間キャッシュ
  });

  // メトリクスカード取得
  const { data: metricCards = [] } = useQuery({
    queryKey: ['metricCards', refreshKey],
    queryFn: () => dashboardService.getMetricCards(),
    staleTime: 5 * 60 * 1000,
  });

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
    refetch();
  };

  const handleViewClient = (clientId: string) => {
    navigate(`/clients/${clientId}`);
  };

  if (isLoading) {
    return (
      <Container maxWidth="xl">
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="xl">
        <Box py={4}>
          <Alert severity="error">
            ダッシュボードデータの取得に失敗しました: {getErrorMessage(error)}
          </Alert>
        </Box>
      </Container>
    );
  }

  if (!dashboardStats) {
    return (
      <Container maxWidth="xl">
        <Box py={4}>
          <Alert severity="info">
            ダッシュボードデータがありません
          </Alert>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="xl">
      <Box py={4}>
        {/* パンくずリスト */}
        <Breadcrumbs sx={{ mb: 3 }}>
          <Typography
            color="text.primary"
            sx={{ display: 'flex', alignItems: 'center' }}
          >
            <HomeIcon sx={{ mr: 0.5 }} fontSize="inherit" />
            ダッシュボード
          </Typography>
        </Breadcrumbs>

        {/* ページヘッダー */}
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={4}>
          <Box>
            <Typography variant="h4" component="h1" gutterBottom>
              ダッシュボード
            </Typography>
            <Typography variant="body1" color="text.secondary">
              北九州市障害者支援システムの概要と重要指標
            </Typography>
          </Box>
          <Box display="flex" gap={1}>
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
              startIcon={<ReportIcon />}
              onClick={() => navigate('/reports')}
            >
              レポート
            </Button>
          </Box>
        </Box>

        {/* メトリクスカード */}
        <Grid container spacing={3} mb={4}>
          {metricCards.map((metric, index) => (
            <Grid item xs={12} sm={6} md={4} lg={2} key={index}>
              <MetricCard metric={metric} />
            </Grid>
          ))}
        </Grid>

        {/* メインコンテンツ */}
        <Grid container spacing={3}>
          {/* 左側のコンテンツ */}
          <Grid item xs={12} lg={8}>
            {/* チャート */}
            <Grid container spacing={3} mb={3}>
              <Grid item xs={12} md={6}>
                <ChartCard
                  title="区別対象者数"
                  subtitle="北九州市各区の対象者分布"
                  data={{
                    labels: dashboardStats.clients.clientsByWard.map(item => item.ward),
                    datasets: [{
                      label: '対象者数',
                      data: dashboardStats.clients.clientsByWard.map(item => item.count),
                    }]
                  }}
                  type="pie"
                  height={250}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <ChartCard
                  title="手帳種別分布"
                  subtitle="障害者手帳の種別別分布"
                  data={{
                    labels: dashboardStats.clients.clientsByHandbookType.map(item => item.type),
                    datasets: [{
                      label: '人数',
                      data: dashboardStats.clients.clientsByHandbookType.map(item => item.count),
                    }]
                  }}
                  type="pie"
                  height={250}
                />
              </Grid>
            </Grid>

            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <ChartCard
                  title="月別記録数推移"
                  subtitle="過去6ヶ月の記録作成数"
                  data={{
                    labels: dashboardStats.records.recordsByMonth.map(item => {
                      const date = new Date(item.month);
                      return `${date.getMonth() + 1}月`;
                    }),
                    datasets: [{
                      label: '記録数',
                      data: dashboardStats.records.recordsByMonth.map(item => item.count),
                    }]
                  }}
                  type="line"
                  height={250}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <ChartCard
                  title="記録分類別件数"
                  subtitle="記録の分類別分布"
                  data={{
                    labels: dashboardStats.records.recordsByCategory.map(item => item.category),
                    datasets: [{
                      label: '件数',
                      data: dashboardStats.records.recordsByCategory.map(item => item.count),
                    }]
                  }}
                  type="doughnut"
                  height={250}
                />
              </Grid>
            </Grid>
          </Grid>

          {/* 右側のコンテンツ */}
          <Grid item xs={12} lg={4}>
            <Grid container spacing={3}>
              {/* アラート */}
              <Grid item xs={12}>
                <AlertList
                  alerts={dashboardStats.alerts.expiryAlerts}
                  onViewClient={handleViewClient}
                  maxItems={5}
                />
              </Grid>

              {/* 最近のアクティビティ */}
              <Grid item xs={12}>
                <RecentActivity
                  activities={dashboardStats.activities.recentActivities}
                  maxItems={8}
                />
              </Grid>
            </Grid>
          </Grid>
        </Grid>

        {/* 追加統計情報 */}
        <Grid container spacing={3} mt={2}>
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                よく使用されるタグ
              </Typography>
              <Box display="flex" flexWrap="wrap" gap={1}>
                {dashboardStats.records.topTags.map((tag, index) => (
                  <Box key={index} display="flex" alignItems="center" gap={1} mb={1}>
                    <Typography variant="body2" fontWeight="medium">
                      {tag.tag}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      ({tag.count}件)
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Paper>
          </Grid>

          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                支援者活動状況
              </Typography>
              <Box>
                {dashboardStats.activities.supporterActivities.slice(0, 5).map((supporter, index) => (
                  <Box key={index} display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                    <Typography variant="body2">
                      {supporter.supporterName}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {supporter.recordCount}件
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
};

export default DashboardPage;