import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import clientService from '@/services/clientService';
import { Client, SearchCriteria } from '@/types/client';
import { PaginationParams } from '@/types/api';
import { getErrorMessage } from '@/utils/helpers';

interface UseClientsOptions {
  initialPage?: number;
  initialRowsPerPage?: number;
  initialSearchCriteria?: SearchCriteria;
}

export const useClients = (options: UseClientsOptions = {}) => {
  const {
    initialPage = 0,
    initialRowsPerPage = 10,
    initialSearchCriteria = {},
  } = options;

  const [page, setPage] = useState(initialPage);
  const [rowsPerPage, setRowsPerPage] = useState(initialRowsPerPage);
  const [searchCriteria, setSearchCriteria] = useState<SearchCriteria>(initialSearchCriteria);
  const [isSearching, setIsSearching] = useState(false);

  const queryClient = useQueryClient();

  // クライアント一覧取得
  const {
    data: clientsData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['clients', page, rowsPerPage, searchCriteria],
    queryFn: async () => {
      try {
        const params: PaginationParams = {
          page: page + 1, // APIは1ベース
          limit: rowsPerPage,
        };

        // 検索条件がある場合は検索APIを使用
        if (Object.keys(searchCriteria).length > 0) {
          setIsSearching(true);
          const searchResults = await clientService.searchClients(searchCriteria);
          setIsSearching(false);
          
          // 検索結果をページネーション形式に変換
          const startIndex = page * rowsPerPage;
          const endIndex = startIndex + rowsPerPage;
          const paginatedResults = searchResults.slice(startIndex, endIndex);
          
          return {
            data: paginatedResults,
            total: searchResults.length,
            page: page + 1,
            limit: rowsPerPage,
          };
        }

        const result = await clientService.getClients(params);
        return result;
      } catch (error) {
        console.error('useClients query error:', error);
        throw error;
      }
    },
    staleTime: 5 * 60 * 1000, // 5分間キャッシュ
    retry: 1, // リトライ回数を制限
  });

  // 個別クライアント取得
  const useClient = (clientId: string) => {
    return useQuery({
      queryKey: ['client', clientId],
      queryFn: () => clientService.getClient(clientId),
      enabled: !!clientId,
      staleTime: 5 * 60 * 1000,
    });
  };

  // クライアント削除
  const deleteClientMutation = useMutation({
    mutationFn: (clientId: string) => clientService.deleteClient(clientId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
    },
  });

  // ページ変更
  const handlePageChange = useCallback((newPage: number) => {
    setPage(newPage);
  }, []);

  // 表示件数変更
  const handleRowsPerPageChange = useCallback((newRowsPerPage: number) => {
    setRowsPerPage(newRowsPerPage);
    setPage(0); // ページを最初にリセット
  }, []);

  // 検索実行
  const handleSearch = useCallback((criteria: SearchCriteria) => {
    console.log('useClients: handleSearch called with criteria:', criteria);
    setSearchCriteria(criteria);
    setPage(0); // ページを最初にリセット
    
    // キャッシュを無効化して強制的に再取得
    queryClient.invalidateQueries({ queryKey: ['clients'] });
  }, [queryClient]);

  // 検索クリア
  const handleClearSearch = useCallback(() => {
    setSearchCriteria({});
    setPage(0);
  }, []);

  // クライアント削除
  const handleDeleteClient = useCallback(async (clientId: string) => {
    try {
      await deleteClientMutation.mutateAsync(clientId);
      return { success: true };
    } catch (error) {
      return { success: false, error: getErrorMessage(error) };
    }
  }, [deleteClientMutation]);

  // データ再取得
  const refreshClients = useCallback(() => {
    refetch();
  }, [refetch]);

  return {
    // データ
    clients: clientsData?.data || [],
    totalCount: clientsData?.total || 0,
    
    // 状態
    loading: isLoading || isSearching,
    error: error ? getErrorMessage(error) : null,
    
    // ページネーション
    page,
    rowsPerPage,
    handlePageChange,
    handleRowsPerPageChange,
    
    // 検索
    searchCriteria,
    handleSearch,
    handleClearSearch,
    
    // アクション
    handleDeleteClient,
    refreshClients,
    
    // フック
    useClient,
    
    // ミューテーション状態
    isDeleting: deleteClientMutation.isPending,
  };
};

export default useClients;