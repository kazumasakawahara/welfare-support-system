import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Chip,
  Grid,
  Alert,
  Autocomplete,
  Card,
  CardContent,
  CardHeader,
  Divider,
} from '@mui/material';
import {
  Save as SaveIcon,
  Cancel as CancelIcon,
  Add as AddIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { SupportRecord, CreateRecordRequest, UpdateRecordRequest, Attachment } from '@/types/record';
import { RECORD_TYPES } from '@/utils/constants';
import FileUpload from './FileUpload';

// シンプルなリッチテキストエディタコンポーネント
interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: boolean;
  helperText?: string;
}

const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder,
  error,
  helperText,
}) => {
  const [isPreview, setIsPreview] = useState(false);

  const handleFormatting = (format: string) => {
    const textarea = document.getElementById('rich-text-editor') as HTMLTextAreaElement;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = value.substring(start, end);

    let formattedText = '';
    switch (format) {
      case 'bold':
        formattedText = `**${selectedText}**`;
        break;
      case 'italic':
        formattedText = `*${selectedText}*`;
        break;
      case 'bullet':
        formattedText = `• ${selectedText}`;
        break;
      default:
        formattedText = selectedText;
    }

    const newValue = value.substring(0, start) + formattedText + value.substring(end);
    onChange(newValue);
  };

  const renderPreview = (text: string) => {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/^• (.+)$/gm, '<li>$1</li>')
      .replace(/\n/g, '<br>');
  };

  return (
    <Box>
      <Box display="flex" gap={1} mb={1}>
        <Button size="small" onClick={() => handleFormatting('bold')}>
          太字
        </Button>
        <Button size="small" onClick={() => handleFormatting('italic')}>
          斜体
        </Button>
        <Button size="small" onClick={() => handleFormatting('bullet')}>
          箇条書き
        </Button>
        <Button size="small" onClick={() => setIsPreview(!isPreview)}>
          {isPreview ? '編集' : 'プレビュー'}
        </Button>
      </Box>
      
      {isPreview ? (
        <Box
          sx={{
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            p: 2,
            minHeight: 200,
            backgroundColor: 'background.paper',
          }}
          dangerouslySetInnerHTML={{ __html: renderPreview(value) }}
        />
      ) : (
        <TextField
          id="rich-text-editor"
          fullWidth
          multiline
          rows={8}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          error={error}
          helperText={helperText}
          variant="outlined"
        />
      )}
    </Box>
  );
};

interface RecordFormProps {
  record?: SupportRecord;
  clientId?: string;
  onSubmit: (data: CreateRecordRequest | UpdateRecordRequest) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
  error?: string | null;
  availableClients?: { id: string; name: string }[];
  commonTags?: string[];
}

interface FormData {
  clientId: string;
  title: string;
  content: string;
  category: 'positive' | 'issue' | 'response' | 'general';
  tags: string[];
  date: string;
  attachments: Attachment[];
}

interface FormErrors {
  [key: string]: string;
}

