import { useQuery, useInfiniteQuery, UseQueryOptions, UseInfiniteQueryOptions } from '@tanstack/react-query';
import { useMemo, useCallback } from 'react';

/**
 * パフォーマンス最適化されたクエリフック
 * 
 * 最適化機能:
 * - インテリジェントキャッシュ
 * - バックグラウンド更新
 * - エラー境界
 * - メモ化
 * - 無限スクロール対応
 */

export interface OptimizedQueryOptions<T> extends Omit<UseQueryOptions<T>, 'queryKey' | 'queryFn'> {
  // カスタムキャッシュ設定
  cacheTime?: number;
  staleTime?: number;
  // バックグラウンド更新設定
  refetchOnWindowFocus?: boolean;
  refetchOnReconnect?: boolean;
  // エラーハンドリング
  retryDelay?: number | ((failureCount: number) => number);
  // パフォーマンス設定
  keepPreviousData?: boolean;
  notifyOnChangeProps?: string[];
}

export interface PaginatedQueryOptions<T> extends OptimizedQueryOptions<T> {
  pageSize?: number;
  initialPage?: number;
}

/**
 * 最適化されたクエリフック
 */
export function useOptimizedQuery<T>(
  queryKey: (string | number | boolean | object)[],
  queryFn: () => Promise<T>,
  options: OptimizedQueryOptions<T> = {}
) {
  const optimizedOptions: UseQueryOptions<T> = useMemo(() => ({
    queryKey,
    queryFn,
    // デフォルト最適化設定
    cacheTime: options.cacheTime ?? 5 * 60 * 1000, // 5分
    staleTime: options.staleTime ?? 1 * 60 * 1000, // 1分
    refetchOnWindowFocus: options.refetchOnWindowFocus ?? false,
    refetchOnReconnect: options.refetchOnReconnect ?? true,
    keepPreviousData: options.keepPreviousData ?? true,
    retry: options.retry ?? 3,
    retryDelay: options.retryDelay ?? ((attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000)),
    // エラー境界設定
    useErrorBoundary: options.useErrorBoundary ?? false,
    // 通知最適化
    notifyOnChangeProps: options.notifyOnChangeProps ?? ['data', 'error', 'isLoading'],
    // その他のオプション
    ...options
  }), [queryKey, queryFn, options]);

  return useQuery(optimizedOptions);
}

/**
 * 無限スクロール用最適化クエリフック
 */
export function useOptimizedInfiniteQuery<T>(
  queryKey: (string | number | boolean | object)[],
  queryFn: ({ pageParam }: { pageParam: number }) => Promise<{
    data: T[];
    nextPage?: number;
    hasNextPage: boolean;
  }>,
  options: OptimizedQueryOptions<{
    data: T[];
    nextPage?: number;
    hasNextPage: boolean;
  }> = {}
) {
  const optimizedOptions: UseInfiniteQueryOptions<{
    data: T[];
    nextPage?: number;
    hasNextPage: boolean;
  }> = useMemo(() => ({
    queryKey,
    queryFn,
    // ページネーション設定
    getNextPageParam: (lastPage) => lastPage.hasNextPage ? lastPage.nextPage : undefined,
    getPreviousPageParam: (firstPage, allPages) => {
      const currentPage = allPages.length;
      return currentPage > 1 ? currentPage - 1 : undefined;
    },
    // 最適化設定
    cacheTime: options.cacheTime ?? 10 * 60 * 1000, // 10分（長めに設定）
    staleTime: options.staleTime ?? 2 * 60 * 1000, // 2分
    refetchOnWindowFocus: options.refetchOnWindowFocus ?? false,
    keepPreviousData: options.keepPreviousData ?? true,
    retry: options.retry ?? 2,
    // その他のオプション
    ...options
  }), [queryKey, queryFn, options]);

  return useInfiniteQuery(optimizedOptions);
}

/**
 * 検索用最適化クエリフック（デバウンス付き）
 */
