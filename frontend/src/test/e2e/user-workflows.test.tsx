import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderWithProviders, mockAuthService, mockClientService, mockRecordService, mockGraphService, createMockUser, createMockClient, createMockSupportRecord, mockApiResponse } from '../test-utils';
import App from '@/App';

// Mock all services
vi.mock('@/services/authService', () => ({ default: mockAuthService }));
vi.mock('@/services/clientService', () => ({ default: mockClientService }));
vi.mock('@/services/recordService', () => ({ default: mockRecordService }));
vi.mock('@/services/graphService', () => ({ default: mockGraphService }));

describe('ユーザーワークフローE2Eテスト', () => {
  const mockUser = createMockUser({
    role: 'supporter',
    districtId: 'kitakyushu-kokura-kita'
  });

  const mockClients = [
    createMockClient({
      id: 'client-1',
      firstName: '太郎',
      lastName: '田中',
      districtId: 'kitakyushu-kokura-kita'
    }),
    createMockClient({
      id: 'client-2',
      firstName: '花子',
      lastName: '佐藤',
      districtId: 'kitakyushu-kokura-kita'
    })
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    
    // デフォルトのモック設定
    mockAuthService.isAuthenticated.mockReturnValue(true);
    mockAuthService.getCurrentUser.mockResolvedValue(mockApiResponse(mockUser));
    mockClientService.getClients.mockResolvedValue(mockApiResponse(mockClients));
    mockRecordService.getRecords.mockResolvedValue(mockApiResponse([]));
  });

  describe('ログインから対象者管理まで', () => {
    it('ログイン → ダッシュボード → 対象者一覧 → 対象者詳細の流れが動作すること', async () => {
      const user = userEvent.setup();
      
      // 未認証状態から開始
      mockAuthService.isAuthenticated.mockReturnValue(false);
      
      renderWithProviders(<App />);
      
      // ログイン画面が表示される
      expect(screen.getByText(/ログイン/i)).toBeInTheDocument();
      
      // ログイン実行
      mockAuthService.login.mockResolvedValue(mockApiResponse({
        token: 'mock-token',
        user: mockUser
      }));
      
      await user.type(screen.getByLabelText(/ユーザー名/i), 'testuser');
      await user.type(screen.getByLabelText(/パスワード/i), 'password123');
      await user.click(screen.getByRole('button', { name: /ログイン/i }));
      
      // ログイン後、認証状態を更新
      mockAuthService.isAuthenticated.mockReturnValue(true);
      
      // ダッシュボードが表示される
      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });
      
      // 対象者一覧へナビゲート
      const clientsNavLink = screen.getByRole('link', { name: /対象者管理/i });
      await user.click(clientsNavLink);
      
      // 対象者一覧が表示される
      await waitFor(() => {
        expect(screen.getByText('田中 太郎')).toBeInTheDocument();
        expect(screen.getByText('佐藤 花子')).toBeInTheDocument();
      });
      
      // 対象者詳細へ
      mockClientService.getClient.mockResolvedValue(mockApiResponse(mockClients[0]));
      
      const clientRow = screen.getByText('田中 太郎').closest('tr');
      const viewButton = clientRow?.querySelector('[aria-label="詳細を表示"]');
      await user.click(viewButton!);
      
      // 対象者詳細が表示される
      await waitFor(() => {
        expect(screen.getByText(/対象者詳細/i)).toBeInTheDocument();
        expect(screen.getByText('田中 太郎')).toBeInTheDocument();
      });
    });
  });

  describe('対象者管理ワークフロー', () => {
    beforeEach(() => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
    });

    it('新規対象者作成から支援記録追加までの流れが動作すること', async () => {
      const user = userEvent.setup();
      
      renderWithProviders(<App />, { initialEntries: ['/clients'] });
      
      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });
      
      // 新規作成ボタンをクリック
      const createButton = screen.getByRole('button', { name: /新規作成/i });
      await user.click(createButton);
      
      // 新規作成フォームが表示される
      await waitFor(() => {
        expect(screen.getByText(/新規対象者作成/i)).toBeInTheDocument();
      });
      
      // フォーム入力
      await user.type(screen.getByLabelText(/姓/i), '山田');
      await user.type(screen.getByLabelText(/名/i), '次郎');
      await user.type(screen.getByLabelText(/姓（カナ）/i), 'ヤマダ');
      await user.type(screen.getByLabelText(/名（カナ）/i), 'ジロウ');
      
      // 生年月日入力
      const birthDateInput = screen.getByLabelText(/生年月日/i);
      await user.type(birthDateInput, '1990-05-15');
      
      // 性別選択
      const genderSelect = screen.getByLabelText(/性別/i);
      await user.click(genderSelect);
      await user.click(screen.getByText('男性'));
      
      // 住所入力
      await user.type(screen.getByLabelText(/住所/i), '福岡県北九州市小倉北区');
      
      // 電話番号入力
      await user.type(screen.getByLabelText(/電話番号/i), '093-123-4567');
      
      // 行政区選択
      const districtSelect = screen.getByLabelText(/行政区/i);
      await user.click(districtSelect);
      await user.click(screen.getByText('小倉北区'));
      
      // 障害者手帳情報
      const handbookTypeSelect = screen.getByLabelText(/手帳種別/i);
      await user.click(handbookTypeSelect);
      await user.click(screen.getByText('療育手帳'));
      
      await user.type(screen.getByLabelText(/等級/i), 'B1');
      
      // 支援区分
      const supportLevelSelect = screen.getByLabelText(/支援区分/i);
      await user.click(supportLevelSelect);
      await user.click(screen.getByText('区分3'));
      
      // 作成実行
      const newClient = createMockClient({
        id: 'new-client',
        firstName: '次郎',
        lastName: '山田'
      });
      
      mockClientService.createClient.mockResolvedValue(mockApiResponse(newClient));
      
      const submitButton = screen.getByRole('button', { name: /作成/i });
      await user.click(submitButton);
      
      // 作成成功後、詳細画面に遷移
      await waitFor(() => {
        expect(screen.getByText(/対象者が正常に作成されました/i)).toBeInTheDocument();
      });
      
      // 支援記録追加
      const addRecordButton = screen.getByRole('button', { name: /記録追加/i });
      await user.click(addRecordButton);
      
      // 記録作成フォーム
      await waitFor(() => {
        expect(screen.getByText(/支援記録作成/i)).toBeInTheDocument();
      });
      
      await user.type(screen.getByLabelText(/タイトル/i), '初回面談');
      await user.type(screen.getByLabelText(/内容/i), '初回面談を実施しました。');
      
      const recordTypeSelect = screen.getByLabelText(/記録種別/i);
      await user.click(recordTypeSelect);
      await user.click(screen.getByText('一般'));
      
      // タグ追加
      const tagInput = screen.getByLabelText(/タグ/i);
      await user.type(tagInput, '面談{enter}');
      await user.type(tagInput, '初回{enter}');
      
      // 記録作成実行
      const newRecord = createMockSupportRecord({
        title: '初回面談',
        content: '初回面談を実施しました。',
        tags: ['面談', '初回']
      });
      
      mockRecordService.createRecord.mockResolvedValue(mockApiResponse(newRecord));
      
      const createRecordButton = screen.getByRole('button', { name: /作成/i });
      await user.click(createRecordButton);
      
      // 記録作成成功
      await waitFor(() => {
        expect(screen.getByText(/記録が正常に作成されました/i)).toBeInTheDocument();
      });
    });
  });

  describe('支援体制グラフ管理ワークフロー', () => {
    beforeEach(() => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
    });

    it('対象者の支援体制グラフ表示から関係性編集までの流れが動作すること', async () => {
      const user = userEvent.setup();
      
      const mockGraphData = {
        nodes: [
          {
            id: 'client-1',
            type: 'client' as const,
            properties: { name: '田中太郎' },
            position: { x: 0, y: 0 }
          },
          {
            id: 'supporter-1',
            type: 'supporter' as const,
            properties: { name: '佐藤花子', role: '生活支援員' },
            position: { x: 100, y: 100 }
          }
        ],
        relationships: [
          {
            id: 'rel-1',
            source: 'supporter-1',
            target: 'client-1',
            type: 'SUPPORTS',
            properties: { since: '2023-01-01' }
          }
        ]
      };
      
      mockGraphService.getSupportNetwork.mockResolvedValue(mockApiResponse(mockGraphData));
      
      renderWithProviders(<App />, { initialEntries: ['/clients/client-1'] });
      
      // 対象者詳細画面が表示される
      await waitFor(() => {
        expect(screen.getByText(/対象者詳細/i)).toBeInTheDocument();
      });
      
      // グラフタブに切り替え
      const graphTab = screen.getByRole('tab', { name: /支援体制グラフ/i });
      await user.click(graphTab);
      
      // グラフが表示される
      await waitFor(() => {
        expect(screen.getByTestId('support-network-graph')).toBeInTheDocument();
      });
      
      // 編集モードに切り替え
      const editButton = screen.getByRole('button', { name: /編集モード/i });
      await user.click(editButton);
      
      // 編集モードが有効になる
      await waitFor(() => {
        expect(screen.getByText(/編集モード/i)).toBeInTheDocument();
      });
      
      // 新しい関係性を追加
      const addRelationshipButton = screen.getByRole('button', { name: /関係性追加/i });
      await user.click(addRelationshipButton);
      
      // 関係性追加フォーム
      await waitFor(() => {
        expect(screen.getByText(/関係性追加/i)).toBeInTheDocument();
      });
      
      // 関係性の詳細を入力
      const relationshipTypeSelect = screen.getByLabelText(/関係性タイプ/i);
      await user.click(relationshipTypeSelect);
      await user.click(screen.getByText('サービス利用'));
      
      // 保存
      mockGraphService.updateRelationship.mockResolvedValue(mockApiResponse({}));
      
      const saveButton = screen.getByRole('button', { name: /保存/i });
      await user.click(saveButton);
      
      // 保存成功
      await waitFor(() => {
        expect(screen.getByText(/関係性が正常に保存されました/i)).toBeInTheDocument();
      });
    });
  });

  describe('北九州市特有のワークフロー', () => {
    beforeEach(() => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
    });

    it('行政区別の対象者管理ワークフローが動作すること', async () => {
      const user = userEvent.setup();
      
      // 小倉北区の支援者としてログイン
      const kokurakitaUser = createMockUser({
        role: 'supporter',
        districtId: 'kitakyushu-kokura-kita'
      });
      
      mockAuthService.getCurrentUser.mockResolvedValue(mockApiResponse(kokurakitaUser));
      
      renderWithProviders(<App />, { initialEntries: ['/clients'] });
      
      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });
      
      // 行政区フィルターが自動的に小倉北区に設定されている
      const districtFilter = screen.getByDisplayValue('小倉北区');
      expect(districtFilter).toBeInTheDocument();
      
      // 他の区の対象者は表示されない
      expect(mockClientService.getClients).toHaveBeenCalledWith({
        districtId: 'kitakyushu-kokura-kita'
      });
      
      // 新規作成時も行政区が自動設定される
      const createButton = screen.getByRole('button', { name: /新規作成/i });
      await user.click(createButton);
      
      await waitFor(() => {
        const districtSelect = screen.getByDisplayValue('小倉北区');
        expect(districtSelect).toBeInTheDocument();
        expect(districtSelect).toBeDisabled(); // 変更不可
      });
    });

    it('有効期限管理ワークフローが動作すること', async () => {
      const user = userEvent.setup();
      
      // 期限切れ間近の対象者
      const expiringClient = createMockClient({
        id: 'expiring-client',
        firstName: '期限切れ',
        lastName: '太郎',
        handbookExpiry: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() // 30日後
      });
      
      mockClientService.getExpiringItems.mockResolvedValue(mockApiResponse([
        {
          clientId: 'expiring-client',
          clientName: '期限切れ 太郎',
          type: 'handbook',
          expiryDate: expiringClient.handbookExpiry,
          daysUntilExpiry: 30
        }
      ]));
      
      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });
      
      // ダッシュボードに期限切れアラートが表示される
      await waitFor(() => {
        expect(screen.getByText(/有効期限が近づいています/i)).toBeInTheDocument();
        expect(screen.getByText('期限切れ 太郎')).toBeInTheDocument();
      });
      
      // アラートをクリックして対象者詳細へ
      const alertItem = screen.getByText('期限切れ 太郎');
      await user.click(alertItem);
      
      // 対象者詳細画面で期限切れ情報が強調表示される
      await waitFor(() => {
        expect(screen.getByText(/手帳の有効期限: 30日後/i)).toBeInTheDocument();
      });
      
      // 更新手続きボタンが表示される
      const renewButton = screen.getByRole('button', { name: /更新手続き/i });
      expect(renewButton).toBeInTheDocument();
    });
  });

  describe('エラーハンドリングワークフロー', () => {
    beforeEach(() => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
    });

    it('ネットワークエラー時の復旧ワークフローが動作すること', async () => {
      const user = userEvent.setup();
      
      // 最初はエラー
      mockClientService.getClients.mockRejectedValue(new Error('ネットワークエラー'));
      
      renderWithProviders(<App />, { initialEntries: ['/clients'] });
      
      // エラー画面が表示される
      await waitFor(() => {
        expect(screen.getByText(/ネットワークエラー/i)).toBeInTheDocument();
      });
      
      // 再試行ボタンが表示される
      const retryButton = screen.getByRole('button', { name: /再試行/i });
      expect(retryButton).toBeInTheDocument();
      
      // 再試行で成功
      mockClientService.getClients.mockResolvedValue(mockApiResponse(mockClients));
      
      await user.click(retryButton);
      
      // データが正常に表示される
      await waitFor(() => {
        expect(screen.getByText('田中 太郎')).toBeInTheDocument();
      });
    });
  });
});