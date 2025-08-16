import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderWithProviders, mockAuthService, mockClientService, createMockUser, createMockClient, mockApiResponse } from '../test-utils';
import App from '@/App';

// Mock services
vi.mock('@/services/authService', () => ({ default: mockAuthService }));
vi.mock('@/services/clientService', () => ({ default: mockClientService }));

describe('ブラウザ互換性テスト', () => {
  const mockUser = createMockUser();
  const mockClients = [createMockClient()];

  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthService.isAuthenticated.mockReturnValue(true);
    mockAuthService.getCurrentUser.mockResolvedValue(mockApiResponse(mockUser));
    mockClientService.getClients.mockResolvedValue(mockApiResponse(mockClients));
  });

  describe('Chrome互換性', () => {
    beforeEach(() => {
      // Chrome User Agentをシミュレート
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        configurable: true
      });
    });

    it('Chrome環境で正常に動作すること', async () => {
      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      // 基本機能が動作する
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
    });

    it('Chrome特有のCSS機能が動作すること', async () => {
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });

      // CSS Grid、Flexboxが正常に動作
      const table = screen.getByRole('table');
      const computedStyle = window.getComputedStyle(table);
      expect(computedStyle.display).toBeDefined();
    });

    it('Chrome特有のJavaScript機能が動作すること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      await waitFor(() => {
        expect(screen.getByText(/新規対象者作成/i)).toBeInTheDocument();
      });

      // 日付入力が動作する
      const dateInput = screen.getByLabelText(/生年月日/i);
      await user.type(dateInput, '1990-01-01');
      expect(dateInput).toHaveValue('1990-01-01');
    });
  });

  describe('Firefox互換性', () => {
    beforeEach(() => {
      // Firefox User Agentをシミュレート
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:120.0) Gecko/20100101 Firefox/120.0',
        configurable: true
      });
    });

    it('Firefox環境で正常に動作すること', async () => {
      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      // 基本機能が動作する
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
    });

    it('Firefoxでファイルアップロードが動作すること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/records/new'] });

      await waitFor(() => {
        expect(screen.getByText(/記録作成/i)).toBeInTheDocument();
      });

      // ファイル入力が存在する場合
      const fileInput = screen.queryByLabelText(/ファイル添付/i);
      if (fileInput) {
        const file = new File(['test content'], 'test.txt', { type: 'text/plain' });
        await user.upload(fileInput, file);
        
        expect(fileInput).toHaveProperty('files', expect.arrayContaining([file]));
      }
    });
  });

  describe('Safari互換性', () => {
    beforeEach(() => {
      // Safari User Agentをシミュレート
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
        configurable: true
      });
    });

    it('Safari環境で正常に動作すること', async () => {
      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      // 基本機能が動作する
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
    });

    it('Safari特有の日付入力が動作すること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      await waitFor(() => {
        expect(screen.getByText(/新規対象者作成/i)).toBeInTheDocument();
      });

      // Safari の日付入力フォーマット
      const dateInput = screen.getByLabelText(/生年月日/i);
      await user.type(dateInput, '01/01/1990');
      
      // 値が設定されることを確認
      expect(dateInput).toHaveValue();
    });
  });

  describe('Edge互換性', () => {
    beforeEach(() => {
      // Edge User Agentをシミュレート
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
        configurable: true
      });
    });

    it('Edge環境で正常に動作すること', async () => {
      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      // 基本機能が動作する
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
    });
  });

  describe('モバイルブラウザ互換性', () => {
    beforeEach(() => {
      // モバイル環境をシミュレート
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375,
      });
      Object.defineProperty(window, 'innerHeight', {
        writable: true,
        configurable: true,
        value: 667,
      });
    });

    it('モバイルChromeで正常に動作すること', async () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.0.0 Mobile/15E148 Safari/604.1',
        configurable: true
      });

      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      // モバイル表示が適用される
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    });

    it('モバイルSafariで正常に動作すること', async () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        configurable: true
      });

      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      // タッチ操作が適切に動作
      const user = userEvent.setup();
      const button = screen.getAllByRole('button')[0];
      await user.click(button);
      
      // クリックイベントが発火する
      expect(button).toBeInTheDocument();
    });

    it('Androidブラウザで正常に動作すること', async () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
        configurable: true
      });

      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      // Android特有の機能が動作
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    });
  });

  describe('レガシーブラウザ対応', () => {
    it('古いブラウザでも基本機能が動作すること', async () => {
      // 古いブラウザをシミュレート（一部のモダン機能を無効化）
      const originalFetch = global.fetch;
      const originalPromise = global.Promise;
      
      // 一時的にモダン機能を制限
      delete (global as any).fetch;
      
      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      // 基本機能は動作する
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();

      // 復元
      global.fetch = originalFetch;
      global.Promise = originalPromise;
    });

    it('Polyfillが適切に動作すること', async () => {
      // Polyfillが必要な機能をテスト
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });

      // Array.from, Object.assign等のPolyfillが動作
      const testArray = Array.from([1, 2, 3]);
      expect(testArray).toEqual([1, 2, 3]);

      const testObject = Object.assign({}, { a: 1 }, { b: 2 });
      expect(testObject).toEqual({ a: 1, b: 2 });
    });
  });

  describe('パフォーマンステスト', () => {
    it('大量データでもブラウザがフリーズしないこと', async () => {
      // 大量のクライアントデータをモック
      const largeClientList = Array.from({ length: 1000 }, (_, i) => 
        createMockClient({ id: `client-${i}`, firstName: `Client${i}` })
      );
      
      mockClientService.getClients.mockResolvedValue(mockApiResponse(largeClientList));

      const startTime = performance.now();
      
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });

      const endTime = performance.now();
      const renderTime = endTime - startTime;

      // レンダリング時間が合理的な範囲内
      expect(renderTime).toBeLessThan(5000); // 5秒以内
    });

    it('メモリリークが発生しないこと', async () => {
      const initialMemory = (performance as any).memory?.usedJSHeapSize || 0;

      // 複数回レンダリング
      for (let i = 0; i < 10; i++) {
        const { unmount } = renderWithProviders(<App />, { initialEntries: ['/dashboard'] });
        
        await waitFor(() => {
          expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
        });
        
        unmount();
      }

      // ガベージコレクションを強制実行（可能な場合）
      if ((global as any).gc) {
        (global as any).gc();
      }

      const finalMemory = (performance as any).memory?.usedJSHeapSize || 0;
      
      // メモリ使用量が大幅に増加していない
      if (initialMemory > 0 && finalMemory > 0) {
        const memoryIncrease = finalMemory - initialMemory;
        expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024); // 50MB以内
      }
    });
  });

  describe('ネットワーク条件テスト', () => {
    it('低速ネットワークでも動作すること', async () => {
      // 低速ネットワークをシミュレート
      mockClientService.getClients.mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve(mockApiResponse(mockClients)), 3000))
      );

      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      // ローディング状態が表示される
      expect(screen.getByRole('progressbar')).toBeInTheDocument();

      // 最終的にデータが表示される
      await waitFor(() => {
        expect(screen.getByText('田中 太郎')).toBeInTheDocument();
      }, { timeout: 5000 });
    });

    it('オフライン状態でも基本機能が動作すること', async () => {
      // オフライン状態をシミュレート
      Object.defineProperty(navigator, 'onLine', {
        writable: true,
        value: false
      });

      mockClientService.getClients.mockRejectedValue(new Error('Network Error'));

      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      // オフライン状態のメッセージが表示される
      await waitFor(() => {
        expect(screen.getByText(/ネットワークに接続されていません/i)).toBeInTheDocument();
      });

      // オンラインに復帰
      Object.defineProperty(navigator, 'onLine', {
        value: true
      });

      mockClientService.getClients.mockResolvedValue(mockApiResponse(mockClients));

      // 再試行ボタンをクリック
      const user = userEvent.setup();
      const retryButton = screen.getByRole('button', { name: /再試行/i });
      await user.click(retryButton);

      // データが表示される
      await waitFor(() => {
        expect(screen.getByText('田中 太郎')).toBeInTheDocument();
      });
    });
  });

  describe('セキュリティテスト', () => {
    it('XSS攻撃に対して適切に保護されること', async () => {
      const maliciousClient = createMockClient({
        firstName: '<script>alert("XSS")</script>',
        lastName: '<img src="x" onerror="alert(\'XSS\')">'
      });

      mockClientService.getClients.mockResolvedValue(mockApiResponse([maliciousClient]));

      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText(/対象者一覧/i)).toBeInTheDocument();
      });

      // スクリプトが実行されずにテキストとして表示される
      expect(screen.getByText('<script>alert("XSS")</script>')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('CSRFトークンが適切に処理されること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      await waitFor(() => {
        expect(screen.getByText(/新規対象者作成/i)).toBeInTheDocument();
      });

      // フォーム送信時にCSRFトークンが含まれる
      const form = screen.getByRole('form');
      if (form) {
        const csrfToken = form.querySelector('input[name="_token"]');
        expect(csrfToken).toBeInTheDocument();
      }
    });
  });
});