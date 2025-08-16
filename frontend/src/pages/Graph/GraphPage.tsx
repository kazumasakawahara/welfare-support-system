import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Box,
  Paper,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Alert,
  CircularProgress,
  Breadcrumbs,
  Link,
} from '@mui/material';
import {
  Home as HomeIcon,
  AccountTree as GraphIcon,
  Refresh as RefreshIcon,
  Download as DownloadIcon,
  Print as PrintIcon,
  Edit as EditIcon,
} from '@mui/icons-material';
import NetworkGraph, { GraphData, GraphNode, GraphLink } from '@/components/Graph/NetworkGraph';
import GraphEditor from '@/components/Graph/GraphEditor';
import { KITAKYUSHU_WARDS } from '@/utils/constants';

// モックグラフデータ
const generateMockGraphData = (selectedWard?: string): GraphData => {
  const nodes: GraphNode[] = [
    // 対象者ノード
    {
      id: 'client-1',
      label: '田中太郎',
      type: 'client',
      properties: {
        name: '田中太郎',
        ward: '小倉北区',
        age: 34,
        disabilityType: '知的障害',
        supportLevel: 3,
      },
    },
    {
      id: 'client-2',
      label: '鈴木花子',
      type: 'client',
      properties: {
        name: '鈴木花子',
        ward: '八幡西区',
        age: 28,
        disabilityType: '精神障害',
        supportLevel: 4,
      },
    },
    // 支援者ノード
    {
      id: 'supporter-1',
      label: '佐藤一郎',
      type: 'supporter',
      properties: {
        name: '佐藤一郎',
        ward: '小倉北区',
        role: 'ケースワーカー',
        organization: '小倉北区役所',
        phone: '093-582-2222',
      },
    },
    {
      id: 'supporter-2',
      label: '高橋美咲',
      type: 'supporter',
      properties: {
        name: '高橋美咲',
        ward: '八幡西区',
        role: 'サービス管理責任者',
        organization: 'くろさき福祉作業所',
        phone: '093-642-2222',
      },
    },
    // 施設ノード
    {
      id: 'facility-1',
      label: 'ひまわり工房',
      type: 'facility',
      properties: {
        name: 'ひまわり工房',
        ward: '小倉北区',
        serviceType: '就労継続支援A型',
        address: '北九州市小倉北区魚町2-3-20',
        phone: '093-521-1234',
        capacity: 25,
      },
    },
    {
      id: 'facility-2',
      label: 'くろさき福祉作業所',
      type: 'facility',
      properties: {
        name: 'くろさき福祉作業所',
        ward: '八幡西区',
        serviceType: '就労継続支援B型',
        address: '北九州市八幡西区黒崎1-5-15',
        phone: '093-642-2222',
        capacity: 28,
      },
    },
    // サービスノード
    {
      id: 'service-1',
      label: '就労継続支援A型',
      type: 'service',
      properties: {
        name: '就労継続支援A型',
        description: '雇用契約を結んだ上での生産活動',
      },
    },
    {
      id: 'service-2',
      label: '就労継続支援B型',
      type: 'service',
      properties: {
        name: '就労継続支援B型',
        description: '雇用契約を結ばない生産活動',
      },
    },
    // 行政ノード
    {
      id: 'gov-1',
      label: '小倉北区役所',
      type: 'government',
      properties: {
        name: '小倉北区役所',
        ward: '小倉北区',
        department: '保健福祉課',
        address: '北九州市小倉北区大手町1番1号',
        phone: '093-582-3311',
      },
    },
    {
      id: 'gov-2',
      label: '八幡西区役所',
      type: 'government',
      properties: {
        name: '八幡西区役所',
        ward: '八幡西区',
        department: '保健福祉課',
        address: '北九州市八幡西区黒崎三丁目15番3号',
        phone: '093-642-1441',
      },
    },
  ];

  const links: GraphLink[] = [
    // 対象者と支援者の関係
    {
      id: 'link-1',
      source: 'client-1',
      target: 'supporter-1',
      type: 'supports',
      properties: {
        relationship: '担当ケースワーカー',
        startDate: '2023-04-01',
        strength: 3,
      },
    },
    {
      id: 'link-2',
      source: 'client-2',
      target: 'supporter-2',
      type: 'supports',
      properties: {
        relationship: 'サービス管理責任者',
        startDate: '2023-05-15',
        strength: 3,
      },
    },
    // 対象者とサービスの関係
    {
      id: 'link-3',
      source: 'client-1',
      target: 'service-1',
      type: 'uses_service',
      properties: {
        relationship: 'サービス利用',
        startDate: '2023-04-01',
        strength: 2,
      },
    },
    {
      id: 'link-4',
      source: 'client-2',
      target: 'service-2',
      type: 'uses_service',
      properties: {
        relationship: 'サービス利用',
        startDate: '2023-05-15',
        strength: 2,
      },
    },
    // 施設とサービスの関係
    {
      id: 'link-5',
      source: 'facility-1',
      target: 'service-1',
      type: 'manages',
      properties: {
        relationship: 'サービス提供',
        strength: 3,
      },
    },
    {
      id: 'link-6',
      source: 'facility-2',
      target: 'service-2',
      type: 'manages',
      properties: {
        relationship: 'サービス提供',
        strength: 3,
      },
    },
    // 対象者と施設の関係
    {
      id: 'link-7',
      source: 'client-1',
      target: 'facility-1',
      type: 'uses_service',
      properties: {
        relationship: '施設利用',
        startDate: '2023-04-01',
        strength: 2,
      },
    },
    {
      id: 'link-8',
      source: 'client-2',
      target: 'facility-2',
      type: 'uses_service',
      properties: {
        relationship: '施設利用',
        startDate: '2023-05-15',
        strength: 2,
      },
    },
    // 支援者と行政の関係
    {
      id: 'link-9',
      source: 'supporter-1',
      target: 'gov-1',
      type: 'coordinates',
      properties: {
        relationship: '所属',
        strength: 3,
      },
    },
    {
      id: 'link-10',
      source: 'supporter-2',
      target: 'gov-2',
      type: 'coordinates',
      properties: {
        relationship: '連携',
        strength: 2,
      },
    },
    // 施設と行政の関係
    {
      id: 'link-11',
      source: 'facility-1',
      target: 'gov-1',
      type: 'manages',
      properties: {
        relationship: '指定事業所',
        strength: 2,
      },
    },
    {
      id: 'link-12',
      source: 'facility-2',
      target: 'gov-2',
      type: 'manages',
      properties: {
        relationship: '指定事業所',
        strength: 2,
      },
    },
  ];

  // 選択された区でフィルタリング
  if (selectedWard && selectedWard !== 'all') {
    const filteredNodes = nodes.filter(node => 
      !node.properties.ward || node.properties.ward === selectedWard
    );
    const nodeIds = new Set(filteredNodes.map(node => node.id));
    const filteredLinks = links.filter(link => 
      nodeIds.has(typeof link.source === 'string' ? link.source : link.source.id) &&
      nodeIds.has(typeof link.target === 'string' ? link.target : link.target.id)
    );
    
    return { nodes: filteredNodes, links: filteredLinks };
  }

  return { nodes, links };
};

