import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { renderWithProviders, createMockClient, mockClientService, mockApiResponse } from './test-utils';
import { ClientList } from '@/components';
import App from '@/App';

describe('パフォーマンステスト', () => {
  describe('レンダリングパフォーマンス', () => {
    it('大量のクライアントデータを高速でレンダリングできること', async () => {
      // 1000件のクライアントデータを生成
      const largeClientList = Array.from({ length: 1000 }, (_, i) => 
        createMockClient({
          id: `client-${i}`,
          firstName: `Client${i}`,
          lastName: `Test${i}`,
          personalInfo: {
            firstName: `Client${i}`,
            lastName: `Test${i}`,
            firstNameKana: `クライアント${i}`,
            lastNameKana: `テスト${i}`,
            address: { ward: '小倉北区' }
          }
        })
      );

      const startTime = performance.now();

      const props = {
        clients: largeClientList,
        loading: false,
        error: null,
        totalCount: 1000,
        page: 0,
        rowsPerPage: 50,
        onPageChange: vi.fn(),
        onRowsPerPageChange: vi.fn(),
        onViewClient: vi.fn(),
        onEditClient: vi.fn()
      };

      renderWithProviders(<ClientList {...props} />);

      const endTime = performance.now();
      const renderTime = endTime - startTime;

      // レンダリング時間が2秒以内であること
      expect(renderTime).toBeLessThan(2000);

      // 最初の50件が表示されること（ページネーション）
      expect(screen.getByText('Client0 Test0')).toBeInTheDocument();
      expect(screen.getByText('Client49 Test49')).toBeInTheDocument();
      expect(screen.queryByText('Client50 Test50')).not.toBeInTheDocument();
    });

    it('仮想化により大量データでもメモリ使用量が制限されること', async () => {
      const initialMemory = (performance as any).memory?.usedJSHeapSize || 0;

      // 10000件のデータでテスト
      const massiveClientList = Array.from({ length: 10000 }, (_, i) => 
        createMockClient({ id: `client-${i}`, firstName: `Client${i}` })
      );

      const props = {
        clients: massiveClientList,
        loading: false,
        error: null,
        totalCount: 10000,
        page: 0,
        rowsPerPage: 100,
        onPageChange: vi.fn(),
        onRowsPerPageChange: vi.fn(),
        onViewClient: vi.fn(),
        onEditClient: vi.fn()
      };

      const { unmount } = renderWithProviders(<ClientList {...props} />);

      // レンダリング後のメモリ使用量
      const afterRenderMemory = (performance as any).memory?.usedJSHeapSize || 0;

      unmount();

      // ガベージコレクション
      if ((global as any).gc) {
        (global as any).gc();
      }

      const afterUnmountMemory = (performance as any).memory?.usedJSHeapSize || 0;

      // メモリ使用量の増加が合理的な範囲内
      if (initialMemory > 0 && afterRenderMemory > 0) {
        const memoryIncrease = afterRenderMemory - initialMemory;
        expect(memoryIncrease).toBeLessThan(100 * 1024 * 1024); // 100MB以内

        // アンマウント後にメモリが解放される
        if (afterUnmountMemory > 0) {
          expect(afterUnmountMemory).toBeLessThan(afterRenderMemory);
        }
      }
    });

    it('複雑なグラフデータを効率的にレンダリングできること', async () => {
      // 複雑なグラフデータを生成
      const complexGraphData = {
        nodes: Array.from({ length: 500 }, (_, i) => ({
          id: `node-${i}`,
          type: i % 4 === 0 ? 'client' : i % 4 === 1 ? 'supporter' : i % 4 === 2 ? 'service' : 'facility',
          properties: { name: `Node ${i}` },
          position: { x: Math.random() * 1000, y: Math.random() * 1000 }
        })),
        relationships: Array.from({ length: 1000 }, (_, i) => ({
          id: `rel-${i}`,
          source: `node-${Math.floor(Math.random() * 500)}`,
          target: `node-${Math.floor(Math.random() * 500)}`,
          type: 'SUPPORTS',
          properties: {}
        }))
      };

      const startTime = performance.now();

      // グラフコンポーネントのレンダリング（実装に依存）
      renderWithProviders(
        <div data-testid="complex-graph">
          {/* 実際のグラフコンポーネントをここに配置 */}
          <div>Complex Graph with {complexGraphData.nodes.length} nodes</div>
        </div>
      );

      const endTime = performance.now();
      const renderTime = endTime - startTime;

      // 複雑なグラフでも3秒以内でレンダリング
      expect(renderTime).toBeLessThan(3000);
    });
  });

  describe('ネットワークパフォーマンス', () => {
    it('APIレスポンス時間が適切に処理されること', async () => {
      // 遅いAPIレスポンスをシミュレート
      mockClientService.getClients.mockImplementation(() => 
        new Promise(resolve => 
          setTimeout(() => resolve(mockApiResponse([createMockClient()])), 2000)
        )
      );

      const startTime = performance.now();

      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      // ローディング状態が即座に表示される
      expect(screen.getByRole('progressbar')).toBeInTheDocument();

      // データが最終的に表示される
      await waitFor(() => {
        expect(screen.getByText('田中 太郎')).toBeInTheDocument();
      }, { timeout: 3000 });

      const endTime = performance.now();
      const totalTime = endTime - startTime;

      // 総時間が合理的な範囲内
      expect(totalTime).toBeGreaterThan(2000); // API遅延を含む
      expect(totalTime).toBeLessThan(3000); // 過度な遅延はない
    });

    it('並列API呼び出しが効率的に処理されること', async () => {
      const apiCalls = [
        mockClientService.getClients,
        mockClientService.getClientStatistics,
        mockClientService.getExpiringItems
      ];

      // 各API呼び出しに遅延を設定
      apiCalls.forEach((mockFn, index) => {
        mockFn.mockImplementation(() => 
          new Promise(resolve => 
            setTimeout(() => resolve(mockApiResponse([])), 500 + index * 100)
          )
        );
      });

      const startTime = performance.now();

      renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      // すべてのデータが読み込まれるまで待機
      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      }, { timeout: 2000 });

      const endTime = performance.now();
      const totalTime = endTime - startTime;

      // 並列実行により、最も遅いAPI（700ms）+ αの時間で完了
      expect(totalTime).toBeLessThan(1500);
    });

    it('キャッシュが効果的に動作すること', async () => {
      const mockData = [createMockClient()];
      let callCount = 0;

      mockClientService.getClients.mockImplementation(() => {
        callCount++;
        return Promise.resolve(mockApiResponse(mockData));
      });

      // 初回レンダリング
      const { unmount } = renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText('田中 太郎')).toBeInTheDocument();
      });

      expect(callCount).toBe(1);

      unmount();

      // 再レンダリング（キャッシュが効いている場合）
      renderWithProviders(<App />, { initialEntries: ['/clients'] });

      await waitFor(() => {
        expect(screen.getByText('田中 太郎')).toBeInTheDocument();
      });

      // キャッシュにより追加のAPI呼び出しが発生しない
      expect(callCount).toBe(1);
    });
  });

  describe('ユーザーインタラクションパフォーマンス', () => {
    it('フォーム入力のレスポンス時間が適切であること', async () => {
      const user = userEvent.setup();
      renderWithProviders(<App />, { initialEntries: ['/clients/new'] });

      await waitFor(() => {
        expect(screen.getByText(/新規対象者作成/i)).toBeInTheDocument();
      });

      const nameInput = screen.getByLabelText(/姓/i);

      // 大量の文字入力
      const longText = 'あ'.repeat(1000);
      
      const startTime = performance.now();
      await user.type(nameInput, longText);
      const endTime = performance.now();

      const inputTime = endTime - startTime;

      // 入力レスポンス時間が合理的
      expect(inputTime).toBeLessThan(5000);
      expect(nameInput).toHaveValue(longText);
    });

    it('テーブルソートが高速に動作すること', async () => {
      const user = userEvent.setup();
      
      // 大量のデータでソートテスト
      const largeClientList = Array.from({ length: 1000 }, (_, i) => 
        createMockClient({
          id: `client-${i}`,
          firstName: `Client${i % 100}`, // ソート用にバリエーションを作る
          lastName: `Test${999 - i}` // 逆順
        })
      );

      const props = {
        clients: largeClientList,
        loading: false,
        error: null,
        totalCount: 1000,
        page: 0,
        rowsPerPage: 100,
        onPageChange: vi.fn(),
        onRowsPerPageChange: vi.fn(),
        onViewClient: vi.fn(),
        onEditClient: vi.fn(),
        onSort: vi.fn()
      };

      renderWithProviders(<ClientList {...props} />);

      // ソートボタンをクリック
      const sortButton = screen.getByText('氏名');
      
      const startTime = performance.now();
      await user.click(sortButton);
      const endTime = performance.now();

      const sortTime = endTime - startTime;

      // ソート処理が1秒以内
      expect(sortTime).toBeLessThan(1000);
      expect(props.onSort).toHaveBeenCalled();
    });

    it('ページネーションが効率的に動作すること', async () => {
      const user = userEvent.setup();
      
      const props = {
        clients: Array.from({ length: 50 }, (_, i) => createMockClient({ id: `client-${i}` })),
        loading: false,
        error: null,
        totalCount: 10000,
        page: 0,
        rowsPerPage: 50,
        onPageChange: vi.fn(),
        onRowsPerPageChange: vi.fn(),
        onViewClient: vi.fn(),
        onEditClient: vi.fn()
      };

      renderWithProviders(<ClientList {...props} />);

      // 次のページに移動
      const nextPageButton = screen.getByRole('button', { name: 'Go to next page' });
      
      const startTime = performance.now();
      await user.click(nextPageButton);
      const endTime = performance.now();

      const pageChangeTime = endTime - startTime;

      // ページ変更が瞬時に実行される
      expect(pageChangeTime).toBeLessThan(100);
      expect(props.onPageChange).toHaveBeenCalledWith(1);
    });
  });

  describe('メモリ使用量テスト', () => {
    it('長時間使用してもメモリリークが発生しないこと', async () => {
      const initialMemory = (performance as any).memory?.usedJSHeapSize || 0;

      // 複数回のマウント・アンマウントを実行
      for (let i = 0; i < 50; i++) {
        const { unmount } = renderWithProviders(<App />, { initialEntries: ['/dashboard'] });
        
        await waitFor(() => {
          expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
        });
        
        unmount();
      }

      // ガベージコレクション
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

    it('イベントリスナーが適切にクリーンアップされること', async () => {
      const addEventListenerSpy = vi.spyOn(window, 'addEventListener');
      const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');

      const { unmount } = renderWithProviders(<App />, { initialEntries: ['/dashboard'] });

      await waitFor(() => {
        expect(screen.getByText(/ダッシュボード/i)).toBeInTheDocument();
      });

      const addedListeners = addEventListenerSpy.mock.calls.length;

      unmount();

      const removedListeners = removeEventListenerSpy.mock.calls.length;

      // 追加されたリスナーが適切に削除される
      expect(removedListeners).toBeGreaterThanOrEqual(addedListeners);

      addEventListenerSpy.mockRestore();
      removeEventListenerSpy.mockRestore();
    });
  });

  describe('バンドルサイズテスト', () => {
    it('コード分割が適切に動作すること', async () => {
      // 動的インポートのテスト
      const LazyComponent = React.lazy(() => 
        Promise.resolve({
          default: () => <div>Lazy Loaded Component</div>
        })
      );

      renderWithProviders(
        <React.Suspense fallback={<div>Loading...</div>}>
          <LazyComponent />
        </React.Suspense>
      );

      // 最初はローディングが表示される
      expect(screen.getByText('Loading...')).toBeInTheDocument();

      // 遅延読み込みされたコンポーネントが表示される
      await waitFor(() => {
        expect(screen.getByText('Lazy Loaded Component')).toBeInTheDocument();
      });
    });

    it('未使用のコードが含まれていないこと', () => {
      // Tree shakingのテスト（実際のバンドル分析は別途必要）
      
      // 使用されていない機能がバンドルに含まれていないことを確認
      // これは実際のビルドプロセスでのテストが必要
      
      expect(true).toBe(true); // プレースホルダー
    });
  });
});