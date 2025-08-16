import React, { useState, useCallback } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondaryAction,
  LinearProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Card,
  CardMedia,
  Chip,
} from '@mui/material';
import {
  CloudUpload as UploadIcon,
  AttachFile as FileIcon,
  Image as ImageIcon,
  PictureAsPdf as PdfIcon,
  Description as DocIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  Download as DownloadIcon,
} from '@mui/icons-material';
import { Attachment } from '@/types/record';

interface FileUploadProps {
  attachments: Attachment[];
  onUpload: (files: File[]) => Promise<void>;
  onDelete: (attachmentId: string) => void;
  maxFileSize?: number; // MB
  allowedTypes?: string[];
  maxFiles?: number;
  loading?: boolean;
}

interface UploadProgress {
  [key: string]: number;
}

const FileUpload: React.FC<FileUploadProps> = ({
  attachments,
  onUpload,
  onDelete,
  maxFileSize = 10, // 10MB
  allowedTypes = ['image/*', 'application/pdf', 'text/*', '.doc', '.docx'],
  maxFiles = 5,
  loading = false,
}) => {
  const [dragOver, setDragOver] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress>({});
  const [error, setError] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<Attachment | null>(null);

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return <ImageIcon />;
    if (mimeType === 'application/pdf') return <PdfIcon />;
    if (mimeType.startsWith('text/') || mimeType.includes('document')) return <DocIcon />;
    return <FileIcon />;
  };

  const getFileTypeColor = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return 'success';
    if (mimeType === 'application/pdf') return 'error';
    if (mimeType.startsWith('text/') || mimeType.includes('document')) return 'info';
    return 'default';
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const validateFile = (file: File): string | null => {
    // ファイルサイズチェック
    if (file.size > maxFileSize * 1024 * 1024) {
      return `ファイルサイズが${maxFileSize}MBを超えています`;
    }

    // ファイル形式チェック
    const isAllowed = allowedTypes.some(type => {
      if (type.includes('*')) {
        return file.type.startsWith(type.replace('*', ''));
      }
      if (type.startsWith('.')) {
        return file.name.toLowerCase().endsWith(type.toLowerCase());
      }
      return file.type === type;
    });

    if (!isAllowed) {
      return '許可されていないファイル形式です';
    }

    return null;
  };

  const handleFileSelect = useCallback(async (files: FileList) => {
    setError(null);

    // ファイル数チェック
    if (attachments.length + files.length > maxFiles) {
      setError(`添付ファイルは最大${maxFiles}個までです`);
      return;
    }

    const validFiles: File[] = [];
    const errors: string[] = [];

    Array.from(files).forEach(file => {
      const error = validateFile(file);
      if (error) {
        errors.push(`${file.name}: ${error}`);
      } else {
        validFiles.push(file);
      }
    });

    if (errors.length > 0) {
      setError(errors.join('\n'));
      return;
    }

    if (validFiles.length > 0) {
      try {
        await onUpload(validFiles);
      } catch (error) {
        setError('ファイルのアップロードに失敗しました');
      }
    }
  }, [attachments.length, maxFiles, onUpload]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files);
    }
  }, [handleFileSelect]);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileSelect(files);
    }
    // inputをリセット
    e.target.value = '';
  };

  const handlePreview = (attachment: Attachment) => {
    setPreviewFile(attachment);
  };

  const handleDownload = (attachment: Attachment) => {
    // 実際の実装では、attachment.urlからファイルをダウンロード
    const link = document.createElement('a');
    link.href = attachment.url;
    link.download = attachment.originalName;
    link.click();
  };

  const isImage = (mimeType: string) => mimeType.startsWith('image/');

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{error}</pre>
        </Alert>
      )}

      {/* ドラッグ&ドロップエリア */}
      <Paper
        sx={{
          p: 3,
          mb: 2,
          border: 2,
          borderStyle: 'dashed',
          borderColor: dragOver ? 'primary.main' : 'grey.300',
          backgroundColor: dragOver ? 'action.hover' : 'background.paper',
          textAlign: 'center',
          cursor: 'pointer',
          transition: 'all 0.2s ease-in-out',
          '&:hover': {
            borderColor: 'primary.main',
            backgroundColor: 'action.hover',
          },
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => document.getElementById('file-input')?.click()}
      >
        <input
          id="file-input"
          type="file"
          multiple
          accept={allowedTypes.join(',')}
          onChange={handleFileInputChange}
          style={{ display: 'none' }}
        />
        
        <UploadIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
        <Typography variant="h6" gutterBottom>
          ファイルをドラッグ&ドロップ
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          または、クリックしてファイルを選択
        </Typography>
        <Button variant="outlined" startIcon={<UploadIcon />} sx={{ mt: 1 }}>
          ファイルを選択
        </Button>
        
        <Box mt={2}>
          <Typography variant="caption" color="text.secondary">
            最大ファイルサイズ: {maxFileSize}MB | 
            最大ファイル数: {maxFiles}個 | 
            現在: {attachments.length}個
          </Typography>
        </Box>
      </Paper>

      {/* アップロード中のプログレス */}
      {Object.keys(uploadProgress).length > 0 && (
        <Box mb={2}>
          {Object.entries(uploadProgress).map(([filename, progress]) => (
            <Box key={filename} mb={1}>
              <Typography variant="body2" gutterBottom>
                {filename}
              </Typography>
              <LinearProgress variant="determinate" value={progress} />
            </Box>
          ))}
        </Box>
      )}

      {/* 添付ファイル一覧 */}
      {attachments.length > 0 && (
        <Paper sx={{ mt: 2 }}>
          <Box p={2}>
            <Typography variant="subtitle2" gutterBottom>
              添付ファイル ({attachments.length})
            </Typography>
          </Box>
          <List>
            {attachments.map((attachment) => (
              <ListItem key={attachment.id}>
                <ListItemIcon>
                  {getFileIcon(attachment.mimeType)}
                </ListItemIcon>
                <ListItemText
                  primary={
                    <Box display="flex" alignItems="center" gap={1}>
                      <Typography variant="body2">
                        {attachment.originalName}
                      </Typography>
                      <Chip
                        label={attachment.mimeType.split('/')[1]?.toUpperCase() || 'FILE'}
                        size="small"
                        color={getFileTypeColor(attachment.mimeType) as any}
                        variant="outlined"
                      />
                    </Box>
                  }
                  secondary={
                    <Typography variant="caption" color="text.secondary">
                      {formatFileSize(attachment.size)} • 
                      {new Date(attachment.uploadedAt).toLocaleDateString('ja-JP')}
                    </Typography>
                  }
                />
                <ListItemSecondaryAction>
                  <Box display="flex" gap={0.5}>
                    {isImage(attachment.mimeType) && (
                      <IconButton
                        size="small"
                        onClick={() => handlePreview(attachment)}
                        title="プレビュー"
                      >
                        <ViewIcon />
                      </IconButton>
                    )}
                    <IconButton
                      size="small"
                      onClick={() => handleDownload(attachment)}
                      title="ダウンロード"
                    >
                      <DownloadIcon />
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={() => onDelete(attachment.id)}
                      title="削除"
                      color="error"
                    >
                      <DeleteIcon />
                    </IconButton>
                  </Box>
                </ListItemSecondaryAction>
              </ListItem>
            ))}
          </List>
        </Paper>
      )}

      {/* 画像プレビューダイアログ */}
      <Dialog
        open={!!previewFile}
        onClose={() => setPreviewFile(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          {previewFile?.originalName}
        </DialogTitle>
        <DialogContent>
          {previewFile && isImage(previewFile.mimeType) && (
            <Card>
              <CardMedia
                component="img"
                image={previewFile.url}
                alt={previewFile.originalName}
                sx={{ maxHeight: 500, objectFit: 'contain' }}
              />
            </Card>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewFile(null)}>
            閉じる
          </Button>
          {previewFile && (
            <Button
              onClick={() => handleDownload(previewFile)}
              startIcon={<DownloadIcon />}
            >
              ダウンロード
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default FileUpload;