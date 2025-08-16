import React from 'react';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import PrivateRoute from './PrivateRoute';
import { AuthProvider } from '@/hooks';

// Mock the auth service
vi.mock('@/services/authService', () => ({
  default: {
    isAuthenticated: vi.fn(() => false),
    getToken: vi.fn(() => null),
    getCurrentUser: vi.fn(() => Promise.reject('Not authenticated')),
  },
}));

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          {children}
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

describe('PrivateRoute', () => {
  it('renders loading state initially', () => {
    render(
      <TestWrapper>
        <PrivateRoute>
          <div>Protected Content</div>
        </PrivateRoute>
      </TestWrapper>
    );

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });
});