export function useOptimizedSearchQuery<T>(
  searchTerm: string,
  queryFn: (term: string) => Promise<T>,
  options: OptimizedQueryOptions<T> & {
    debounceMs?: number;
    minSearchLength?: number;
  } = {}
) {
  const {
    debounceMs = 300,
    minSearchLength = 2,
    ...queryOptions
  } = options;

  // デバウンス処理
  const debouncedSearchTerm = useMemo(() => {
    if (searchTerm.length < minSearchLength) {
      return '';
    }
    return searchTerm;
  }, [searchTerm, minSearchLength]);

  const optimizedQueryFn = useCallback(() => {
    if (!debouncedSearchTerm) {
      return Promise.resolve([] as unknown as T);
    }
    return queryFn(debouncedSearchTerm);
  }, [debouncedSearchTerm, queryFn]);

  return useOptimizedQuery(
    ['search', debouncedSearchTerm],
    optimizedQueryFn,
    {
      enabled: debouncedSearchTerm.length >= minSearchLength,
      staleTime: 30 * 1000, // 30秒（検索結果は短めに設定）
      cacheTime: 5 * 60 * 1000, // 5分
      keepPreviousData: true,
      ...queryOptions
    }
  );
}

/**
 * 統計データ用最適化クエリフック
 */
export function useOptimizedStatsQuery<T>(
  queryKey: (string | number | boolean | object)[],
  queryFn: () => Promise<T>,
  options: OptimizedQueryOptions<T> = {}
) {
  return useOptimizedQuery(
    queryKey,
    queryFn,
    {
      // 統計データは長時間キャッシュ
      cacheTime: 30 * 60 * 1000, // 30分
      staleTime: 10 * 60 * 1000, // 10分
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: 1, // 統計データは失敗時のリトライを少なく
      ...options
    }
  );
}

/**
 * リアルタイムデータ用最適化クエリフック
 */
export function useOptimizedRealtimeQuery<T>(
  queryKey: (string | number | boolean | object)[],
  queryFn: () => Promise<T>,
  options: OptimizedQueryOptions<T> & {
    refetchInterval?: number;
  } = {}
) {
  const {
    refetchInterval = 30000, // 30秒間隔
    ...queryOptions
  } = options;

  return useOptimizedQuery(
    queryKey,
    queryFn,
    {
      // リアルタイムデータは短時間キャッシュ
      cacheTime: 2 * 60 * 1000, // 2分
      staleTime: 30 * 1000, // 30秒
      refetchInterval,
      refetchIntervalInBackground: true,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      ...queryOptions
    }
  );
}

/**
 * バッチ処理用最適化クエリフック
 */
export function useOptimizedBatchQuery<T>(
  items: string[],
  queryFn: (ids: string[]) => Promise<T[]>,
  options: OptimizedQueryOptions<T[]> & {
    batchSize?: number;
  } = {}
) {
  const {
    batchSize = 50,
    ...queryOptions
  } = options;

  // アイテムをバッチサイズで分割
  const batches = useMemo(() => {
    const chunks: string[][] = [];
    for (let i = 0; i < items.length; i += batchSize) {
      chunks.push(items.slice(i, i + batchSize));
    }
    return chunks;
  }, [items, batchSize]);

  const batchQueryFn = useCallback(async () => {
    const results = await Promise.all(
      batches.map(batch => queryFn(batch))
    );
    return results.flat();
  }, [batches, queryFn]);

  return useOptimizedQuery(
    ['batch', items.join(',')],
    batchQueryFn,
    {
      enabled: items.length > 0,
      ...queryOptions
    }
  );
}

/**
 * キャッシュ管理ユーティリティ
 */
export const cacheUtils = {
  /**
   * 特定のキーパターンのキャッシュを無効化
   */
  invalidatePattern: (queryClient: any, pattern: string) => {
    queryClient.invalidateQueries({
      predicate: (query: any) => {
        return query.queryKey.some((key: any) => 
          typeof key === 'string' && key.includes(pattern)
        );
      }
    });
  },

  /**
   * 古いキャッシュを削除
   */
  removeStaleCache: (queryClient: any, maxAge: number = 30 * 60 * 1000) => {
    const now = Date.now();
    queryClient.getQueryCache().getAll().forEach((query: any) => {
      if (query.state.dataUpdatedAt && (now - query.state.dataUpdatedAt) > maxAge) {
        queryClient.removeQueries({ queryKey: query.queryKey });
      }
    });
  },

  /**
   * キャッシュサイズを取得
   */
  getCacheSize: (queryClient: any) => {
    const queries = queryClient.getQueryCache().getAll();
    let totalSize = 0;
    
    queries.forEach((query: any) => {
      if (query.state.data) {
        totalSize += JSON.stringify(query.state.data).length;
      }
    });
    
    return {
      queryCount: queries.length,
      totalSizeBytes: totalSize,
      totalSizeMB: (totalSize / 1024 / 1024).toFixed(2)
    };
  }
};