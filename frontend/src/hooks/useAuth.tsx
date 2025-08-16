import React, { useState, useEffect, createContext } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import authService from '@/services/authService';
import { LoginCredentials, AuthState } from '@/types/auth';

interface AuthContextType extends AuthState {
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  refetch: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    token: authService.getToken(),
    isAuthenticated: authService.isAuthenticated(),
    isLoading: true,
  });

  const queryClient = useQueryClient();

  // Query to get current user
  const {
    data: user,
    isLoading: userLoading,
    refetch,
    error,
  } = useQuery({
    queryKey: ['currentUser'],
    queryFn: authService.getCurrentUser,
    enabled: !!authState.token && authState.isAuthenticated,
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: authService.login,
    onSuccess: (data) => {
      setAuthState({
        user: data.user,
        token: data.token,
        isAuthenticated: true,
        isLoading: false,
      });
      queryClient.setQueryData(['currentUser'], data.user);
    },
    onError: (error) => {
      console.error('Login error:', error);
      setAuthState(prev => ({
        ...prev,
        isAuthenticated: false,
        isLoading: false,
      }));
    },
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: authService.logout,
    onSuccess: () => {
      setAuthState({
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
      });
      queryClient.clear();
    },
  });

  // Initialize auth state on mount
  useEffect(() => {
    const token = authService.getToken();
    const isAuthenticated = authService.isAuthenticated();
    
    if (!token || !isAuthenticated) {
      setAuthState({
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  }, []);

  // Update auth state when user data changes
  useEffect(() => {
    if (authState.token && authState.isAuthenticated) {
      if (error) {
        // If there's an error fetching user data, clear auth state
        setAuthState({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoading: false,
        });
        authService.logout();
      } else {
        setAuthState(prev => ({
          ...prev,
          user: user || null,
          isLoading: userLoading,
        }));
      }
    } else if (!authState.token) {
      setAuthState(prev => ({
        ...prev,
        user: null,
        isLoading: false,
        isAuthenticated: false,
      }));
    }
  }, [user, userLoading, error, authState.token, authState.isAuthenticated]);

  const contextValue: AuthContextType = {
    ...authState,
    login: async (credentials: LoginCredentials) => {
      await loginMutation.mutateAsync(credentials);
    },
    logout: async () => {
      await logoutMutation.mutateAsync();
    },
    refetch,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export { AuthContext };