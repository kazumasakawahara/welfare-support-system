export interface User {
  id: string;
  username: string;
  role: 'admin' | 'supporter' | 'viewer';
  permissions: Permission[];
  lastLogin: Date;
}

export interface Permission {
  resource: string;
  actions: string[];
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface AuthResult {
  user: User;
  token: string;
  refreshToken: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}