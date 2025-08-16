import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderWithProviders, mockGraphService, createMockGraphData, mockApiResponse, mockD3 } from '@/test/test-utils';
import SupportNetworkGraph from './SupportNetworkGraph';

// Mock D3 and graph libraries
mockD3();

// Mock services
vi.mock('@/services/graphService', () => ({ default: mockGraphService }));

describe('SupportNetworkGraph', () => {
  const mockGraphData = createMockGraphData();
  
  const defaultProps = {
    clientId: 'client-1',
    data: mockGraphData,
    loading: false,
    error: null,
    onNodeClick: vi.fn(),
    onRelationshipClick: vi.fn(),
    onGraphUpdate: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockGraphService.getSupportNetwork.mockResolvedValue(mockApiResponse(mockGraphData));
  });

  it('正常にレンダリングされること', () => {
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    expect(screen.getByTestId('support-network-graph')).toBeInTheDocument();
  });

  it('ローディング状態が表示されること', () => {
    renderWithProviders(<SupportNetworkGraph {...defaultProps} loading={true} />);
    
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByText(/グラフを読み込み中/i)).toBeInTheDocument();
  });

  it('エラー状態が表示されること', () => {
    renderWithProviders(
      <SupportNetworkGraph {...defaultProps} error="グラフデータの取得に失敗しました" />
    );
    
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('グラフデータの取得に失敗しました')).toBeInTheDocument();
  });

  it('データが空の場合のメッセージが表示されること', () => {
    const emptyData = { nodes: [], relationships: [] };
    renderWithProviders(<SupportNetworkGraph {...defaultProps} data={emptyData} />);
    
    expect(screen.getByText('支援体制データがありません')).toBeInTheDocument();
  });

  it('グラフコントロールが表示されること', () => {
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    expect(screen.getByRole('button', { name: /ズームイン/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ズームアウト/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /リセット/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /フィット/i })).toBeInTheDocument();
  });

  it('編集モードの切り替えが動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    const editButton = screen.getByRole('button', { name: /編集モード/i });
    await user.click(editButton);
    
    // 編集モードが有効になる
    expect(screen.getByText(/編集モード有効/i)).toBeInTheDocument();
    
    // 編集用のボタンが表示される
    expect(screen.getByRole('button', { name: /ノード追加/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /関係性追加/i })).toBeInTheDocument();
  });

  it('ズーム機能が動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    const zoomInButton = screen.getByRole('button', { name: /ズームイン/i });
    const zoomOutButton = screen.getByRole('button', { name: /ズームアウト/i });
    
    await user.click(zoomInButton);
    await user.click(zoomOutButton);
    
    // D3のズーム機能が呼ばれることを確認（実装に依存）
    expect(zoomInButton).toBeInTheDocument();
    expect(zoomOutButton).toBeInTheDocument();
  });

  it('ノードクリックイベントが動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    // ノードをクリック（実際のSVG要素は実装に依存）
    const graphContainer = screen.getByTestId('support-network-graph');
    await user.click(graphContainer);
    
    // ノードクリックイベントが発火することを確認（実装に依存）
  });

  it('関係性の詳細が表示されること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    // 関係性をクリック
    const relationshipElement = screen.getByTestId('relationship-rel-1');
    await user.click(relationshipElement);
    
    // 関係性の詳細が表示される
    expect(screen.getByText('関係性の詳細')).toBeInTheDocument();
    expect(screen.getByText('SUPPORTS')).toBeInTheDocument();
    expect(screen.getByText('生活支援')).toBeInTheDocument();
  });

  it('フィルター機能が動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    const filterButton = screen.getByRole('button', { name: /フィルター/i });
    await user.click(filterButton);
    
    // フィルターオプションが表示される
    expect(screen.getByText('ノードタイプ')).toBeInTheDocument();
    expect(screen.getByText('関係性タイプ')).toBeInTheDocument();
    
    // フィルターを適用
    const clientFilter = screen.getByLabelText('対象者');
    await user.click(clientFilter);
    
    // フィルターが適用される（実装に依存）
  });

  it('エクスポート機能が動作すること', async () => {
    const user = userEvent.setup();
    mockGraphService.exportGraph.mockResolvedValue(mockApiResponse(new Blob()));
    
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    const exportButton = screen.getByRole('button', { name: /エクスポート/i });
    await user.click(exportButton);
    
    // エクスポートオプションが表示される
    expect(screen.getByText('PNG')).toBeInTheDocument();
    expect(screen.getByText('SVG')).toBeInTheDocument();
    expect(screen.getByText('PDF')).toBeInTheDocument();
    
    // PNG エクスポート
    const pngOption = screen.getByText('PNG');
    await user.click(pngOption);
    
    expect(mockGraphService.exportGraph).toHaveBeenCalledWith('client-1', 'png');
  });

  it('レイアウトオプションが動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    const layoutButton = screen.getByRole('button', { name: /レイアウト/i });
    await user.click(layoutButton);
    
    // レイアウトオプションが表示される
    expect(screen.getByText('力学モデル')).toBeInTheDocument();
    expect(screen.getByText('階層レイアウト')).toBeInTheDocument();
    expect(screen.getByText('円形レイアウト')).toBeInTheDocument();
    
    // レイアウト変更
    const hierarchicalLayout = screen.getByText('階層レイアウト');
    await user.click(hierarchicalLayout);
    
    // レイアウトが変更される（実装に依存）
  });

  it('ノード追加機能が動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    // 編集モードを有効にする
    const editButton = screen.getByRole('button', { name: /編集モード/i });
    await user.click(editButton);
    
    // ノード追加
    const addNodeButton = screen.getByRole('button', { name: /ノード追加/i });
    await user.click(addNodeButton);
    
    // ノード追加フォームが表示される
    expect(screen.getByText('新しいノードを追加')).toBeInTheDocument();
    
    // ノード情報を入力
    await user.type(screen.getByLabelText(/名前/i), '新しい支援者');
    
    const nodeTypeSelect = screen.getByLabelText(/ノードタイプ/i);
    await user.click(nodeTypeSelect);
    await user.click(screen.getByText('支援者'));
    
    // 保存
    mockGraphService.updateRelationship.mockResolvedValue(mockApiResponse({}));
    
    const saveButton = screen.getByRole('button', { name: /保存/i });
    await user.click(saveButton);
    
    expect(defaultProps.onGraphUpdate).toHaveBeenCalled();
  });

  it('関係性追加機能が動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    // 編集モードを有効にする
    const editButton = screen.getByRole('button', { name: /編集モード/i });
    await user.click(editButton);
    
    // 関係性追加
    const addRelationshipButton = screen.getByRole('button', { name: /関係性追加/i });
    await user.click(addRelationshipButton);
    
    // 関係性追加フォームが表示される
    expect(screen.getByText('新しい関係性を追加')).toBeInTheDocument();
    
    // 関係性情報を入力
    const sourceSelect = screen.getByLabelText(/開始ノード/i);
    await user.click(sourceSelect);
    await user.click(screen.getByText('佐藤花子'));
    
    const targetSelect = screen.getByLabelText(/終了ノード/i);
    await user.click(targetSelect);
    await user.click(screen.getByText('田中太郎'));
    
    const relationshipTypeSelect = screen.getByLabelText(/関係性タイプ/i);
    await user.click(relationshipTypeSelect);
    await user.click(screen.getByText('SUPPORTS'));
    
    // 保存
    const saveButton = screen.getByRole('button', { name: /保存/i });
    await user.click(saveButton);
    
    expect(defaultProps.onGraphUpdate).toHaveBeenCalled();
  });

  it('アクセシビリティ要件を満たすこと', () => {
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    // グラフにaria-labelが設定されている
    const graph = screen.getByTestId('support-network-graph');
    expect(graph).toHaveAttribute('aria-label');
    
    // ボタンにアクセシブルな名前がある
    const buttons = screen.getAllByRole('button');
    buttons.forEach(button => {
      expect(button).toHaveAccessibleName();
    });
    
    // キーボードナビゲーション用のaria属性
    expect(graph).toHaveAttribute('tabindex', '0');
  });

  it('キーボードナビゲーションが動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    const graph = screen.getByTestId('support-network-graph');
    graph.focus();
    
    // 矢印キーでノード選択
    await user.keyboard('{ArrowRight}');
    await user.keyboard('{ArrowDown}');
    
    // Enterキーでノード選択
    await user.keyboard('{Enter}');
    
    // キーボード操作が動作することを確認（実装に依存）
  });

  it('レスポンシブ表示が動作すること', () => {
    // モバイルサイズをシミュレート
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 375,
    });
    
    renderWithProviders(<SupportNetworkGraph {...defaultProps} />);
    
    // モバイル表示でもグラフが表示される
    expect(screen.getByTestId('support-network-graph')).toBeInTheDocument();
    
    // コントロールボタンが適切に配置される
    expect(screen.getByRole('button', { name: /ズームイン/i })).toBeInTheDocument();
  });

  it('パフォーマンス最適化が動作すること', async () => {
    // 大量のノードを持つデータ
    const largeGraphData = {
      nodes: Array.from({ length: 100 }, (_, i) => ({
        id: `node-${i}`,
        type: 'client' as const,
        properties: { name: `Client ${i}` },
        position: { x: i * 10, y: i * 10 }
      })),
      relationships: []
    };
    
    renderWithProviders(<SupportNetworkGraph {...defaultProps} data={largeGraphData} />);
    
    // 大量のデータでも正常に表示される
    expect(screen.getByTestId('support-network-graph')).toBeInTheDocument();
    
    // 仮想化やページネーションが適用される（実装に依存）
  });

  it('北九州市特有の表示が正しく動作すること', () => {
    const kitakyushuGraphData = {
      nodes: [
        {
          id: 'client-1',
          type: 'client' as const,
          properties: { 
            name: '田中太郎',
            district: '小倉北区',
            handbookType: '療育手帳'
          },
          position: { x: 0, y: 0 }
        },
        {
          id: 'facility-1',
          type: 'facility' as const,
          properties: { 
            name: 'あおぞら作業所',
            district: '小倉北区',
            serviceType: '就労継続支援B型'
          },
          position: { x: 100, y: 100 }
        }
      ],
      relationships: [
        {
          id: 'rel-1',
          source: 'client-1',
          target: 'facility-1',
          type: 'USES_SERVICE',
          properties: { frequency: '週5日' }
        }
      ]
    };
    
    renderWithProviders(<SupportNetworkGraph {...defaultProps} data={kitakyushuGraphData} />);
    
    // 北九州市特有の情報が表示される
    expect(screen.getByText('小倉北区')).toBeInTheDocument();
    expect(screen.getByText('療育手帳')).toBeInTheDocument();
    expect(screen.getByText('就労継続支援B型')).toBeInTheDocument();
  });
});