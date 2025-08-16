import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Divider,
  Card,
  CardContent,
  CardHeader,
} from '@mui/material';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale/ja';
import { ReportData } from '@/types/report';
import AdvancedReportChart from './AdvancedReportChart';

interface ReportPreviewProps {
  reportData: ReportData;
  showCharts?: boolean;
}

const ReportPreview: React.FC<ReportPreviewProps> = ({ 
  reportData, 
  showCharts = true 
}) => {
  const renderSection = (section: any) => {
    switch (section.type) {
      case 'summary':
        return (
          <Card sx={{ mb: 3 }}>
            <CardHeader title={section.title} />
            <CardContent>
              <Grid container spacing={2}>
                {Object.entries(section.data).map(([key, value]) => (
                  <Grid item xs={6} md={3} key={key}>
                    <Box textAlign="center">
                      <Typography variant="h5" color="primary" fontWeight="bold">
                        {typeof value === 'number' ? value.toLocaleString() : value}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {key}
                      </Typography>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        );

      case 'chart':
        if (!showCharts) return null;
        return (
          <Box mb={3}>
            <AdvancedReportChart
              title={section.title}
              data={section.chartConfig.data}
              type={section.chartConfig.type}
              height={300}
              customizable={false}
              exportable={false}
            />
          </Box>
        );

      case 'table':
        return (
          <Card sx={{ mb: 3 }}>
            <CardHeader title={section.title} />
            <CardContent>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      {section.data.headers?.map((header: string, index: number) => (
                        <TableCell key={index} sx={{ fontWeight: 'bold' }}>
                          {header}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {section.data.rows?.map((row: any[], rowIndex: number) => (
                      <TableRow key={rowIndex}>
                        {row.map((cell, cellIndex) => (
                          <TableCell key={cellIndex}>
                            {typeof cell === 'number' ? cell.toLocaleString() : cell}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        );

      case 'text':
        return (
          <Card sx={{ mb: 3 }}>
            <CardHeader title={section.title} />
            <CardContent>
              <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                {section.data.content}
              </Typography>
            </CardContent>
          </Card>
        );

      default:
        return null;
    }
  };

  return (
    <Box sx={{ maxWidth: '210mm', mx: 'auto', bgcolor: 'white', minHeight: '297mm' }}>
      {/* レポートヘッダー */}
      <Paper sx={{ p: 4, mb: 3, bgcolor: '#f5f5f5' }}>
        <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
          <Box>
            <Typography variant="h4" component="h1" gutterBottom>
              {reportData.title}
            </Typography>
            <Typography variant="body1" color="text.secondary">
              北九州市障害者支援システム
            </Typography>
          </Box>
          <Box textAlign="right">
            <Typography variant="body2" color="text.secondary">
              生成日時: {format(new Date(reportData.generatedAt), 'yyyy年MM月dd日 HH:mm', { locale: ja })}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              生成者: {reportData.metadata.generatedBy}
            </Typography>
            {reportData.metadata.period && (
              <Typography variant="body2" color="text.secondary">
                対象期間: {format(new Date(reportData.metadata.period.startDate), 'yyyy/MM/dd')} - {format(new Date(reportData.metadata.period.endDate), 'yyyy/MM/dd')}
              </Typography>
            )}
          </Box>
        </Box>

        <Divider sx={{ my: 2 }} />

        <Grid container spacing={2}>
          <Grid item xs={6}>
            <Typography variant="body2" color="text.secondary">
              レポートID: {reportData.id}
            </Typography>
          </Grid>
          <Grid item xs={6}>
            <Typography variant="body2" color="text.secondary">
              総レコード数: {reportData.metadata.recordCount.toLocaleString()}件
            </Typography>
          </Grid>
        </Grid>
      </Paper>

      {/* レポートセクション */}
      <Box sx={{ p: 2 }}>
        {reportData.sections.map((section) => (
          <Box key={section.id}>
            {renderSection(section)}
          </Box>
        ))}
      </Box>

      {/* フッター */}
      <Box sx={{ p: 2, mt: 4, borderTop: 1, borderColor: 'divider' }}>
        <Typography variant="caption" color="text.secondary" textAlign="center" display="block">
          このレポートは北九州市障害者支援システムにより自動生成されました
        </Typography>
        <Typography variant="caption" color="text.secondary" textAlign="center" display="block">
          生成日時: {format(new Date(reportData.generatedAt), 'yyyy年MM月dd日 HH:mm:ss', { locale: ja })}
        </Typography>
      </Box>
    </Box>
  );
};

export default ReportPreview;