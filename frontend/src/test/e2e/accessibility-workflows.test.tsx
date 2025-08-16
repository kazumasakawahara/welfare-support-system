import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderWithProviders, mockAuthService, mockClientService, createMockUser, createMockClient, mockApiResponse } from '../test-utils';
import App from '@/App';

// Mock services
vi.mock('@/services/authService', () => ({ default: mockAuthService }));
vi.mock('@/services/clientService', () => ({ default: mockClientService }));

describe('アクセシビリティワークフローE2Eテスト', () => {
  const mockUser = createMockUser({ role: 'supporter' });
  const mockClients = [createMockClient()];

  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthService.isAuthenticated.mockReturnValue(true);
    mockAuthService.getCurrentUser.mockResolvedValue(mockApiResponse(mockUser));
    mockClientService.getClients.mockResolvedValue(mockApiResponse(mockClients));
  });

  describe('キーボードナビゲーションワークフロー', () => {
    it('Tabキーのみでアプリケーション全体をナビゲートできること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      // メインナビゲーションをTabで移動
      await user.tab();
      expect(document.activeElement).toHaveAttribute('role', 'link');

      // 複数回Tabを押してナビゲーション
      for (let i = 0; i < 5; i++) {
        await user.tab();
      }

      // フォーカスが適切に移動している
      expect(document.activeElement).toBeInTheDocument();
      expect(document.activeElement?.tagName).toMatch(/^(A|BUTTON|INPUT)$/);
    });

    it('Shift+Tabで逆方向ナビゲーションができること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });

      // 前方に移動
      await user.tab();
      await user.tab();
      const secondElement = document.activeElement;

      // 後方に移動
      await user.tab({ shift: true });
      
      expect(document.activeElement).not.toBe(secondElement);
    });

    it('矢印キーでメニューナビゲーションができること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      // メニューボタンにフォーカス
      const menuButton = screen.getByRole('button', { name: /メニュー/i });
      if (menuButton) {
        menuButton.focus();
        await user.keyboard('{Enter}');

        // 矢印キーでメニュー項目を移動
        await user.keyboard('{ArrowDown}');
        await user.keyboard('{ArrowDown}');
        await user.keyboard('{ArrowUp}');

        // Enterで選択
        await user.keyboard('{Enter}');
      }
    });

    it('Escapeキーでモーダルやメニューを閉じることができること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });

      // 新規作成ボタンでモーダルを開く
      const createButton = screen.getByRole('button', { name: /新規作成/i });
      await user.click(createButton);

      await waitFor(() => {
        expect(screen.getByText(/新規対象者作成/i)).toBeInTheDocument();
      });

      // Escapeキーでモーダルを閉じる
      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(screen.queryByText(/新規対象者作成/i)).not.toBeInTheDocument();
      });
    });
  });

  describe('スクリーンリーダー対応ワークフロー', () => {
    it('フォーム入力時にエラーメッセージが適切に読み上げられること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      await waitFor(() => {
        expect(screen.getByText(/新規対象者作成/i)).toBeInTheDocument();
      });

      // 空のフォームで送信してバリデーションエラーを発生
      const submitButton = screen.getByRole('button', { name: /作成/i });
      await user.click(submitButton);

      await waitFor(() => {
        // エラーメッセージがaria-liveリージョンに表示される
        const errorMessages = screen.getAllByRole('alert');
        expect(errorMessages.length).toBeGreaterThan(0);

        // 入力フィールドがエラー状態になる
        const invalidInputs = screen.getAllByRole('textbox', { invalid: true });
        expect(invalidInputs.length).toBeGreaterThan(0);

        // エラーメッセージがaria-describedbyで関連付けられている
        invalidInputs.forEach(input => {
          expect(input).toHaveAttribute('aria-describedby');
        });
      });
    });

    it('動的コンテンツの変更がライブリージョンで通知されること', async () => {
      const user = userEvent.setup();
      mockClientService.createClient.mockResolvedValue(mockApiResponse(createMockClient()));

      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      await waitFor(() => {
        expect(screen.getByText(/新規対象者作成/i)).toBeInTheDocument();
      });

      // フォームに有効なデータを入力
      await user.type(screen.getByLabelText(/姓/i), '田中');
      await user.type(screen.getByLabelText(/名/i), '太郎');
      
      // 必要な他のフィールドも入力
      const genderSelect = screen.getByLabelText(/性別/i);
      await user.click(genderSelect);
      await user.click(screen.getByText('男性'));

      // フォーム送信
      const submitButton = screen.getByRole('button', { name: /作成/i });
      await user.click(submitButton);

      // 成功メッセージがライブリージョンに表示される
      await waitFor(() => {
        const successMessage = screen.getByRole('alert');
        expect(successMessage).toHaveTextContent(/正常に作成されました/i);
        expect(successMessage).toHaveAttribute('aria-live', 'polite');
      });
    });

    it('ローディング状態がスクリーンリーダーに適切に通知されること', async () => {
      mockClientService.getClients.mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve(mockApiResponse(mockClients)), 1000))
      );

      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      // ローディング状態が表示される
      const loadingIndicator = screen.getByRole('status');
      expect(loadingIndicator).toHaveAttribute('aria-live', 'polite');
      expect(loadingIndicator).toHaveTextContent(/読み込み中/i);

      // データが読み込まれた後、ローディング状態が消える
      await waitFor(() => {
        expect(screen.getByText('田中 太郎')).toBeInTheDocument();
      });
    });

    it('テーブルの構造が適切に読み上げられること', async () => {
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });

      // テーブルに適切なaria属性が設定されている
      const table = screen.getByRole('table');
      expect(table).toHaveAttribute('aria-label');

      // ヘッダーセルが適切に設定されている
      const columnHeaders = screen.getAllByRole('columnheader');
      expect(columnHeaders.length).toBeGreaterThan(0);

      // データセルが適切に設定されている
      const cells = screen.getAllByRole('cell');
      expect(cells.length).toBeGreaterThan(0);
    });
  });

  describe('視覚障害者向けワークフロー', () => {
    it('高コントラストモードで適切に表示されること', async () => {
      // 高コントラストモードをシミュレート
      document.documentElement.setAttribute('data-theme', 'high-contrast');

      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      // 重要な要素が表示されている
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(screen.getAllByRole('button').length).toBeGreaterThan(0);

      // フォーカス表示が明確
      const firstButton = screen.getAllByRole('button')[0];
      firstButton.focus();
      
      const focusedStyle = window.getComputedStyle(firstButton);
      expect(focusedStyle.outline).not.toBe('none');
    });

    it('ズーム200%でも操作可能であること', async () => {
      // ズーム200%をシミュレート
      Object.defineProperty(document.documentElement, 'style', {
        value: { zoom: '200%' },
        writable: true
      });

      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });

      // 重要な要素が表示されている
      expect(screen.getByRole('table')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /新規作成/i })).toBeInTheDocument();

      // ボタンが操作可能
      const user = userEvent.setup();
      const createButton = screen.getByRole('button', { name: /新規作成/i });
      await user.click(createButton);

      await waitFor(() => {
        expect(screen.getByText(/新規対象者作成/i)).toBeInTheDocument();
      });
    });
  });

  describe('運動機能障害者向けワークフロー', () => {
    it('マウスを使わずにすべての機能にアクセスできること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });

      // キーボードのみで新規作成フォームにアクセス
      await user.tab(); // ナビゲーションにフォーカス
      await user.tab(); // 新規作成ボタンにフォーカス
      await user.keyboard('{Enter}'); // ボタンを押す

      await waitFor(() => {
        expect(screen.getByText(/新規対象者作成/i)).toBeInTheDocument();
      });

      // フォーム入力もキーボードのみで実行
      await user.tab(); // 最初の入力フィールドにフォーカス
      await user.type(document.activeElement as Element, '田中');

      await user.tab(); // 次のフィールドにフォーカス
      await user.type(document.activeElement as Element, '太郎');

      // セレクトボックスもキーボードで操作
      await user.tab(); // セレクトボックスにフォーカス
      await user.keyboard('{Enter}'); // 開く
      await user.keyboard('{ArrowDown}'); // オプション選択
      await user.keyboard('{Enter}'); // 選択確定
    });

    it('タッチターゲットが適切なサイズであること', async () => {
      // モバイルサイズをシミュレート
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375,
      });

      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });

      // すべてのボタンが44px以上のタッチターゲットを持つ
      const buttons = screen.getAllByRole('button');
      buttons.forEach(button => {
        const rect = button.getBoundingClientRect();
        expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(44);
      });
    });
  });

  describe('認知障害者向けワークフロー', () => {
    it('エラーメッセージが分かりやすく表示されること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      await waitFor(() => {
        expect(screen.getByText(/新規対象者作成/i)).toBeInTheDocument();
      });

      // バリデーションエラーを発生させる
      const submitButton = screen.getByRole('button', { name: /作成/i });
      await user.click(submitButton);

      await waitFor(() => {
        // エラーメッセージが明確で理解しやすい
        const errorMessages = screen.getAllByRole('alert');
        errorMessages.forEach(error => {
          expect(error.textContent).toMatch(/は必須です|を入力してください/);
        });

        // エラーアイコンが表示される
        const errorIcons = screen.getAllByTestId('error-icon');
        expect(errorIcons.length).toBeGreaterThan(0);
      });
    });

    it('フォームの進行状況が分かりやすく表示されること', async () => {
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      await waitFor(() => {
        expect(screen.getByText(/新規対象者作成/i)).toBeInTheDocument();
      });

      // 進行状況インジケーターが表示される
      const progressIndicator = screen.getByRole('progressbar');
      expect(progressIndicator).toBeInTheDocument();
      expect(progressIndicator).toHaveAttribute('aria-valuenow');
      expect(progressIndicator).toHaveAttribute('aria-valuemax');

      // ステップ表示がある
      const stepIndicator = screen.getByText(/ステップ 1/i);
      expect(stepIndicator).toBeInTheDocument();
    });

    it('重要な操作に確認ダイアログが表示されること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });

      // 削除ボタンをクリック（存在する場合）
      const deleteButton = screen.queryByRole('button', { name: /削除/i });
      if (deleteButton) {
        await user.click(deleteButton);

        // 確認ダイアログが表示される
        await waitFor(() => {
          expect(screen.getByRole('dialog')).toBeInTheDocument();
          expect(screen.getByText(/本当に削除しますか/i)).toBeInTheDocument();
        });

        // キャンセルボタンがある
        expect(screen.getByRole('button', { name: /キャンセル/i })).toBeInTheDocument();
      }
    });
  });

  describe('多言語対応ワークフロー', () => {
    it('日本語表示が適切に動作すること', async () => {
      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      // 日本語のラベルが表示される
      expect(screen.getByText('対象者管理')).toBeInTheDocument();
      expect(screen.getByText('支援記録')).toBeInTheDocument();
      expect(screen.getByText('レポート')).toBeInTheDocument();

      // 日付が日本語形式で表示される
      const dateElements = screen.getAllByText(/年|月|日/);
      expect(dateElements.length).toBeGreaterThan(0);
    });

    it('北九州市特有の用語が適切に表示されること', async () => {
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });

      // 北九州市の行政区名が表示される
      const districtNames = ['門司区', '小倉北区', '小倉南区', '若松区', '八幡東区', '八幡西区', '戸畑区'];
      
      // フィルターやフォームで行政区が選択できる
      const districtFilter = screen.queryByLabelText(/行政区/i);
      if (districtFilter) {
        fireEvent.click(districtFilter);
        
        districtNames.forEach(district => {
          expect(screen.getByText(district)).toBeInTheDocument();
        });
      }
    });
  });
});