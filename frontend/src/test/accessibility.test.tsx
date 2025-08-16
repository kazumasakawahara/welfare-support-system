import React from 'react';
import { screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderWithProviders, mockAuthService, mockClientService, createMockUser, createMockClient, mockApiResponse } from './test-utils';
import App from '@/App';

// Mock services
vi.mock('@/services/authService', () => ({ default: mockAuthService }));
vi.mock('@/services/clientService', () => ({ default: mockClientService }));

describe('アクセシビリティテスト', () => {
  const mockUser = createMockUser();
  const mockClients = [createMockClient()];

  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthService.isAuthenticated.mockReturnValue(true);
    mockAuthService.getCurrentUser.mockResolvedValue(mockApiResponse(mockUser));
    mockClientService.getClients.mockResolvedValue(mockApiResponse(mockClients));
  });

  describe('キーボードナビゲーション', () => {
    it('Tabキーでフォーカス移動ができること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      // 最初の要素にフォーカス
      await user.tab();
      
      // フォーカスが移動することを確認
      const focusedElement = document.activeElement;
      expect(focusedElement).toBeInTheDocument();
      
      // 複数回Tabを押してフォーカス移動
      await user.tab();
      await user.tab();
      
      // フォーカスが変わることを確認
      expect(document.activeElement).not.toBe(focusedElement);
    });

    it('Shift+Tabで逆方向にフォーカス移動ができること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      // 前方にフォーカス移動
      await user.tab();
      await user.tab();
      const secondElement = document.activeElement;
      
      // 後方にフォーカス移動
      await user.tab({ shift: true });
      
      expect(document.activeElement).not.toBe(secondElement);
    });

    it('Enterキーでボタンが押せること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      const createButton = screen.getByRole('button', { name: /新規作成/i });
      createButton.focus();
      
      await user.keyboard('{Enter}');
      
      // ボタンが押されたことを確認（実際の動作は実装に依存）
    });

    it('Spaceキーでボタンが押せること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      const createButton = screen.getByRole('button', { name: /新規作成/i });
      createButton.focus();
      
      await user.keyboard(' ');
      
      // ボタンが押されたことを確認
    });

    it('矢印キーでメニューナビゲーションができること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/'] });

      // メニューボタンにフォーカス
      const menuButton = screen.getByRole('button', { name: /メニュー/i });
      menuButton.focus();
      
      await user.keyboard('{Enter}');
      
      // メニューが開いたら矢印キーでナビゲーション
      await user.keyboard('{ArrowDown}');
      await user.keyboard('{ArrowUp}');
    });
  });

  describe('スクリーンリーダー対応', () => {
    it('適切なaria-labelが設定されていること', () => {
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      // テーブルにaria-labelが設定されている
      const table = screen.getByRole('table');
      expect(table).toHaveAttribute('aria-label');
      
      // ボタンにaria-labelが設定されている
      const buttons = screen.getAllByRole('button');
      buttons.forEach(button => {
        expect(button).toHaveAccessibleName();
      });
    });

    it('フォーム要素にラベルが関連付けられていること', () => {
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      // 入力フィールドにラベルが関連付けられている
      const inputs = screen.getAllByRole('textbox');
      inputs.forEach(input => {
        expect(input).toHaveAccessibleName();
      });
      
      // セレクトボックスにラベルが関連付けられている
      const selects = screen.getAllByRole('combobox');
      selects.forEach(select => {
        expect(select).toHaveAccessibleName();
      });
    });

    it('エラーメッセージがaria-describedbyで関連付けられていること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      // バリデーションエラーを発生させる
      const submitButton = screen.getByRole('button', { name: /作成/i });
      await user.click(submitButton);

      // エラーメッセージが表示される
      const errorMessages = screen.getAllByRole('alert');
      expect(errorMessages.length).toBeGreaterThan(0);
      
      // 入力フィールドがエラーメッセージと関連付けられている
      const inputs = screen.getAllByRole('textbox');
      inputs.forEach(input => {
        if (input.getAttribute('aria-invalid') === 'true') {
          expect(input).toHaveAttribute('aria-describedby');
        }
      });
    });

    it('ライブリージョンが適切に設定されていること', async () => {
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      // ステータスメッセージ用のライブリージョン
      const statusRegion = screen.getByRole('status');
      expect(statusRegion).toBeInTheDocument();
      
      // アラート用のライブリージョン
      const alertRegions = screen.getAllByRole('alert');
      expect(alertRegions).toBeDefined();
    });

    it('見出し構造が適切であること', () => {
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      // h1が存在する
      const h1 = screen.getByRole('heading', { level: 1 });
      expect(h1).toBeInTheDocument();
      
      // 見出しレベルが適切に構造化されている
      const headings = screen.getAllByRole('heading');
      const levels = headings.map(h => parseInt(h.tagName.charAt(1)));
      
      // h1から始まって順序が適切であることを確認
      expect(levels[0]).toBe(1);
      for (let i = 1; i < levels.length; i++) {
        expect(levels[i] - levels[i-1]).toBeLessThanOrEqual(1);
      }
    });
  });

  describe('色とコントラスト', () => {
    it('フォーカス表示が視覚的に明確であること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      const button = screen.getByRole('button', { name: /新規作成/i });
      
      // フォーカス前のスタイル
      const beforeFocus = window.getComputedStyle(button);
      
      // フォーカス
      await user.tab();
      button.focus();
      
      // フォーカス後のスタイル
      const afterFocus = window.getComputedStyle(button);
      
      // フォーカス表示が変わることを確認
      expect(beforeFocus.outline).not.toBe(afterFocus.outline);
    });

    it('エラー状態が色以外でも識別できること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      // バリデーションエラーを発生させる
      const submitButton = screen.getByRole('button', { name: /作成/i });
      await user.click(submitButton);

      // エラー状態の入力フィールド
      const errorInputs = screen.getAllByRole('textbox', { invalid: true });
      
      errorInputs.forEach(input => {
        // aria-invalid属性が設定されている
        expect(input).toHaveAttribute('aria-invalid', 'true');
        
        // エラーアイコンまたはテキストが存在する
        const errorIndicator = input.parentElement?.querySelector('[data-testid="error-icon"]') ||
                              input.parentElement?.querySelector('.error-text');
        expect(errorIndicator).toBeInTheDocument();
      });
    });
  });

  describe('レスポンシブアクセシビリティ', () => {
    it('モバイルサイズでもタッチターゲットが適切なサイズであること', () => {
      // モバイルサイズをシミュレート
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375,
      });
      
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      const buttons = screen.getAllByRole('button');
      
      buttons.forEach(button => {
        const rect = button.getBoundingClientRect();
        // タッチターゲットが44px以上であることを確認
        expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(44);
      });
    });

    it('ズーム200%でも操作可能であること', () => {
      // ズーム200%をシミュレート
      Object.defineProperty(window, 'devicePixelRatio', {
        writable: true,
        configurable: true,
        value: 2,
      });
      
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      // 重要な要素が表示されている
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /新規作成/i })).toBeInTheDocument();
      
      // テキストが切り取られていない（実際の実装に依存）
    });
  });

  describe('動的コンテンツのアクセシビリティ', () => {
    it('動的に追加されるコンテンツがスクリーンリーダーに通知されること', async () => {
      const user = userEvent.setup();
      
      // 成功メッセージをモック
      mockClientService.createClient.mockResolvedValue(mockApiResponse(createMockClient()));
      
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      // フォーム送信
      const submitButton = screen.getByRole('button', { name: /作成/i });
      await user.click(submitButton);

      // 成功メッセージがライブリージョンに表示される
      const successMessage = await screen.findByRole('alert');
      expect(successMessage).toHaveTextContent(/正常に作成されました/i);
    });

    it('ローディング状態がスクリーンリーダーに通知されること', () => {
      mockClientService.getClients.mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve(mockApiResponse(mockClients)), 1000))
      );
      
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      // ローディング状態が通知される
      const loadingIndicator = screen.getByRole('status');
      expect(loadingIndicator).toHaveAttribute('aria-live', 'polite');
      expect(loadingIndicator).toHaveTextContent(/読み込み中/i);
    });
  });

  describe('北九州市特有のアクセシビリティ', () => {
    it('行政区選択が適切にラベル付けされていること', () => {
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      const districtSelect = screen.getByLabelText(/行政区/i);
      expect(districtSelect).toBeInTheDocument();
      
      // 北九州市の各区がオプションとして存在する
      fireEvent.click(districtSelect);
      
      expect(screen.getByText('門司区')).toBeInTheDocument();
      expect(screen.getByText('小倉北区')).toBeInTheDocument();
      expect(screen.getByText('小倉南区')).toBeInTheDocument();
      expect(screen.getByText('若松区')).toBeInTheDocument();
      expect(screen.getByText('八幡東区')).toBeInTheDocument();
      expect(screen.getByText('八幡西区')).toBeInTheDocument();
      expect(screen.getByText('戸畑区')).toBeInTheDocument();
    });

    it('障害者手帳情報の入力が適切にサポートされていること', () => {
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      // 手帳種別選択
      const handbookTypeSelect = screen.getByLabelText(/手帳種別/i);
      expect(handbookTypeSelect).toBeInTheDocument();
      expect(handbookTypeSelect).toHaveAttribute('aria-required', 'true');
      
      // 等級入力
      const gradeInput = screen.getByLabelText(/等級/i);
      expect(gradeInput).toBeInTheDocument();
      expect(gradeInput).toHaveAttribute('aria-describedby');
      
      // 有効期限入力
      const expiryInput = screen.getByLabelText(/有効期限/i);
      expect(expiryInput).toBeInTheDocument();
      expect(expiryInput).toHaveAttribute('aria-describedby');
    });
  });

  describe('エラー状態のアクセシビリティ', () => {
    it('ネットワークエラーが適切に通知されること', async () => {
      mockClientService.getClients.mockRejectedValue(new Error('ネットワークエラー'));
      
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      // エラーメッセージがアラートとして表示される
      const errorAlert = await screen.findByRole('alert');
      expect(errorAlert).toHaveTextContent(/ネットワークエラー/i);
      
      // 再試行ボタンが適切にラベル付けされている
      const retryButton = screen.getByRole('button', { name: /再試行/i });
      expect(retryButton).toBeInTheDocument();
    });

    it('フォームバリデーションエラーが適切に通知されること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      // 空のフォームで送信
      const submitButton = screen.getByRole('button', { name: /作成/i });
      await user.click(submitButton);

      // エラーメッセージが表示される
      const errorMessages = screen.getAllByRole('alert');
      expect(errorMessages.length).toBeGreaterThan(0);
      
      // 最初のエラーフィールドにフォーカスが移動する
      const firstErrorField = screen.getAllByRole('textbox', { invalid: true })[0];
      expect(firstErrorField).toHaveFocus();
    });
  });
});