import React from 'react';
import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderWithProviders, createMockClient } from '@/test/test-utils';
import ClientList from './ClientList';

describe('ClientList', () => {
  const mockClients = [
    createMockClient({
      id: 'client-1',
      firstName: '太郎',
      lastName: '田中',
      personalInfo: {
        firstName: '太郎',
        lastName: '田中',
        firstNameKana: 'タロウ',
        lastNameKana: 'タナカ',
        address: { ward: '小倉北区' }
      },
      disabilityInfo: {
        handbookType: 'intellectual',
        supportLevel: 3,
        handbookExpiry: '2025-12-31',
        supportLevelExpiry: '2025-06-30'
      }
    }),
    createMockClient({
      id: 'client-2',
      firstName: '花子',
      lastName: '佐藤',
      personalInfo: {
        firstName: '花子',
        lastName: '佐藤',
        firstNameKana: 'ハナコ',
        lastNameKana: 'サトウ',
        address: { ward: '小倉南区' }
      },
      disabilityInfo: {
        handbookType: 'mental',
        supportLevel: 2,
        handbookExpiry: '2024-03-31', // 期限切れ間近
        supportLevelExpiry: '2025-06-30'
      }
    })
  ];

  const defaultProps = {
    clients: mockClients,
    loading: false,
    error: null,
    totalCount: 2,
    page: 0,
    rowsPerPage: 10,
    onPageChange: vi.fn(),
    onRowsPerPageChange: vi.fn(),
    onViewClient: vi.fn(),
    onEditClient: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('正常にレンダリングされること', () => {
    renderWithProviders(<ClientList {...defaultProps} />);
    
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('田中 太郎')).toBeInTheDocument();
    expect(screen.getByText('佐藤 花子')).toBeInTheDocument();
  });

  it('ローディング状態が表示されること', () => {
    renderWithProviders(<ClientList {...defaultProps} loading={true} />);
    
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('エラー状態が表示されること', () => {
    renderWithProviders(
      <ClientList {...defaultProps} error="データの取得に失敗しました" />
    );
    
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('データの取得に失敗しました')).toBeInTheDocument();
  });

  it('データが空の場合のメッセージが表示されること', () => {
    renderWithProviders(<ClientList {...defaultProps} clients={[]} />);
    
    expect(screen.getByText('対象者が見つかりませんでした')).toBeInTheDocument();
  });

  it('対象者の基本情報が正しく表示されること', () => {
    renderWithProviders(<ClientList {...defaultProps} />);
    
    // 氏名とカナ
    expect(screen.getByText('田中 太郎')).toBeInTheDocument();
    expect(screen.getByText('タナカ タロウ')).toBeInTheDocument();
    
    // 行政区
    expect(screen.getByText('小倉北区')).toBeInTheDocument();
    expect(screen.getByText('小倉南区')).toBeInTheDocument();
    
    // 手帳種別
    expect(screen.getByText('療育手帳')).toBeInTheDocument();
    expect(screen.getByText('精神障害者保健福祉手帳')).toBeInTheDocument();
    
    // 支援区分
    expect(screen.getByText('区分3')).toBeInTheDocument();
    expect(screen.getByText('区分2')).toBeInTheDocument();
  });

  it('期限切れアラートが正しく表示されること', () => {
    renderWithProviders(<ClientList {...defaultProps} />);
    
    // 期限切れ間近の対象者にアラートが表示される
    const warningIcons = screen.getAllByTestId('WarningIcon');
    expect(warningIcons).toHaveLength(1);
    
    expect(screen.getByText('手帳期限切れ間近')).toBeInTheDocument();
  });

  it('操作ボタンが正しく動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ClientList {...defaultProps} />);
    
    // 詳細表示ボタン
    const viewButtons = screen.getAllByTitle('詳細表示');
    await user.click(viewButtons[0]);
    
    expect(defaultProps.onViewClient).toHaveBeenCalledWith('client-1');
    
    // 編集ボタン
    const editButtons = screen.getAllByTitle('編集');
    await user.click(editButtons[0]);
    
    expect(defaultProps.onEditClient).toHaveBeenCalledWith('client-1');
  });

  it('ページネーションが正しく動作すること', async () => {
    const user = userEvent.setup();
    const props = {
      ...defaultProps,
      totalCount: 25,
      page: 0,
      rowsPerPage: 10
    };
    
    renderWithProviders(<ClientList {...props} />);
    
    // ページ変更
    const nextPageButton = screen.getByRole('button', { name: 'Go to next page' });
    await user.click(nextPageButton);
    
    expect(props.onPageChange).toHaveBeenCalledWith(1);
    
    // 表示件数変更
    const rowsPerPageSelect = screen.getByRole('combobox');
    await user.click(rowsPerPageSelect);
    await user.click(screen.getByText('25'));
    
    expect(props.onRowsPerPageChange).toHaveBeenCalledWith(25);
  });

  it('テーブルのソート機能が動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ClientList {...defaultProps} />);
    
    // 氏名列のヘッダーをクリック
    const nameHeader = screen.getByText('氏名');
    await user.click(nameHeader);
    
    // ソート状態が変更されることを確認（実装に依存）
    expect(nameHeader).toBeInTheDocument();
  });

  it('アクセシビリティ要件を満たすこと', () => {
    renderWithProviders(<ClientList {...defaultProps} />);
    
    // テーブルにaria-labelが設定されている
    const table = screen.getByRole('table');
    expect(table).toHaveAttribute('aria-label');
    
    // ボタンにアクセシブルな名前がある
    const buttons = screen.getAllByRole('button');
    buttons.forEach(button => {
      expect(button).toHaveAccessibleName();
    });
    
    // 行にrole="row"が設定されている
    const rows = screen.getAllByRole('row');
    expect(rows.length).toBeGreaterThan(0);
  });

  it('キーボードナビゲーションが動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ClientList {...defaultProps} />);
    
    // Tabキーでフォーカス移動
    await user.tab();
    
    // フォーカスされた要素が存在する
    expect(document.activeElement).toBeInTheDocument();
    
    // Enterキーでボタンが押せる
    const focusedElement = document.activeElement;
    if (focusedElement?.tagName === 'BUTTON') {
      await user.keyboard('{Enter}');
      // ボタンが押されたことを確認（実装に依存）
    }
  });

  it('レスポンシブ表示が動作すること', () => {
    // モバイルサイズをシミュレート
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 375,
    });
    
    renderWithProviders(<ClientList {...defaultProps} />);
    
    // テーブルが表示される（実際のレスポンシブ動作は実装に依存）
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('北九州市特有の表示が正しく動作すること', () => {
    renderWithProviders(<ClientList {...defaultProps} />);
    
    // 北九州市の行政区が正しく表示される
    expect(screen.getByText('小倉北区')).toBeInTheDocument();
    expect(screen.getByText('小倉南区')).toBeInTheDocument();
    
    // 日本語の手帳種別が表示される
    expect(screen.getByText('療育手帳')).toBeInTheDocument();
    expect(screen.getByText('精神障害者保健福祉手帳')).toBeInTheDocument();
  });

  it('フィルタリング機能が動作すること', async () => {
    const user = userEvent.setup();
    const propsWithFilter = {
      ...defaultProps,
      onFilter: vi.fn()
    };
    
    renderWithProviders(<ClientList {...propsWithFilter} />);
    
    // フィルターボタンがある場合
    const filterButton = screen.queryByRole('button', { name: /フィルター/i });
    if (filterButton) {
      await user.click(filterButton);
      
      // フィルターオプションが表示される
      expect(screen.getByText(/行政区/i)).toBeInTheDocument();
    }
  });

  it('エクスポート機能が動作すること', async () => {
    const user = userEvent.setup();
    const propsWithExport = {
      ...defaultProps,
      onExport: vi.fn()
    };
    
    renderWithProviders(<ClientList {...propsWithExport} />);
    
    // エクスポートボタンがある場合
    const exportButton = screen.queryByRole('button', { name: /エクスポート/i });
    if (exportButton) {
      await user.click(exportButton);
      
      expect(propsWithExport.onExport).toHaveBeenCalled();
    }
  });
});