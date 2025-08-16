import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  IconButton,
  Tooltip,
  Alert,
  Divider,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Save as SaveIcon,
  Cancel as CancelIcon,
  Link as LinkIcon,
  AccountTree as NodeIcon,
} from '@mui/icons-material';
import { GraphNode, GraphLink } from './NetworkGraph';
import { KITAKYUSHU_WARDS } from '@/utils/constants';

interface GraphEditorProps {
  nodes: GraphNode[];
  links: GraphLink[];
  onAddNode: (node: Omit<GraphNode, 'id'>) => void;
  onEditNode: (nodeId: string, updates: Partial<GraphNode>) => void;
  onDeleteNode: (nodeId: string) => void;
  onAddLink: (link: Omit<GraphLink, 'id'>) => void;
  onEditLink: (linkId: string, updates: Partial<GraphLink>) => void;
  onDeleteLink: (linkId: string) => void;
  selectedNodeId?: string;
  selectedLinkId?: string;
}

interface NodeFormData {
  label: string;
  type: 'client' | 'supporter' | 'facility' | 'service' | 'government';
  name: string;
  ward: string;
  role: string;
  address: string;
  phone: string;
  serviceType: string;
  department: string;
  description: string;
}

interface LinkFormData {
  sourceId: string;
  targetId: string;
  type: 'supports' | 'uses_service' | 'manages' | 'coordinates' | 'refers';
  relationship: string;
  startDate: string;
  endDate: string;
  strength: number;
}

