import apiService from './api';
import mockAuthService from './mockAuthService';
import { API_ENDPOINTS, STORAGE_KEYS } from '@/utils/constants';
import { LoginCredentials, AuthResult, User } from '@/types/auth';

// Check if we should use mock service (development mode and no backend)
const USE_MOCK = import.meta.env?.DEV ?? process.env.NODE_ENV === 'development';

class AuthService {
  async login(credentials: LoginCredentials): Promise<AuthResult> {
    try {
      if (USE_MOCK) {
        const result = await mockAuthService.login(credentials);
        // Store tokens in localStorage
        localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, result.token);
        localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, result.refreshToken);
        return result;
      }

      const response = await apiService.post<AuthResult>(
        API_ENDPOINTS.AUTH.LOGIN,
        credentials
      );

      if (response.success && response.data) {
        // Store tokens in localStorage
        localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, response.data.token);
        localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, response.data.refreshToken);
        
        return response.data;
      }

      throw new Error(response.message || 'ログインに失敗しました');
    } catch (error: any) {
      if (error.code === 'NETWORK_ERROR' && !USE_MOCK) {
        // Fallback to mock service if network error
        console.warn('Network error detected, falling back to mock service');
        const result = await mockAuthService.login(credentials);
        localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, result.token);
        localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, result.refreshToken);
        return result;
      }
      throw error;
    }
  }

  async logout(): Promise<void> {
    try {
      if (USE_MOCK) {
        await mockAuthService.logout();
      } else {
        await apiService.post(API_ENDPOINTS.AUTH.LOGOUT);
      }
    } catch (error) {
      // Even if logout fails on server, clear local storage
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    }
  }

  async getCurrentUser(): Promise<User> {
    try {
      if (USE_MOCK) {
        return await mockAuthService.getCurrentUser();
      }

      const response = await apiService.get<User>(API_ENDPOINTS.AUTH.ME);
      
      if (response.success && response.data) {
        return response.data;
      }

      throw new Error(response.message || 'ユーザー情報の取得に失敗しました');
    } catch (error: any) {
      if (error.code === 'NETWORK_ERROR' && !USE_MOCK) {
        // Fallback to mock service if network error
        console.warn('Network error detected, falling back to mock service');
        return await mockAuthService.getCurrentUser();
      }
      
      // If unauthorized or network error, clear tokens
      if (error.response?.status === 401 || error.code === 'NETWORK_ERROR') {
        this.clearTokens();
      }
      throw error;
    }
  }

  private clearTokens(): void {
    localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  }

  async refreshToken(): Promise<string> {
    const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    
    if (!refreshToken) {
      throw new Error('リフレッシュトークンがありません');
    }

    const response = await apiService.post<{ token: string }>(
      API_ENDPOINTS.AUTH.REFRESH,
      { refreshToken }
    );

    if (response.success && response.data) {
      localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, response.data.token);
      return response.data.token;
    }

    throw new Error(response.message || 'トークンの更新に失敗しました');
  }

  hasPermission(
    userPermissions: Array<{ resource: string; actions: string[] }>,
    resource: string,
    action: string
  ): boolean {
    const permission = userPermissions.find(p => p.resource === resource);
    return permission?.actions.includes(action) || false;
  }

  isAuthenticated(): boolean {
    return !!localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  }

  getToken(): string | null {
    return localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  }
}

export default new AuthService();