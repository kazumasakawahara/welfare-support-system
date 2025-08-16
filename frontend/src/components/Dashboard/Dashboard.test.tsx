import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderWithProviders, mockDashboardService, createMockUser, mockApiResponse } from '@/test/test-utils';
import Dashboard from './Dashboard';

// Mock services
vi.mock('@/services/dashboardService', () => ({ default: mockDashboardService }));

describe('Dashboard', () => {
  const mockDashboardData = {
    statistics: {
      totalClients: 150,
      activeClients: 142,
      newClientsThisMonth: 8,
      totalRecords: 1250
    },
    expiringItems: [
      {
        clientId: 'client-1',
        clientName: '田中太郎',
        type: 'handbook',
        expiryDate: '2024-03-31',
        daysUntilExpiry: 30
      },
      {
        clientId: 'client-2',
        clientName: '佐藤花子',
        type: 'supportLevel',
        expiryDate: '2024-04-15',
        daysUntilExpiry: 45
      }
    ],
    recentRecords: [
      {
        id: 'record-1',
        clientId: 'client-1',
        clientName: '田中太郎',
        title: '日常支援記録',
        date: '2024-02-15',
        type: 'general'
      }
    ],
    districtStatistics: [
      { district: '小倉北区', clientCount: 25, recordCount: 180 },
      { district: '小倉南区', clientCount: 20, recordCount: 150 },
      { district: '門司区', clientCount: 18, recordCount: 120 }
    ]
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockDashboardService.getDashboardData.mockResolvedValue(mockApiResponse(mockDashboardData));
  });

  it('正常にレンダリングされること', async () => {
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('ダッシュボード')).toBeInTheDocument();
    });
  });

  it('統計情報が正しく表示されること', async () => {
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('150')).toBeInTheDocument(); // 総対象者数
      expect(screen.getByText('142')).toBeInTheDocument(); // アクティブ対象者数
      expect(screen.getByText('8')).toBeInTheDocument(); // 今月の新規対象者
      expect(screen.getByText('1,250')).toBeInTheDocument(); // 総記録数
    });
  });

  it('有効期限アラートが正しく表示されること', async () => {
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('有効期限が近づいています')).toBeInTheDocument();
      expect(screen.getByText('田中太郎')).toBeInTheDocument();
      expect(screen.getByText('佐藤花子')).toBeInTheDocument();
      expect(screen.getByText('30日後')).toBeInTheDocument();
      expect(screen.getByText('45日後')).toBeInTheDocument();
    });
  });

  it('最近の記録が表示されること', async () => {
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('最近の記録')).toBeInTheDocument();
      expect(screen.getByText('日常支援記録')).toBeInTheDocument();
      expect(screen.getByText('田中太郎')).toBeInTheDocument();
    });
  });

  it('行政区別統計が表示されること', async () => {
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('行政区別統計')).toBeInTheDocument();
      expect(screen.getByText('小倉北区')).toBeInTheDocument();
      expect(screen.getByText('小倉南区')).toBeInTheDocument();
      expect(screen.getByText('門司区')).toBeInTheDocument();
    });
  });

  it('ローディング状態が表示されること', () => {
    mockDashboardService.getDashboardData.mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve(mockApiResponse(mockDashboardData)), 1000))
    );
    
    renderWithProviders(<Dashboard />);
    
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('エラー状態が表示されること', async () => {
    mockDashboardService.getDashboardData.mockRejectedValue(new Error('データ取得エラー'));
    
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/データ取得エラー/i)).toBeInTheDocument();
    });
  });

  it('再読み込みボタンが動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('ダッシュボード')).toBeInTheDocument();
    });
    
    const refreshButton = screen.getByRole('button', { name: /再読み込み/i });
    await user.click(refreshButton);
    
    expect(mockDashboardService.getDashboardData).toHaveBeenCalledTimes(2);
  });

  it('期限切れアラートをクリックして対象者詳細に遷移できること', async () => {
    const user = userEvent.setup();
    const mockNavigate = vi.fn();
    
    // React RouterのuseNavigateをモック
    vi.mock('react-router-dom', async () => {
      const actual = await vi.importActual('react-router-dom');
      return {
        ...actual,
        useNavigate: () => mockNavigate
      };
    });
    
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('田中太郎')).toBeInTheDocument();
    });
    
    const clientLink = screen.getByText('田中太郎');
    await user.click(clientLink);
    
    expect(mockNavigate).toHaveBeenCalledWith('/clients/client-1');
  });

  it('チャートが正しく表示されること', async () => {
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      // Chart.jsコンポーネントが表示される
      expect(screen.getByTestId('district-statistics-chart')).toBeInTheDocument();
      expect(screen.getByTestId('monthly-trends-chart')).toBeInTheDocument();
    });
  });

  it('フィルター機能が動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('ダッシュボード')).toBeInTheDocument();
    });
    
    // 期間フィルター
    const periodFilter = screen.getByRole('combobox', { name: /期間/i });
    await user.click(periodFilter);
    await user.click(screen.getByText('過去3ヶ月'));
    
    expect(mockDashboardService.getDashboardData).toHaveBeenCalledWith({
      period: '3months'
    });
  });

  it('エクスポート機能が動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('ダッシュボード')).toBeInTheDocument();
    });
    
    const exportButton = screen.getByRole('button', { name: /エクスポート/i });
    await user.click(exportButton);
    
    // エクスポートメニューが表示される
    expect(screen.getByText('PDF')).toBeInTheDocument();
    expect(screen.getByText('Excel')).toBeInTheDocument();
  });

  it('権限に応じた表示制御が動作すること', async () => {
    const viewerUser = createMockUser({ role: 'viewer' });
    
    // AuthContextをモック
    vi.mock('@/hooks/useAuth', () => ({
      useAuth: () => ({
        user: viewerUser,
        isAuthenticated: true,
        isLoading: false
      })
    }));
    
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('ダッシュボード')).toBeInTheDocument();
    });
    
    // 閲覧者は編集機能が表示されない
    expect(screen.queryByRole('button', { name: /編集/i })).not.toBeInTheDocument();
  });

  it('レスポンシブ表示が動作すること', async () => {
    // モバイルサイズをシミュレート
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 375,
    });
    
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('ダッシュボード')).toBeInTheDocument();
    });
    
    // モバイル表示では統計カードが縦に並ぶ
    const statisticsCards = screen.getAllByTestId('statistics-card');
    expect(statisticsCards).toHaveLength(4);
  });

  it('アクセシビリティ要件を満たすこと', async () => {
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('ダッシュボード')).toBeInTheDocument();
    });
    
    // 見出し構造が適切
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent('ダッシュボード');
    
    // チャートにaria-labelが設定されている
    const charts = screen.getAllByRole('img');
    charts.forEach(chart => {
      expect(chart).toHaveAttribute('aria-label');
    });
    
    // ボタンにアクセシブルな名前がある
    const buttons = screen.getAllByRole('button');
    buttons.forEach(button => {
      expect(button).toHaveAccessibleName();
    });
  });

  it('キーボードナビゲーションが動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('ダッシュボード')).toBeInTheDocument();
    });
    
    // Tabキーでフォーカス移動
    await user.tab();
    
    // フォーカスされた要素が存在する
    expect(document.activeElement).toBeInTheDocument();
    
    // 複数回Tabを押してフォーカス移動
    await user.tab();
    await user.tab();
    
    // フォーカスが移動している
    expect(document.activeElement).toBeInTheDocument();
  });

  it('自動更新機能が動作すること', async () => {
    vi.useFakeTimers();
    
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('ダッシュボード')).toBeInTheDocument();
    });
    
    // 初回読み込み
    expect(mockDashboardService.getDashboardData).toHaveBeenCalledTimes(1);
    
    // 5分後に自動更新
    vi.advanceTimersByTime(5 * 60 * 1000);
    
    await waitFor(() => {
      expect(mockDashboardService.getDashboardData).toHaveBeenCalledTimes(2);
    });
    
    vi.useRealTimers();
  });

  it('北九州市特有の表示が正しく動作すること', async () => {
    renderWithProviders(<Dashboard />);
    
    await waitFor(() => {
      expect(screen.getByText('ダッシュボード')).toBeInTheDocument();
    });
    
    // 北九州市の行政区が表示される
    expect(screen.getByText('小倉北区')).toBeInTheDocument();
    expect(screen.getByText('小倉南区')).toBeInTheDocument();
    expect(screen.getByText('門司区')).toBeInTheDocument();
    
    // 日本語の日付形式
    expect(screen.getByText('2024年2月15日')).toBeInTheDocument();
  });
});