const RecordForm: React.FC<RecordFormProps> = ({
  record,
  clientId,
  onSubmit,
  onCancel,
  loading = false,
  error = null,
  availableClients = [],
  commonTags = [],
}) => {
  const isEdit = !!record;
  
  const [formData, setFormData] = useState<FormData>({
    clientId: clientId || record?.clientId || '',
    title: record?.title || '',
    content: record?.content || '',
    category: record?.category || 'general',
    tags: record?.tags || [],
    date: record ? format(new Date(record.date), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
    attachments: record?.attachments || [],
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [newTag, setNewTag] = useState('');

  useEffect(() => {
    if (record) {
      setFormData({
        clientId: record.clientId,
        title: record.title,
        content: record.content,
        category: record.category,
        tags: record.tags,
        date: format(new Date(record.date), 'yyyy-MM-dd'),
        attachments: record.attachments || [],
      });
    }
  }, [record]);

  const handleFieldChange = (field: keyof FormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // エラーをクリア
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleAddTag = () => {
    if (newTag.trim() && !formData.tags.includes(newTag.trim())) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, newTag.trim()],
      }));
      setNewTag('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove),
    }));
  };

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.clientId) newErrors.clientId = '対象者を選択してください';
    if (!formData.title.trim()) newErrors.title = 'タイトルは必須です';
    if (!formData.content.trim()) newErrors.content = '内容は必須です';
    if (!formData.date) newErrors.date = '日付は必須です';

    // タイトルの長さチェック
    if (formData.title.length > 100) {
      newErrors.title = 'タイトルは100文字以内で入力してください';
    }

    // 内容の長さチェック
    if (formData.content.length > 5000) {
      newErrors.content = '内容は5000文字以内で入力してください';
    }

    // 日付の妥当性チェック
    const selectedDate = new Date(formData.date);
    const today = new Date();
    if (selectedDate > today) {
      newErrors.date = '未来の日付は選択できません';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleFileUpload = async (files: File[]): Promise<void> => {
    // 実際の実装では、ファイルをサーバーにアップロードしてAttachmentオブジェクトを取得
    const newAttachments: Attachment[] = files.map(file => ({
      id: `temp-${Date.now()}-${Math.random()}`,
      filename: file.name,
      originalName: file.name,
      mimeType: file.type,
      size: file.size,
      url: URL.createObjectURL(file), // 一時的なURL
      uploadedAt: new Date(),
    }));

    setFormData(prev => ({
      ...prev,
      attachments: [...prev.attachments, ...newAttachments],
    }));
  };

  const handleFileDelete = (attachmentId: string) => {
    setFormData(prev => ({
      ...prev,
      attachments: prev.attachments.filter(att => att.id !== attachmentId),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    try {
      const submitData = {
        clientId: formData.clientId,
        title: formData.title.trim(),
        content: formData.content.trim(),
        category: formData.category,
        tags: formData.tags,
        date: new Date(formData.date),
        // 添付ファイルは別途処理（実際の実装では、アップロード済みのファイルIDを送信）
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

      <Card sx={{ mb: 3 }}>
        <CardHeader title="基本情報" />
        <CardContent>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth required error={!!errors.clientId}>
                <InputLabel>対象者</InputLabel>
                <Select
                  value={formData.clientId}
                  onChange={(e) => handleFieldChange('clientId', e.target.value)}
                  label="対象者"
                  disabled={!!clientId || isEdit}
                >
                  {availableClients.map((client) => (
                    <MenuItem key={client.id} value={client.id}>
                      {client.name}
                    </MenuItem>
                  ))}
                </Select>
                {errors.clientId && (
                  <Typography variant="caption" color="error" sx={{ mt: 0.5 }}>
                    {errors.clientId}
                  </Typography>
                )}
              </FormControl>
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="日付"
                type="date"
                value={formData.date}
                onChange={(e) => handleFieldChange('date', e.target.value)}
                error={!!errors.date}
                helperText={errors.date}
                required
                InputLabelProps={{
                  shrink: true,
                }}
              />
            </Grid>

            <Grid item xs={12}>
              <TextField
                fullWidth
                label="タイトル"
                value={formData.title}
                onChange={(e) => handleFieldChange('title', e.target.value)}
                error={!!errors.title}
                helperText={errors.title || `${formData.title.length}/100文字`}
                required
                inputProps={{ maxLength: 100 }}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <FormControl fullWidth required>
                <InputLabel>記録分類</InputLabel>
                <Select
                  value={formData.category}
                  onChange={(e) => handleFieldChange('category', e.target.value)}
                  label="記録分類"
                >
                  {Object.entries(RECORD_TYPES).map(([key, label]) => (
                    <MenuItem key={key} value={key}>
                      {label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Card sx={{ mb: 3 }}>
        <CardHeader title="内容" />
        <CardContent>
          <RichTextEditor
            value={formData.content}
            onChange={(value) => handleFieldChange('content', value)}
            placeholder="記録の詳細内容を入力してください..."
            error={!!errors.content}
            helperText={errors.content || `${formData.content.length}/5000文字`}
          />
        </CardContent>
      </Card>

      <Card sx={{ mb: 3 }}>
        <CardHeader title="タグ" />
        <CardContent>
          <Box mb={2}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={8}>
                <Autocomplete
                  freeSolo
                  options={commonTags}
                  value={newTag}
                  onInputChange={(_, value) => setNewTag(value)}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="タグを追加"
                      placeholder="タグ名を入力"
                      size="small"
                    />
                  )}
                />
              </Grid>
              <Grid item xs={4}>
                <Button
                  variant="outlined"
                  startIcon={<AddIcon />}
                  onClick={handleAddTag}
                  disabled={!newTag.trim()}
                  fullWidth
                >
                  追加
                </Button>
              </Grid>
            </Grid>
          </Box>

          <Box display="flex" flexWrap="wrap" gap={1}>
            {formData.tags.map((tag, index) => (
              <Chip
                key={index}
                label={tag}
                onDelete={() => handleRemoveTag(tag)}
                color="primary"
                variant="outlined"
              />
            ))}
          </Box>

          {formData.tags.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              タグを追加すると記録の検索や分類が便利になります
            </Typography>
          )}
        </CardContent>
      </Card>

      <Card sx={{ mb: 3 }}>
        <CardHeader title="添付ファイル" />
        <CardContent>
          <FileUpload
            attachments={formData.attachments}
            onUpload={handleFileUpload}
            onDelete={handleFileDelete}
            loading={loading}
          />
        </CardContent>
      </Card>

      <Box display="flex" justifyContent="flex-end" gap={2}>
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
          {loading ? '保存中...' : isEdit ? '更新' : '作成'}
        </Button>
      </Box>
    </Box>
  );
};

export default RecordForm;