const GraphPage: React.FC = () => {
  const [graphData, setGraphData] = useState<GraphData>({ nodes: [], links: [] });
  const [selectedWard, setSelectedWard] = useState<string>('all');
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [selectedLink, setSelectedLink] = useState<GraphLink | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);

  // グラフデータの読み込み
  const loadGraphData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // 実際のAPIコールの代わりにモックデータを使用
      await new Promise(resolve => setTimeout(resolve, 500)); // 読み込み時間をシミュレート
      const data = generateMockGraphData(selectedWard === 'all' ? undefined : selectedWard);
      setGraphData(data);
    } catch (err) {
      setError('グラフデータの読み込みに失敗しました');
      console.error('Graph data loading error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGraphData();
  }, [selectedWard]);

  const handleNodeClick = (node: GraphNode) => {
    setSelectedNode(node);
  };

  const handleLinkClick = (link: GraphLink) => {
    setSelectedLink(link);
    console.log('Link clicked:', link);
  };

  const handleExport = () => {
    const dataStr = JSON.stringify(graphData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `support-network-${selectedWard}-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  // グラフ編集機能
  const handleAddNode = (nodeData: Omit<GraphNode, 'id'>) => {
    const newNode: GraphNode = {
      ...nodeData,
      id: `node-${Date.now()}`,
    };
    setGraphData(prev => ({
      ...prev,
      nodes: [...prev.nodes, newNode],
    }));
  };

  const handleEditNode = (nodeId: string, updates: Partial<GraphNode>) => {
    setGraphData(prev => ({
      ...prev,
      nodes: prev.nodes.map(node => 
        node.id === nodeId ? { ...node, ...updates } : node
      ),
    }));
  };

  const handleDeleteNode = (nodeId: string) => {
    setGraphData(prev => ({
      nodes: prev.nodes.filter(node => node.id !== nodeId),
      links: prev.links.filter(link => 
        (typeof link.source === 'string' ? link.source : link.source.id) !== nodeId &&
        (typeof link.target === 'string' ? link.target : link.target.id) !== nodeId
      ),
    }));
    if (selectedNode?.id === nodeId) {
      setSelectedNode(null);
    }
  };

  const handleAddLink = (linkData: Omit<GraphLink, 'id'>) => {
    const newLink: GraphLink = {
      ...linkData,
      id: `link-${Date.now()}`,
    };
    setGraphData(prev => ({
      ...prev,
      links: [...prev.links, newLink],
    }));
  };

  const handleEditLink = (linkId: string, updates: Partial<GraphLink>) => {
    setGraphData(prev => ({
      ...prev,
      links: prev.links.map(link => 
        link.id === linkId ? { ...link, ...updates } : link
      ),
    }));
  };

  const handleDeleteLink = (linkId: string) => {
    setGraphData(prev => ({
      ...prev,
      links: prev.links.filter(link => link.id !== linkId),
    }));
    if (selectedLink?.id === linkId) {
      setSelectedLink(null);
    }
  };

  return (
    <Container maxWidth="xl">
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
          <Typography
            color="text.primary"
            sx={{ display: 'flex', alignItems: 'center' }}
          >
            <GraphIcon sx={{ mr: 0.5 }} fontSize="inherit" />
            支援体制グラフ
          </Typography>
        </Breadcrumbs>

        {/* ページヘッダー */}
        <Box mb={4}>
          <Typography variant="h4" component="h1" gutterBottom>
            支援体制グラフ
          </Typography>
          <Typography variant="body1" color="text.secondary">
            対象者の支援ネットワークを可視化し、関係性を分析します
          </Typography>
        </Box>

        {/* コントロールパネル */}
        <Paper sx={{ p: 3, mb: 3 }}>
          <Grid container spacing={3} alignItems="center">
            <Grid item xs={12} md={3}>
              <FormControl fullWidth>
                <InputLabel>表示する区</InputLabel>
                <Select
                  value={selectedWard}
                  onChange={(e) => setSelectedWard(e.target.value)}
                  label="表示する区"
                >
                  <MenuItem value="all">すべての区</MenuItem>
                  {KITAKYUSHU_WARDS.map((ward) => (
                    <MenuItem key={ward} value={ward}>
                      {ward}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <Box display="flex" gap={1}>
                <Button
                  variant="outlined"
                  startIcon={<RefreshIcon />}
                  onClick={loadGraphData}
                  disabled={loading}
                >
                  更新
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<EditIcon />}
                  onClick={() => setEditMode(!editMode)}
                  color={editMode ? 'primary' : 'inherit'}
                >
                  {editMode ? '編集終了' : '編集モード'}
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<PrintIcon />}
                  onClick={handlePrint}
                  disabled={loading || graphData.nodes.length === 0}
                >
                  印刷
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<DownloadIcon />}
                  onClick={handleExport}
                  disabled={loading || graphData.nodes.length === 0}
                >
                  エクスポート
                </Button>
              </Box>
            </Grid>
            <Grid item xs={12} md={3}>
              <Typography variant="body2" color="text.secondary">
                ノード: {graphData.nodes.length} / リンク: {graphData.links.length}
              </Typography>
            </Grid>
          </Grid>
        </Paper>

        {/* エラー表示 */}
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        {/* 編集パネル */}
        {editMode && (
          <GraphEditor
            nodes={graphData.nodes}
            links={graphData.links}
            onAddNode={handleAddNode}
            onEditNode={handleEditNode}
            onDeleteNode={handleDeleteNode}
            onAddLink={handleAddLink}
            onEditLink={handleEditLink}
            onDeleteLink={handleDeleteLink}
            selectedNodeId={selectedNode?.id}
            selectedLinkId={selectedLink?.id}
          />
        )}

        {/* グラフ表示エリア */}
        <Paper sx={{ p: 2, minHeight: 600 }}>
          {loading ? (
            <Box display="flex" justifyContent="center" alignItems="center" minHeight={400}>
              <CircularProgress />
            </Box>
          ) : graphData.nodes.length > 0 ? (
            <NetworkGraph
              data={graphData}
              width={window.innerWidth - 200}
              height={600}
              onNodeClick={handleNodeClick}
              onLinkClick={handleLinkClick}
              selectedNodeId={selectedNode?.id}
            />
          ) : (
            <Box display="flex" justifyContent="center" alignItems="center" minHeight={400}>
              <Typography variant="h6" color="text.secondary">
                表示するデータがありません
              </Typography>
            </Box>
          )}
        </Paper>

        {/* 使用方法の説明 */}
        <Paper sx={{ p: 3, mt: 3 }}>
          <Typography variant="h6" gutterBottom>
            使用方法
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Typography variant="body2" paragraph>
                • <strong>ノードをクリック</strong>: 詳細情報を表示
              </Typography>
              <Typography variant="body2" paragraph>
                • <strong>ノードをドラッグ</strong>: 位置を調整
              </Typography>
              <Typography variant="body2" paragraph>
                • <strong>マウスホイール</strong>: ズームイン/アウト
              </Typography>
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="body2" paragraph>
                • <strong>リンクをクリック</strong>: 関係性の詳細を表示
              </Typography>
              <Typography variant="body2" paragraph>
                • <strong>区を選択</strong>: 特定の区のネットワークを表示
              </Typography>
              <Typography variant="body2" paragraph>
                • <strong>エクスポート</strong>: グラフデータをJSON形式で保存
              </Typography>
            </Grid>
          </Grid>
        </Paper>
      </Box>
    </Container>
  );
};

export default GraphPage;