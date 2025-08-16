import { useQuery, useMutation, useQueryClient, UseQueryOptions, UseMutationOptions } from '@tanstack/react-query';
import apiService from '@/services/api';
import { ApiResponse } from '@/types/api';

interface UseApiQueryOptions<T> extends Omit<UseQueryOptions<ApiResponse<T>>, 'queryFn'> {
  url: string;
}

interface UseApiMutationOptions<T, V> extends Omit<UseMutationOptions<ApiResponse<T>, Error, V>, 'mutationFn'> {
  method: 'post' | 'put' | 'patch' | 'delete';
  url: string;
}

/**
 * API GET リクエスト用のカスタムフック
 */
export const useApiQuery = <T>({ url, ...options }: UseApiQueryOptions<T>) => {
  return useQuery({
    ...options,
    queryFn: () => apiService.get<T>(url),
  });
};

/**
 * API ミューテーション用のカスタムフック
 */
export const useApiMutation = <T = any, V = any>({ 
  method, 
  url, 
  ...options 
}: UseApiMutationOptions<T, V>) => {
  const queryClient = useQueryClient();

  return useMutation({
    ...options,
    mutationFn: (data: V) => {
      switch (method) {
        case 'post':
          return apiService.post<T>(url, data);
        case 'put':
          return apiService.put<T>(url, data);
        case 'patch':
          return apiService.patch<T>(url, data);
        case 'delete':
          return apiService.delete<T>(url);
        default:
          throw new Error(`Unsupported method: ${method}`);
      }
    },
    onSuccess: (data, variables, context) => {
      // Invalidate related queries on successful mutation
      queryClient.invalidateQueries({ queryKey: [url] });
      options.onSuccess?.(data, variables, context);
    },
  });
};

/**
 * ファイルアップロード用のカスタムフック
 */
export const useFileUpload = <T = any>(
  url: string,
  options?: UseMutationOptions<ApiResponse<T>, Error, { file: File; onProgress?: (progress: number) => void }>
) => {
  return useMutation({
    ...options,
    mutationFn: ({ file, onProgress }) => apiService.uploadFile<T>(url, file, onProgress),
  });
};

/**
 * ファイルダウンロード用のカスタムフック
 */
export const useFileDownload = () => {
  return useMutation({
    mutationFn: ({ url, filename }: { url: string; filename?: string }) =>
      apiService.downloadFile(url, filename),
  });
};

const useApi = {
  useQuery: useApiQuery,
  useMutation: useApiMutation,
  useFileUpload,
  useFileDownload,
};

export default useApi;