const GraphEditor: React.FC<GraphEditorProps> = ({
  nodes,
  links,
  onAddNode,
  onEditNode,
  onDeleteNode,
  onAddLink,
  onEditLink,
  onDeleteLink,
  selectedNodeId,
  selectedLinkId,
}) => {
  const [nodeDialogOpen, setNodeDialogOpen] = useState(false);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<GraphNode | null>(null);
  const [editingLink, setEditingLink] = useState<GraphLink | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [nodeFormData, setNodeFormData] = useState<NodeFormData>({
    label: '',
    type: 'client',
    name: '',
    ward: '',
    role: '',
    address: '',
    phone: '',
    serviceType: '',
    department: '',
    description: '',
  });

  const [linkFormData, setLinkFormData] = useState<LinkFormData>({
    sourceId: '',
    targetId: '',
    type: 'supports',
    relationship: '',
    startDate: '',
    endDate: '',
    strength: 1,
  });

  // ノード追加ダイアログを開く
  const handleAddNode = () => {
    setEditingNode(null);
    setNodeFormData({
      label: '',
      type: 'client',
      name: '',
      ward: '',
      role: '',
      address: '',
      phone: '',
      serviceType: '',
      department: '',
      description: '',
    });
    setNodeDialogOpen(true);
  };

  // ノード編集ダイアログを開く
  const handleEditNode = (node: GraphNode) => {
    setEditingNode(node);
    setNodeFormData({
      label: node.label,
      type: node.type,
      name: node.properties.name,
      ward: node.properties.ward || '',
      role: node.properties.role || '',
      address: node.properties.address || '',
      phone: node.properties.phone || '',
      serviceType: node.properties.serviceType || '',
      department: node.properties.department || '',
      description: node.properties.description || '',
    });
    setNodeDialogOpen(true);
  };

  // リンク追加ダイアログを開く
  const handleAddLink = () => {
    setEditingLink(null);
    setLinkFormData({
      sourceId: selectedNodeId || '',
      targetId: '',
      type: 'supports',
      relationship: '',
      startDate: '',
      endDate: '',
      strength: 1,
    });
    setLinkDialogOpen(true);
  };

  // リンク編集ダイアログを開く
  const handleEditLink = (link: GraphLink) => {
    setEditingLink(link);
    setLinkFormData({
      sourceId: typeof link.source === 'string' ? link.source : link.source.id,
      targetId: typeof link.target === 'string' ? link.target : link.target.id,
      type: link.type,
      relationship: link.properties.relationship,
      startDate: link.properties.startDate || '',
      endDate: link.properties.endDate || '',
      strength: link.properties.strength || 1,
    });
    setLinkDialogOpen(true);
  };

  // ノード保存
  const handleSaveNode = () => {
    setError(null);

    if (!nodeFormData.name.trim()) {
      setError('名前は必須です');
      return;
    }

    const nodeData: Omit<GraphNode, 'id'> = {
      label: nodeFormData.label || nodeFormData.name,
      type: nodeFormData.type,
      properties: {
        name: nodeFormData.name,
        ward: nodeFormData.ward || undefined,
        role: nodeFormData.role || undefined,
        address: nodeFormData.address || undefined,
        phone: nodeFormData.phone || undefined,
        serviceType: nodeFormData.serviceType || undefined,
        department: nodeFormData.department || undefined,
        description: nodeFormData.description || undefined,
      },
    };

    if (editingNode) {
      onEditNode(editingNode.id, nodeData);
    } else {
      onAddNode(nodeData);
    }

    setNodeDialogOpen(false);
  };

  // リンク保存
  const handleSaveLink = () => {
    setError(null);

    if (!linkFormData.sourceId || !linkFormData.targetId) {
      setError('接続元と接続先は必須です');
      return;
    }

    if (linkFormData.sourceId === linkFormData.targetId) {
      setError('接続元と接続先は異なるノードを選択してください');
      return;
    }

    if (!linkFormData.relationship.trim()) {
      setError('関係性の説明は必須です');
      return;
    }

    const linkData: Omit<GraphLink, 'id'> = {
      source: linkFormData.sourceId,
      target: linkFormData.targetId,
      type: linkFormData.type,
      properties: {
        relationship: linkFormData.relationship,
        startDate: linkFormData.startDate || undefined,
        endDate: linkFormData.endDate || undefined,
        strength: linkFormData.strength,
      },
    };

    if (editingLink) {
      onEditLink(editingLink.id, linkData);
    } else {
      onAddLink(linkData);
    }

    setLinkDialogOpen(false);
  };

  // ノード削除
  const handleDeleteNode = (nodeId: string) => {
    if (window.confirm('このノードを削除しますか？関連するリンクも削除されます。')) {
      onDeleteNode(nodeId);
    }
  };

  // リンク削除
  const handleDeleteLink = (linkId: string) => {
    if (window.confirm('このリンクを削除しますか？')) {
      onDeleteLink(linkId);
    }
  };

  const getNodeTypeLabel = (type: string): string => {
    const labels = {
      client: '対象者',
      supporter: '支援者',
      facility: '施設',
      service: 'サービス',
      government: '行政',
    };
    return labels[type as keyof typeof labels] || type;
  };

  const getLinkTypeLabel = (type: string): string => {
    const labels = {
      supports: '支援',
      uses_service: 'サービス利用',
      manages: '管理',
      coordinates: '連携',
      refers: '紹介',
    };
    return labels[type as keyof typeof labels] || type;
  };

  return (
    <Box>
      {/* 編集コントロール */}
      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="h6" gutterBottom>
          グラフ編集
        </Typography>
        <Box display="flex" gap={1} mb={2}>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleAddNode}
            size="small"
          >
            ノード追加
          </Button>
          <Button
            variant="contained"
            startIcon={<LinkIcon />}
            onClick={handleAddLink}
            disabled={!selectedNodeId}
            size="small"
          >
            リンク追加
          </Button>
        </Box>

        {/* 選択されたノードの情報 */}
        {selectedNodeId && (
          <Box>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" gutterBottom>
              選択中のノード
            </Typography>
            {(() => {
              const node = nodes.find(n => n.id === selectedNodeId);
              return node ? (
                <Box display="flex" alignItems="center" gap={1}>
                  <Typography variant="body2">
                    {node.properties.name} ({getNodeTypeLabel(node.type)})
                  </Typography>
                  <Tooltip title="編集">
                    <IconButton size="small" onClick={() => handleEditNode(node)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="削除">
                    <IconButton size="small" onClick={() => handleDeleteNode(node.id)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              ) : null;
            })()}
          </Box>
        )}

        {/* 選択されたリンクの情報 */}
        {selectedLinkId && (
          <Box>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" gutterBottom>
              選択中のリンク
            </Typography>
            {(() => {
              const link = links.find(l => l.id === selectedLinkId);
              return link ? (
                <Box display="flex" alignItems="center" gap={1}>
                  <Typography variant="body2">
                    {link.properties.relationship} ({getLinkTypeLabel(link.type)})
                  </Typography>
                  <Tooltip title="編集">
                    <IconButton size="small" onClick={() => handleEditLink(link)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="削除">
                    <IconButton size="small" onClick={() => handleDeleteLink(link.id)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              ) : null;
            })()}
          </Box>
        )}
      </Paper>

      {/* ノード編集ダイアログ */}
      <Dialog open={nodeDialogOpen} onClose={() => setNodeDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box display="flex" alignItems="center" gap={1}>
            <NodeIcon />
            {editingNode ? 'ノード編集' : 'ノード追加'}
          </Box>
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="名前"
                value={nodeFormData.name}
                onChange={(e) => setNodeFormData(prev => ({ ...prev, name: e.target.value }))}
                required
                margin="normal"
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="ラベル"
                value={nodeFormData.label}
                onChange={(e) => setNodeFormData(prev => ({ ...prev, label: e.target.value }))}
                margin="normal"
                helperText="空の場合は名前が使用されます"
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth margin="normal">
                <InputLabel>タイプ</InputLabel>
                <Select
                  value={nodeFormData.type}
                  onChange={(e) => setNodeFormData(prev => ({ ...prev, type: e.target.value as any }))}
                  label="タイプ"
                >
                  <MenuItem value="client">対象者</MenuItem>
                  <MenuItem value="supporter">支援者</MenuItem>
                  <MenuItem value="facility">施設</MenuItem>
                  <MenuItem value="service">サービス</MenuItem>
                  <MenuItem value="government">行政</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth margin="normal">
                <InputLabel>区</InputLabel>
                <Select
                  value={nodeFormData.ward}
                  onChange={(e) => setNodeFormData(prev => ({ ...prev, ward: e.target.value }))}
                  label="区"
                >
                  <MenuItem value="">選択なし</MenuItem>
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
                label="役割"
                value={nodeFormData.role}
                onChange={(e) => setNodeFormData(prev => ({ ...prev, role: e.target.value }))}
                margin="normal"
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="電話番号"
                value={nodeFormData.phone}
                onChange={(e) => setNodeFormData(prev => ({ ...prev, phone: e.target.value }))}
                margin="normal"
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="住所"
                value={nodeFormData.address}
                onChange={(e) => setNodeFormData(prev => ({ ...prev, address: e.target.value }))}
                margin="normal"
              />
            </Grid>
            {nodeFormData.type === 'facility' && (
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="サービス種別"
                  value={nodeFormData.serviceType}
                  onChange={(e) => setNodeFormData(prev => ({ ...prev, serviceType: e.target.value }))}
                  margin="normal"
                />
              </Grid>
            )}
            {nodeFormData.type === 'government' && (
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="部署"
                  value={nodeFormData.department}
                  onChange={(e) => setNodeFormData(prev => ({ ...prev, department: e.target.value }))}
                  margin="normal"
                />
              </Grid>
            )}
            {nodeFormData.type === 'service' && (
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="説明"
                  value={nodeFormData.description}
                  onChange={(e) => setNodeFormData(prev => ({ ...prev, description: e.target.value }))}
                  margin="normal"
                  multiline
                  rows={2}
                />
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNodeDialogOpen(false)} startIcon={<CancelIcon />}>
            キャンセル
          </Button>
          <Button onClick={handleSaveNode} variant="contained" startIcon={<SaveIcon />}>
            保存
          </Button>
        </DialogActions>
      </Dialog>

      {/* リンク編集ダイアログ */}
      <Dialog open={linkDialogOpen} onClose={() => setLinkDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box display="flex" alignItems="center" gap={1}>
            <LinkIcon />
            {editingLink ? 'リンク編集' : 'リンク追加'}
          </Box>
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth margin="normal">
                <InputLabel>接続元</InputLabel>
                <Select
                  value={linkFormData.sourceId}
                  onChange={(e) => setLinkFormData(prev => ({ ...prev, sourceId: e.target.value }))}
                  label="接続元"
                >
                  {nodes.map((node) => (
                    <MenuItem key={node.id} value={node.id}>
                      {node.properties.name} ({getNodeTypeLabel(node.type)})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth margin="normal">
                <InputLabel>接続先</InputLabel>
                <Select
                  value={linkFormData.targetId}
                  onChange={(e) => setLinkFormData(prev => ({ ...prev, targetId: e.target.value }))}
                  label="接続先"
                >
                  {nodes.map((node) => (
                    <MenuItem key={node.id} value={node.id}>
                      {node.properties.name} ({getNodeTypeLabel(node.type)})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth margin="normal">
                <InputLabel>関係性タイプ</InputLabel>
                <Select
                  value={linkFormData.type}
                  onChange={(e) => setLinkFormData(prev => ({ ...prev, type: e.target.value as any }))}
                  label="関係性タイプ"
                >
                  <MenuItem value="supports">支援</MenuItem>
                  <MenuItem value="uses_service">サービス利用</MenuItem>
                  <MenuItem value="manages">管理</MenuItem>
                  <MenuItem value="coordinates">連携</MenuItem>
                  <MenuItem value="refers">紹介</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="強度"
                type="number"
                value={linkFormData.strength}
                onChange={(e) => setLinkFormData(prev => ({ ...prev, strength: parseInt(e.target.value) || 1 }))}
                margin="normal"
                inputProps={{ min: 1, max: 5 }}
                helperText="1-5の範囲"
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="関係性の説明"
                value={linkFormData.relationship}
                onChange={(e) => setLinkFormData(prev => ({ ...prev, relationship: e.target.value }))}
                margin="normal"
                required
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="開始日"
                type="date"
                value={linkFormData.startDate}
                onChange={(e) => setLinkFormData(prev => ({ ...prev, startDate: e.target.value }))}
                margin="normal"
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="終了日"
                type="date"
                value={linkFormData.endDate}
                onChange={(e) => setLinkFormData(prev => ({ ...prev, endDate: e.target.value }))}
                margin="normal"
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLinkDialogOpen(false)} startIcon={<CancelIcon />}>
            キャンセル
          </Button>
          <Button onClick={handleSaveLink} variant="contained" startIcon={<SaveIcon />}>
            保存
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default GraphEditor;