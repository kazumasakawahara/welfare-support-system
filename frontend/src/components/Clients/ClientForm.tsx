import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Divider,
  Alert,
  FormHelperText,
  Card,
  CardContent,
  CardHeader,
  IconButton,
  Collapse,
} from '@mui/material';
import {
  Save as SaveIcon,
  Cancel as CancelIcon,
  Person as PersonIcon,
  Accessibility as AccessibilityIcon,
  Business as BusinessIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { Client, CreateClientRequest, UpdateClientRequest } from '@/types/client';
import { KITAKYUSHU_WARDS, HANDBOOK_TYPES, SUPPORT_LEVELS } from '@/utils/constants';

interface ClientFormProps {
  client?: Client; // 編集時に渡される
  onSubmit: (data: CreateClientRequest | UpdateClientRequest) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
  error?: string | null;
}

interface FormData {
  // 基本情報
  firstName: string;
  lastName: string;
  firstNameKana: string;
  lastNameKana: string;
  birthDate: Date | null;
  gender: 'male' | 'female' | 'other' | '';
  phoneNumber: string;
  
  // 住所情報
  postalCode: string;
  ward: string;
  streetAddress: string;
  building: string;
  
  // 緊急連絡先
  emergencyContactName: string;
  emergencyContactRelationship: string;
  emergencyContactPhone: string;
  
  // 障害情報
  handbookType: 'intellectual' | 'mental' | 'physical' | '';
  handbookGrade: string;
  handbookExpiry: Date | null;
  supportLevel: 1 | 2 | 3 | 4 | 5 | 6 | '';
  supportLevelExpiry: Date | null;
  issuingAuthority: string;
  
  // 行政情報
  assignedWard: string;
  caseworker: string;
  caseworkerContact: string;
}

interface FormErrors {
  [key: string]: string;
}

const ClientForm: React.FC<ClientFormProps> = ({
  client,
  onSubmit,
  onCancel,
  loading = false,
  error = null,
}) => {
  const isEdit = !!client;
  
  // フォームの展開状態
  const [expandedSections, setExpandedSections] = useState({
    personal: true,
    disability: true,
    administrative: false,
  });

  // フォームデータの初期化
  const initializeFormData = (): FormData => {
    if (client) {
      return {
        firstName: client.personalInfo.firstName,
        lastName: client.personalInfo.lastName,
        firstNameKana: client.personalInfo.firstNameKana,
        lastNameKana: client.personalInfo.lastNameKana,
        birthDate: client.personalInfo.birthDate,
        gender: client.personalInfo.gender,
        phoneNumber: client.personalInfo.phoneNumber || '',
        postalCode: client.personalInfo.address.postalCode,
        ward: client.personalInfo.address.ward,
        streetAddress: client.personalInfo.address.streetAddress,
        building: client.personalInfo.address.building || '',
        emergencyContactName: client.personalInfo.emergencyContact?.name || '',
        emergencyContactRelationship: client.personalInfo.emergencyContact?.relationship || '',
        emergencyContactPhone: client.personalInfo.emergencyContact?.phoneNumber || '',
        handbookType: client.disabilityInfo.handbookType,
        handbookGrade: client.disabilityInfo.handbookGrade,
        handbookExpiry: client.disabilityInfo.handbookExpiry,
        supportLevel: client.disabilityInfo.supportLevel,
        supportLevelExpiry: client.disabilityInfo.supportLevelExpiry,
        issuingAuthority: client.disabilityInfo.issuingAuthority,
        assignedWard: client.administrativeInfo.assignedWard,
        caseworker: client.administrativeInfo.caseworker,
        caseworkerContact: client.administrativeInfo.caseworkerContact,
      };
    }
    
    return {
      firstName: '',
      lastName: '',
      firstNameKana: '',
      lastNameKana: '',
      birthDate: null,
      gender: '',
      phoneNumber: '',
      postalCode: '',
      ward: '',
      streetAddress: '',
      building: '',
      emergencyContactName: '',
      emergencyContactRelationship: '',
      emergencyContactPhone: '',
      handbookType: '',
      handbookGrade: '',
      handbookExpiry: null,
      supportLevel: '',
      supportLevelExpiry: null,
      issuingAuthority: '北九州市',
      assignedWard: '',
      caseworker: '',
      caseworkerContact: '',
    };
  };

  const [formData, setFormData] = useState<FormData>(initializeFormData);
  const [errors, setErrors] = useState<FormErrors>({});

  // クライアントデータが変更された時にフォームを更新
  useEffect(() => {
    setFormData(initializeFormData());
  }, [client]);

  // フォームフィールドの更新
  const handleFieldChange = (field: keyof FormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // エラーをクリア
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // セクションの展開/折りたたみ
  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  // バリデーション
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    // 必須フィールドのチェック
    if (!formData.firstName.trim()) newErrors.firstName = '名前（名）は必須です';
    if (!formData.lastName.trim()) newErrors.lastName = '名前（姓）は必須です';
    if (!formData.firstNameKana.trim()) newErrors.firstNameKana = 'カナ（名）は必須です';
    if (!formData.lastNameKana.trim()) newErrors.lastNameKana = 'カナ（姓）は必須です';
    if (!formData.birthDate) newErrors.birthDate = '生年月日は必須です';
    if (!formData.gender) newErrors.gender = '性別は必須です';
    if (!formData.ward) newErrors.ward = '区は必須です';
    if (!formData.streetAddress.trim()) newErrors.streetAddress = '住所は必須です';
    if (!formData.handbookType) newErrors.handbookType = '手帳種別は必須です';
    if (!formData.handbookGrade.trim()) newErrors.handbookGrade = '手帳等級は必須です';
    if (!formData.handbookExpiry) newErrors.handbookExpiry = '手帳有効期限は必須です';
    if (!formData.supportLevel) newErrors.supportLevel = '支援区分は必須です';
    if (!formData.supportLevelExpiry) newErrors.supportLevelExpiry = '支援区分有効期限は必須です';

    // カナの形式チェック（簡易）
    const kanaRegex = /^[ァ-ヶー\s]*$/;
    if (formData.firstNameKana && !kanaRegex.test(formData.firstNameKana)) {
      newErrors.firstNameKana = 'カタカナで入力してください';
    }
    if (formData.lastNameKana && !kanaRegex.test(formData.lastNameKana)) {
      newErrors.lastNameKana = 'カタカナで入力してください';
    }

    // 電話番号の形式チェック（簡易）
    const phoneRegex = /^[\d-]*$/;
    if (formData.phoneNumber && !phoneRegex.test(formData.phoneNumber)) {
      newErrors.phoneNumber = '電話番号の形式が正しくありません';
    }
    if (formData.emergencyContactPhone && !phoneRegex.test(formData.emergencyContactPhone)) {
      newErrors.emergencyContactPhone = '電話番号の形式が正しくありません';
    }
    if (formData.caseworkerContact && !phoneRegex.test(formData.caseworkerContact)) {
      newErrors.caseworkerContact = '電話番号の形式が正しくありません';
    }

    // 郵便番号の形式チェック（簡易）
    const postalCodeRegex = /^\d{3}-?\d{4}$/;
    if (formData.postalCode && !postalCodeRegex.test(formData.postalCode)) {
      newErrors.postalCode = '郵便番号の形式が正しくありません（例：123-4567）';
    }

    // 日付の妥当性チェック
    if (formData.birthDate && formData.birthDate > new Date()) {
      newErrors.birthDate = '生年月日は現在より前の日付を入力してください';
    }
    if (formData.handbookExpiry && formData.handbookExpiry < new Date()) {
      newErrors.handbookExpiry = '手帳有効期限は現在より後の日付を入力してください';
    }
    if (formData.supportLevelExpiry && formData.supportLevelExpiry < new Date()) {
      newErrors.supportLevelExpiry = '支援区分有効期限は現在より後の日付を入力してください';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // 日付を文字列に変換（input[type="date"]用）
  const formatDateForInput = (date: Date | null): string => {
    if (!date) return '';
    return format(date, 'yyyy-MM-dd');
  };

  // 文字列から日付に変換
  const parseDateFromInput = (dateString: string): Date | null => {
    if (!dateString) return null;
    return new Date(dateString);
  };

  // フォーム送信
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    try {
      const submitData: CreateClientRequest | UpdateClientRequest = {
        personalInfo: {
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          firstNameKana: formData.firstNameKana.trim(),
          lastNameKana: formData.lastNameKana.trim(),
          birthDate: formData.birthDate!,
          gender: formData.gender as 'male' | 'female' | 'other',
          address: {
            postalCode: formData.postalCode.trim(),
            prefecture: '福岡県',
            city: '北九州市',
            ward: formData.ward,
            streetAddress: formData.streetAddress.trim(),
            building: formData.building.trim() || undefined,
          },
          phoneNumber: formData.phoneNumber.trim() || undefined,
          emergencyContact: formData.emergencyContactName.trim() ? {
            name: formData.emergencyContactName.trim(),
            relationship: formData.emergencyContactRelationship.trim(),
            phoneNumber: formData.emergencyContactPhone.trim(),
          } : undefined,
        },
        disabilityInfo: {
          handbookType: formData.handbookType as 'intellectual' | 'mental' | 'physical',
          handbookGrade: formData.handbookGrade.trim(),
          handbookExpiry: formData.handbookExpiry!,
          supportLevel: formData.supportLevel as 1 | 2 | 3 | 4 | 5 | 6,
          supportLevelExpiry: formData.supportLevelExpiry!,
          issuingAuthority: formData.issuingAuthority.trim(),
        },
        administrativeInfo: {
          assignedWard: formData.assignedWard || formData.ward,
          caseworker: formData.caseworker.trim() || '担当者未設定',
          caseworkerContact: formData.caseworkerContact.trim() || '093-000-0000',
          lastAssessment: new Date(),
          nextAssessment: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1年後
        },
      };

      await onSubmit(submitData);
    } catch (error) {
      console.error('Form submission error:', error);
    }
  };

  return (
    <Box component="form" onSubmit={handleSubmit}>
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        {/* 基本情報セクション */}
        <Card sx={{ mb: 3 }}>
          <CardHeader
            avatar={<PersonIcon color="primary" />}
            title="基本情報"
            action={
              <IconButton onClick={() => toggleSection('personal')}>
                {expandedSections.personal ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              </IconButton>
            }
          />
          <Collapse in={expandedSections.personal}>
            <CardContent>
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="姓"
                    value={formData.lastName}
                    onChange={(e) => handleFieldChange('lastName', e.target.value)}
                    error={!!errors.lastName}
                    helperText={errors.lastName}
                    required
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="名"
                    value={formData.firstName}
                    onChange={(e) => handleFieldChange('firstName', e.target.value)}
                    error={!!errors.firstName}
                    helperText={errors.firstName}
                    required
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="姓（カナ）"
                    value={formData.lastNameKana}
                    onChange={(e) => handleFieldChange('lastNameKana', e.target.value)}
                    error={!!errors.lastNameKana}
                    helperText={errors.lastNameKana}
                    placeholder="タナカ"
                    required
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="名（カナ）"
                    value={formData.firstNameKana}
                    onChange={(e) => handleFieldChange('firstNameKana', e.target.value)}
                    error={!!errors.firstNameKana}
                    helperText={errors.firstNameKana}
                    placeholder="タロウ"
                    required
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="生年月日"
                    type="date"
                    value={formatDateForInput(formData.birthDate)}
                    onChange={(e) => handleFieldChange('birthDate', parseDateFromInput(e.target.value))}
                    error={!!errors.birthDate}
                    helperText={errors.birthDate}
                    required
                    InputLabelProps={{
                      shrink: true,
                    }}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth required error={!!errors.gender}>
                    <InputLabel>性別</InputLabel>
                    <Select
                      value={formData.gender}
                      onChange={(e) => handleFieldChange('gender', e.target.value)}
                      label="性別"
                    >
                      <MenuItem value="male">男性</MenuItem>
                      <MenuItem value="female">女性</MenuItem>
                      <MenuItem value="other">その他</MenuItem>
                    </Select>
                    {errors.gender && <FormHelperText>{errors.gender}</FormHelperText>}
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="電話番号"
                    value={formData.phoneNumber}
                    onChange={(e) => handleFieldChange('phoneNumber', e.target.value)}
                    error={!!errors.phoneNumber}
                    helperText={errors.phoneNumber}
                    placeholder="093-123-4567"
                  />
                </Grid>
              </Grid>

              <Divider sx={{ my: 3 }} />
              <Typography variant="h6" gutterBottom>住所</Typography>
              
              <Grid container spacing={3}>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="郵便番号"
                    value={formData.postalCode}
                    onChange={(e) => handleFieldChange('postalCode', e.target.value)}
                    error={!!errors.postalCode}
                    helperText={errors.postalCode}
                    placeholder="123-4567"
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <FormControl fullWidth required error={!!errors.ward}>
                    <InputLabel>区</InputLabel>
                    <Select
                      value={formData.ward}
                      onChange={(e) => handleFieldChange('ward', e.target.value)}
                      label="区"
                    >
                      {KITAKYUSHU_WARDS.map((ward) => (
                        <MenuItem key={ward} value={ward}>
                          {ward}
                        </MenuItem>
                      ))}
                    </Select>
                    {errors.ward && <FormHelperText>{errors.ward}</FormHelperText>}
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={8}>
                  <TextField
                    fullWidth
                    label="住所"
                    value={formData.streetAddress}
                    onChange={(e) => handleFieldChange('streetAddress', e.target.value)}
                    error={!!errors.streetAddress}
                    helperText={errors.streetAddress}
                    placeholder="室町1-1-1"
                    required
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="建物名・部屋番号"
                    value={formData.building}
                    onChange={(e) => handleFieldChange('building', e.target.value)}
                    placeholder="○○マンション 101号"
                  />
                </Grid>
              </Grid>

              <Divider sx={{ my: 3 }} />
              <Typography variant="h6" gutterBottom>緊急連絡先</Typography>
              
              <Grid container spacing={3}>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="氏名"
                    value={formData.emergencyContactName}
                    onChange={(e) => handleFieldChange('emergencyContactName', e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="続柄"
                    value={formData.emergencyContactRelationship}
                    onChange={(e) => handleFieldChange('emergencyContactRelationship', e.target.value)}
                    placeholder="配偶者、父、母など"
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="電話番号"
                    value={formData.emergencyContactPhone}
                    onChange={(e) => handleFieldChange('emergencyContactPhone', e.target.value)}
                    error={!!errors.emergencyContactPhone}
                    helperText={errors.emergencyContactPhone}
                    placeholder="093-123-4567"
                  />
                </Grid>
              </Grid>
            </CardContent>
          </Collapse>
        </Card>

        {/* 障害情報セクション */}
        <Card sx={{ mb: 3 }}>
          <CardHeader
            avatar={<AccessibilityIcon color="secondary" />}
            title="障害情報"
            action={
              <IconButton onClick={() => toggleSection('disability')}>
                {expandedSections.disability ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              </IconButton>
            }
          />
          <Collapse in={expandedSections.disability}>
            <CardContent>
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth required error={!!errors.handbookType}>
                    <InputLabel>手帳種別</InputLabel>
                    <Select
                      value={formData.handbookType}
                      onChange={(e) => handleFieldChange('handbookType', e.target.value)}
                      label="手帳種別"
                    >
                      {Object.entries(HANDBOOK_TYPES).map(([key, label]) => (
                        <MenuItem key={key} value={key}>
                          {label}
                        </MenuItem>
                      ))}
                    </Select>
                    {errors.handbookType && <FormHelperText>{errors.handbookType}</FormHelperText>}
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="手帳等級"
                    value={formData.handbookGrade}
                    onChange={(e) => handleFieldChange('handbookGrade', e.target.value)}
                    error={!!errors.handbookGrade}
                    helperText={errors.handbookGrade}
                    placeholder="A、1級、2級など"
                    required
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="手帳有効期限"
                    type="date"
                    value={formatDateForInput(formData.handbookExpiry)}
                    onChange={(e) => handleFieldChange('handbookExpiry', parseDateFromInput(e.target.value))}
                    error={!!errors.handbookExpiry}
                    helperText={errors.handbookExpiry}
                    required
                    InputLabelProps={{
                      shrink: true,
                    }}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth required error={!!errors.supportLevel}>
                    <InputLabel>支援区分</InputLabel>
                    <Select
                      value={formData.supportLevel}
                      onChange={(e) => handleFieldChange('supportLevel', e.target.value)}
                      label="支援区分"
                    >
                      {SUPPORT_LEVELS.map((level) => (
                        <MenuItem key={level} value={level}>
                          区分{level}
                        </MenuItem>
                      ))}
                    </Select>
                    {errors.supportLevel && <FormHelperText>{errors.supportLevel}</FormHelperText>}
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="支援区分有効期限"
                    type="date"
                    value={formatDateForInput(formData.supportLevelExpiry)}
                    onChange={(e) => handleFieldChange('supportLevelExpiry', parseDateFromInput(e.target.value))}
                    error={!!errors.supportLevelExpiry}
                    helperText={errors.supportLevelExpiry}
                    required
                    InputLabelProps={{
                      shrink: true,
                    }}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="交付機関"
                    value={formData.issuingAuthority}
                    onChange={(e) => handleFieldChange('issuingAuthority', e.target.value)}
                    placeholder="北九州市"
                  />
                </Grid>
              </Grid>
            </CardContent>
          </Collapse>
        </Card>

        {/* 行政情報セクション */}
        <Card sx={{ mb: 3 }}>
          <CardHeader
            avatar={<BusinessIcon color="info" />}
            title="行政情報"
            action={
              <IconButton onClick={() => toggleSection('administrative')}>
                {expandedSections.administrative ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              </IconButton>
            }
          />
          <Collapse in={expandedSections.administrative}>
            <CardContent>
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>担当区</InputLabel>
                    <Select
                      value={formData.assignedWard}
                      onChange={(e) => handleFieldChange('assignedWard', e.target.value)}
                      label="担当区"
                    >
                      {KITAKYUSHU_WARDS.map((ward) => (
                        <MenuItem key={ward} value={ward}>
                          {ward}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="担当ケースワーカー"
                    value={formData.caseworker}
                    onChange={(e) => handleFieldChange('caseworker', e.target.value)}
                    placeholder="田中 太郎"
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="ケースワーカー連絡先"
                    value={formData.caseworkerContact}
                    onChange={(e) => handleFieldChange('caseworkerContact', e.target.value)}
                    error={!!errors.caseworkerContact}
                    helperText={errors.caseworkerContact}
                    placeholder="093-582-2222"
                  />
                </Grid>
              </Grid>
            </CardContent>
          </Collapse>
        </Card>

        {/* アクションボタン */}
        <Box display="flex" justifyContent="flex-end" gap={2} mt={4}>
          <Button
            variant="outlined"
            onClick={onCancel}
            disabled={loading}
            startIcon={<CancelIcon />}
          >
            キャンセル
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={loading}
            startIcon={<SaveIcon />}
          >
            {loading ? '保存中...' : isEdit ? '更新' : '登録'}
          </Button>
        </Box>
      </Box>
    );
  };

export default ClientForm;