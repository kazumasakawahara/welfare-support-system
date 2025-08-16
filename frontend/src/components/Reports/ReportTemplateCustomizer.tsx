import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  Card,
  CardContent,
  CardHeader,
  IconButton,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Switch,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Chip,
  Divider,
  Alert,
} from '@mui/material';
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  Add as AddIcon,
  DragIndicator as DragIcon,
  Visibility as PreviewIcon,
  Save as SaveIcon,
} from '@mui/icons-material';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import { ReportTemplate, ReportSection } from '@/types/report';

interface ReportTemplateCustomizerProps {
  template: ReportTemplate;
  onSave: (template: ReportTemplate) => void;
  onCancel: () => void;
}

const ReportTemplateCustomizer: React.FC<ReportTemplateCustomizerProps> = ({
  template,
  onSave,
  onCancel,
}) => {
  const [editingTemplate, setEditingTemplate] = useState<ReportTemplate>({ ...template });
  const [sectionDialogOpen, setSectionDialogOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<ReportSection | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const sectionTypes = [
    { value: 'summary', label: 'サマリー', description: '重要な指標の概要表示' },
    { value: 'chart', label: 'チャート', description: 'グラフによるデータ可視化' },
    { value: 'table', label: 'テーブル', description: '表形式でのデータ表示' },
    { value: 'text', label: 'テキスト', description: '自由形式のテキスト' },
    { value: 'image', label: '画像', description: '画像やスクリーンショット' },
  ];

  const handleSectionAdd = () => {
    const newSection: ReportSection = {
      id: `section-${Date.now()}`,
      title: '新しいセクション',
      type: 'summary',
      order: editingTemplate.sections.length + 1,
      config: {},
      isRequired: false,
      isCustomizable: true,
    };
    setEditingSection(newSection);
    setSectionDialogOpen(true);
  };

  const handleSectionEdit = (section: ReportSection) => {
    setEditingSection({ ...section });
    setSectionDialogOpen(true);
  };

  const handleSectionDelete = (sectionId: string) => {
    if (window.confirm('このセクションを削除しますか？')) {
      setEditingTemplate(prev => ({
        ...prev,
        sections: prev.sections.filter(s => s.id !== sectionId),
      }));
    }
  };

  const handleSectionSave = () => {
    if (!editingSection) return;

    setEditingTemplate(prev => {
      const existingIndex = prev.sections.findIndex(s => s.id === editingSection.id);
      if (existingIndex >= 0) {
        // 既存セクションの更新
        const updatedSections = [...prev.sections];
        updatedSections[existingIndex] = editingSection;
        return { ...prev, sections: updatedSections };
      } else {
        // 新しいセクションの追加
        return { ...prev, sections: [...prev.sections, editingSection] };
      }
    });

    setSectionDialogOpen(false);
    setEditingSection(null);
  };

  const handleDragEnd = (result: any) => {
    if (!result.destination) return;

    const sections = Array.from(editingTemplate.sections);
    const [reorderedSection] = sections.splice(result.source.index, 1);
    sections.splice(result.destination.index, 0, reorderedSection);

    // order を更新
    const updatedSections = sections.map((section, index) => ({
      ...section,
      order: index + 1,
    }));

    setEditingTemplate(prev => ({
      ...prev,
      sections: updatedSections,
    }));
  };

  const handleTemplatePropertyChange = (key: keyof ReportTemplate, value: any) => {
    setEditingTemplate(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSectionPropertyChange = (key: keyof ReportSection, value: any) => {
    if (!editingSection) return;
    setEditingSection(prev => prev ? { ...prev, [key]: value } : null);
  };

  const getSectionTypeInfo = (type: string) => {
    return sectionTypes.find(t => t.value === type) || sectionTypes[0];
  };

  return (
    <Box>
      {/* テンプレート基本設定 */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          テンプレート基本設定
        </Typography>
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="テンプレート名"
              value={editingTemplate.name}
              onChange={(e) => handleTemplatePropertyChange('name', e.target.value)}
            />
          </Grid>
          <Grid item xs={12} md={6}>
            <FormControl fullWidth>
              <InputLabel>ページサイズ</InputLabel>
              <Select
                value={editingTemplate.pageSize}
                onChange={(e) => handleTemplatePropertyChange('pageSize', e.target.value)}
                label="ページサイズ"
              >
                <MenuItem value="A4">A4</MenuItem>
                <MenuItem value="A3">A3</MenuItem>
                <MenuItem value="letter">Letter</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={6}>
            <FormControl fullWidth>
              <InputLabel>レイアウト</InputLabel>
              <Select
                value={editingTemplate.layout}
                onChange={(e) => handleTemplatePropertyChange('layout', e.target.value)}
                label="レイアウト"
              >
                <MenuItem value="portrait">縦向き</MenuItem>
                <MenuItem value="landscape">横向き</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={6}>
            <Box display="flex" gap={2}>
              <Switch
                checked={editingTemplate.includeCharts}
                onChange={(e) => handleTemplatePropertyChange('includeCharts', e.target.checked)}
              />
              <Typography>チャートを含める</Typography>
              <Switch
                checked={editingTemplate.includeTables}
                onChange={(e) => handleTemplatePropertyChange('includeTables', e.target.checked)}
              />
              <Typography>テーブルを含める</Typography>
            </Box>
          </Grid>
          <Grid item xs={12}>
            <TextField
              fullWidth
              multiline
              rows={3}
              label="説明"
              value={editingTemplate.description}
              onChange={(e) => handleTemplatePropertyChange('description', e.target.value)}
            />
          </Grid>
        </Grid>
      </Paper>

      {/* セクション管理 */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h6">
            レポートセクション
          </Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleSectionAdd}
          >
            セクション追加
          </Button>
        </Box>

        <DragDropContext onDragEnd={handleDragEnd}>
          <Droppable droppableId="sections">
            {(provided) => (
              <List {...provided.droppableProps} ref={provided.innerRef}>
                {editingTemplate.sections
                  .sort((a, b) => a.order - b.order)
                  .map((section, index) => (
                    <Draggable key={section.id} draggableId={section.id} index={index}>
                      {(provided, snapshot) => (
                        <ListItem
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          sx={{
                            mb: 1,
                            bgcolor: snapshot.isDragging ? 'action.hover' : 'background.paper',
                            border: 1,
                            borderColor: 'divider',
                            borderRadius: 1,
                          }}
                        >
                          <Box {...provided.dragHandleProps} sx={{ mr: 1 }}>
                            <DragIcon />
                          </Box>
                          <ListItemText
                            primary={
                              <Box display="flex" alignItems="center" gap={1}>
                                <Typography variant="subtitle1">
                                  {section.title}
                                </Typography>
                                <Chip
                                  label={getSectionTypeInfo(section.type).label}
                                  size="small"
                                  variant="outlined"
                                />
                                {section.isRequired && (
                                  <Chip
                                    label="必須"
                                    size="small"
                                    color="error"
                                  />
                                )}
                              </Box>
                            }
                            secondary={getSectionTypeInfo(section.type).description}
                          />
                          <ListItemSecondaryAction>
                            <IconButton
                              edge="end"
                              onClick={() => handleSectionEdit(section)}
                              sx={{ mr: 1 }}
                            >
                              <EditIcon />
                            </IconButton>
                            {!section.isRequired && (
                              <IconButton
                                edge="end"
                                onClick={() => handleSectionDelete(section.id)}
                                color="error"
                              >
                                <DeleteIcon />
                              </IconButton>
                            )}
                          </ListItemSecondaryAction>
                        </ListItem>
                      )}
                    </Draggable>
                  ))}
                {provided.placeholder}
              </List>
            )}
          </Droppable>
        </DragDropContext>

        {editingTemplate.sections.length === 0 && (
          <Alert severity="info">
            セクションが追加されていません。「セクション追加」ボタンからセクションを追加してください。
          </Alert>
        )}
      </Paper>

      {/* アクションボタン */}
      <Box display="flex" justifyContent="space-between">
        <Button
          variant="outlined"
          startIcon={<PreviewIcon />}
          onClick={() => setPreviewOpen(true)}
        >
          プレビュー
        </Button>
        <Box display="flex" gap={2}>
          <Button onClick={onCancel}>
            キャンセル
          </Button>
          <Button
            variant="contained"
            startIcon={<SaveIcon />}
            onClick={() => onSave(editingTemplate)}
          >
            保存
          </Button>
        </Box>
      </Box>

      {/* セクション編集ダイアログ */}
      <Dialog
        open={sectionDialogOpen}
        onClose={() => setSectionDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          {editingSection?.id.startsWith('section-') ? 'セクション追加' : 'セクション編集'}
        </DialogTitle>
        <DialogContent>
          {editingSection && (
            <Grid container spacing={3} sx={{ mt: 1 }}>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="セクション名"
                  value={editingSection.title}
                  onChange={(e) => handleSectionPropertyChange('title', e.target.value)}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <FormControl fullWidth>
                  <InputLabel>セクションタイプ</InputLabel>
                  <Select
                    value={editingSection.type}
                    onChange={(e) => handleSectionPropertyChange('type', e.target.value)}
                    label="セクションタイプ"
                  >
                    {sectionTypes.map((type) => (
                      <MenuItem key={type.value} value={type.value}>
                        {type.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <Typography variant="body2" color="text.secondary">
                  {getSectionTypeInfo(editingSection.type).description}
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Switch
                  checked={editingSection.isRequired}
                  onChange={(e) => handleSectionPropertyChange('isRequired', e.target.checked)}
                />
                <Typography component="span" sx={{ ml: 1 }}>
                  必須セクション
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Switch
                  checked={editingSection.isCustomizable}
                  onChange={(e) => handleSectionPropertyChange('isCustomizable', e.target.checked)}
                />
                <Typography component="span" sx={{ ml: 1 }}>
                  カスタマイズ可能
                </Typography>
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSectionDialogOpen(false)}>
            キャンセル
          </Button>
          <Button onClick={handleSectionSave} variant="contained">
            保存
          </Button>
        </DialogActions>
      </Dialog>

      {/* プレビューダイアログ */}
      <Dialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>テンプレートプレビュー</DialogTitle>
        <DialogContent>
          <Card>
            <CardHeader
              title={editingTemplate.name}
              subheader={editingTemplate.description}
            />
            <CardContent>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="body2" color="text.secondary">
                    ページサイズ: {editingTemplate.pageSize}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2" color="text.secondary">
                    レイアウト: {editingTemplate.layout === 'portrait' ? '縦向き' : '横向き'}
                  </Typography>
                </Grid>
              </Grid>
              <Divider sx={{ my: 2 }} />
              <Typography variant="subtitle1" gutterBottom>
                セクション構成
              </Typography>
              {editingTemplate.sections
                .sort((a, b) => a.order - b.order)
                .map((section, index) => (
                  <Box key={section.id} sx={{ mb: 1 }}>
                    <Typography variant="body2">
                      {index + 1}. {section.title} ({getSectionTypeInfo(section.type).label})
                      {section.isRequired && ' [必須]'}
                    </Typography>
                  </Box>
                ))}
            </CardContent>
          </Card>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewOpen(false)}>
            閉じる
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ReportTemplateCustomizer;