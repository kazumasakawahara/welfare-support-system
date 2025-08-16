import { LoginCredentials, AuthResult, User } from '@/types/auth';

// Mock user data for development
const mockUser: User = {
  id: '1',
  username: 'admin',
  role: 'admin',
  permissions: [
    { resource: 'clients', actions: ['read', 'write', 'delete'] },
    { resource: 'records', actions: ['read', 'write', 'delete'] },
    { resource: 'reports', actions: ['read', 'write'] },
  ],
  lastLogin: new Date(),
};

class MockAuthService {
  async login(credentials: LoginCredentials): Promise<AuthResult> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Simple mock validation
    if (credentials.username === 'admin' && credentials.password === 'password') {
      const result: AuthResult = {
        user: mockUser,
        token: 'mock-jwt-token',
        refreshToken: 'mock-refresh-token',
      };
      return result;
    }
    
    throw new Error('ユーザー名またはパスワードが正しくありません');
  }

  async logout(): Promise<void> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  async getCurrentUser(): Promise<User> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500));
    return mockUser;
  }

  async refreshToken(): Promise<string> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500));
    return 'new-mock-jwt-token';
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
    return !!localStorage.getItem('auth_token');
  }

  getToken(): string | null {
    return localStorage.getItem('auth_token');
  }
}

export default new MockAuthService();