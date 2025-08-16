import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  Chip,
  Divider,
  Card,
  CardContent,
  Alert,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  Person as PersonIcon,
  Accessibility as AccessibilityIcon,
  Business as BusinessIcon,
  Warning as WarningIcon,
  Edit as EditIcon,
  Phone as PhoneIcon,
  Home as HomeIcon,
} from '@mui/icons-material';
import { Client } from '@/types/client';
import { HANDBOOK_TYPES } from '@/utils/constants';
import { formatDate, isExpiryNear, calculateAge } from '@/utils/helpers';

interface ClientDetailProps {
  client: Client;
  onEdit?: () => void;
}

const ClientDetail: React.FC<ClientDetailProps> = ({ client, onEdit }) => {
  const handbookExpiry = new Date(client.disabilityInfo.handbookExpiry);
  const supportLevelExpiry = new Date(client.disabilityInfo.supportLevelExpiry);
  const handbookNearExpiry = isExpiryNear(handbookExpiry);
  const supportLevelNearExpiry = isExpiryNear(supportLevelExpiry);
  const age = calculateAge(new Date(client.personalInfo.birthDate));

  const InfoCard: React.FC<{
    title: string;
    icon: React.ReactNode;
    children: React.ReactNode;
    alert?: boolean;
  }> = ({ title, icon, children, alert = false }) => (
    <Card sx={{ height: '100%', ...(alert && { border: '1px solid', borderColor: 'warning.main' }) }}>
      <CardContent>
        <Box display="flex" alignItems="center" mb={2}>
          {icon}
          <Typography variant="h6" ml={1}>
            {title}
          </Typography>
          {alert && (
            <Tooltip title="期限切れ間近">
              <WarningIcon color="warning" sx={{ ml: 'auto' }} />
            </Tooltip>
          )}
        </Box>
        {children}
      </CardContent>
    </Card>
  );

  const InfoRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
    <Box display="flex" justifyContent="space-between" alignItems="center" py={0.5}>
      <Typography variant="body2" color="text.secondary">
        {label}:
      </Typography>
      <Typography variant="body2" fontWeight="medium">
        {value}
      </Typography>
    </Box>
  );

  return (
    <Box>
      {/* ヘッダー */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Typography variant="h4" component="h1">
            {client.personalInfo.lastName} {client.personalInfo.firstName}
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {client.personalInfo.lastNameKana} {client.personalInfo.firstNameKana}
          </Typography>
        </Box>
        {onEdit && (
          <IconButton onClick={onEdit} size="large" color="primary">
            <EditIcon />
          </IconButton>
        )}
      </Box>

      {/* アラート */}
      {(handbookNearExpiry || supportLevelNearExpiry) && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          <Typography variant="body2">
            {handbookNearExpiry && supportLevelNearExpiry
              ? '手帳と支援区分の有効期限が近づいています。更新手続きを確認してください。'
              : handbookNearExpiry
              ? '手帳の有効期限が近づいています。更新手続きを確認してください。'
              : '支援区分の有効期限が近づいています。更新手続きを確認してください。'}
          </Typography>
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* 基本情報 */}
        <Grid item xs={12} md={4}>
          <InfoCard
            title="基本情報"
            icon={<PersonIcon color="primary" />}
          >
            <Box>
              <InfoRow label="生年月日" value={formatDate(new Date(client.personalInfo.birthDate))} />
              <InfoRow label="年齢" value={`${age}歳`} />
              <InfoRow label="性別" value={
                client.personalInfo.gender === 'male' ? '男性' :
                client.personalInfo.gender === 'female' ? '女性' : 'その他'
              } />
              {client.personalInfo.phoneNumber && (
                <InfoRow 
                  label="電話番号" 
                  value={
                    <Box display="flex" alignItems="center" gap={0.5}>
                      <PhoneIcon fontSize="small" />
                      {client.personalInfo.phoneNumber}
                    </Box>
                  } 
                />
              )}
            </Box>
            
            <Divider sx={{ my: 2 }} />
            
            <Box>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                <HomeIcon fontSize="small" sx={{ mr: 0.5, verticalAlign: 'middle' }} />
                住所
              </Typography>
              <Typography variant="body2">
                〒{client.personalInfo.address.postalCode}
              </Typography>
              <Typography variant="body2">
                {client.personalInfo.address.prefecture}
                {client.personalInfo.address.city}
                {client.personalInfo.address.ward}
              </Typography>
              <Typography variant="body2">
                {client.personalInfo.address.streetAddress}
                {client.personalInfo.address.building && ` ${client.personalInfo.address.building}`}
              </Typography>
            </Box>

            {client.personalInfo.emergencyContact && (
              <>
                <Divider sx={{ my: 2 }} />
                <Box>
                  <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                    緊急連絡先
                  </Typography>
                  <InfoRow label="氏名" value={client.personalInfo.emergencyContact.name} />
                  <InfoRow label="続柄" value={client.personalInfo.emergencyContact.relationship} />
                  <InfoRow label="電話番号" value={client.personalInfo.emergencyContact.phoneNumber} />
                </Box>
              </>
            )}
          </InfoCard>
        </Grid>

        {/* 障害情報 */}
        <Grid item xs={12} md={4}>
          <InfoCard
            title="障害情報"
            icon={<AccessibilityIcon color="secondary" />}
            alert={handbookNearExpiry || supportLevelNearExpiry}
          >
            <Box>
              <InfoRow 
                label="手帳種別" 
                value={
                  <Chip 
                    label={HANDBOOK_TYPES[client.disabilityInfo.handbookType]}
                    size="small"
                    color="primary"
                    variant="outlined"
                  />
                } 
              />
              <InfoRow label="等級" value={client.disabilityInfo.handbookGrade} />
              <InfoRow 
                label="手帳有効期限" 
                value={
                  <Box display="flex" alignItems="center" gap={1}>
                    {formatDate(handbookExpiry)}
                    {handbookNearExpiry && <WarningIcon color="warning" fontSize="small" />}
                  </Box>
                } 
              />
            </Box>
            
            <Divider sx={{ my: 2 }} />
            
            <Box>
              <InfoRow 
                label="支援区分" 
                value={
                  <Chip 
                    label={`区分${client.disabilityInfo.supportLevel}`}
                    size="small"
                    color="secondary"
                    variant="outlined"
                  />
                } 
              />
              <InfoRow 
                label="支援区分有効期限" 
                value={
                  <Box display="flex" alignItems="center" gap={1}>
                    {formatDate(supportLevelExpiry)}
                    {supportLevelNearExpiry && <WarningIcon color="warning" fontSize="small" />}
                  </Box>
                } 
              />
              <InfoRow label="交付機関" value={client.disabilityInfo.issuingAuthority} />
            </Box>
          </InfoCard>
        </Grid>

        {/* 行政情報 */}
        <Grid item xs={12} md={4}>
          <InfoCard
            title="行政情報"
            icon={<BusinessIcon color="info" />}
          >
            <Box>
              <InfoRow label="担当区" value={
                <Chip 
                  label={client.administrativeInfo.assignedWard}
                  size="small"
                  variant="outlined"
                />
              } />
              <InfoRow label="担当ケースワーカー" value={client.administrativeInfo.caseworker} />
              <InfoRow label="連絡先" value={client.administrativeInfo.caseworkerContact} />
            </Box>
            
            <Divider sx={{ my: 2 }} />
            
            <Box>
              <InfoRow 
                label="前回アセスメント" 
                value={formatDate(new Date(client.administrativeInfo.lastAssessment))} 
              />
              <InfoRow 
                label="次回アセスメント予定" 
                value={formatDate(new Date(client.administrativeInfo.nextAssessment))} 
              />
            </Box>
          </InfoCard>
        </Grid>
      </Grid>

      {/* システム情報 */}
      <Paper sx={{ p: 2, mt: 3 }}>
        <Typography variant="subtitle2" color="text.secondary" gutterBottom>
          システム情報
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={6}>
            <InfoRow label="登録日時" value={formatDate(new Date(client.createdAt))} />
          </Grid>
          <Grid item xs={6}>
            <InfoRow label="最終更新" value={formatDate(new Date(client.updatedAt))} />
          </Grid>
        </Grid>
      </Paper>
    </Box>
  );
};

export default ClientDetail;