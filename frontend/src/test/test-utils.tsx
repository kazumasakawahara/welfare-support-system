import React from 'react';
import { render, RenderOptions } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { CssBaseline } from '@mui/material';
import { vi } from 'vitest';
import { AuthProvider } from '@/hooks';
import { theme } from '@/styles/theme';

// Mock data factories
export const createMockUser = (overrides = {}) => ({
  id: 'test-user-1',
  username: 'testuser',
  email: 'test@example.com',
  role: 'supporter' as const,
  firstName: '太郎',
  lastName: '田中',
  districtId: 'kitakyushu-kokura-kita',
  permissions: ['client:read', 'client:write', 'record:read', 'record:write'],
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides
});

export const createMockClient = (overrides = {}) => ({
  id: 'test-client-1',
  firstName: '太郎',
  lastName: '田中',
  firstNameKana: 'タロウ',
  lastNameKana: 'タナカ',
  dateOfBirth: '1995-01-01',
  gender: 'male' as const,
  address: '福岡県北九州市小倉北区',
  phoneNumber: '093-123-4567',
  emergencyContact: '093-123-4568',
  districtId: 'kitakyushu-kokura-kita',
  handbookType: 'intellectual' as const,
  handbookGrade: 'B1',
  handbookExpiry: '2025-12-31',
  supportLevel: 3,
  supportLevelExpiry: '2025-06-30',
  issuingAuthority: '北九州市',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides
});

export const createMockSupportRecord = (overrides = {}) => ({
  id: 'test-record-1',
  clientId: 'test-client-1',
  date: new Date().toISOString(),
  type: 'general' as const,
  title: 'テスト記録',
  content: 'テスト用の支援記録です',
  tags: ['テスト', '日常'],
  createdBy: 'test-user-1',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides
});

export const createMockGraphData = () => ({
  nodes: [
    {
      id: 'client-1',
      type: 'client' as const,
      properties: {
        name: '田中太郎',
        age: 28,
        district: '小倉北区'
      },
      position: { x: 0, y: 0 }
    },
    {
      id: 'supporter-1',
      type: 'supporter' as const,
      properties: {
        name: '佐藤花子',
        role: '生活支援員'
      },
      position: { x: 100, y: 100 }
    }
  ],
  relationships: [
    {
      id: 'rel-1',
      source: 'supporter-1',
      target: 'client-1',
      type: 'SUPPORTS',
      properties: {
        since: '2023-01-01',
        type: '生活支援'
      }
    }
  ]
});

// Mock services
export const mockAuthService = {
  login: vi.fn(),
  logout: vi.fn(),
  register: vi.fn(),
  getCurrentUser: vi.fn(),
  isAuthenticated: vi.fn(() => true),
  getToken: vi.fn(() => 'mock-token'),
  refreshToken: vi.fn(),
  changePassword: vi.fn()
};

export const mockClientService = {
  getClients: vi.fn(),
  getClient: vi.fn(),
  createClient: vi.fn(),
  updateClient: vi.fn(),
  deleteClient: vi.fn(),
  searchClients: vi.fn(),
  getClientStatistics: vi.fn(),
  getExpiringItems: vi.fn()
};

export const mockRecordService = {
  getRecords: vi.fn(),
  getRecord: vi.fn(),
  createRecord: vi.fn(),
  updateRecord: vi.fn(),
  deleteRecord: vi.fn(),
  searchRecords: vi.fn()
};

export const mockGraphService = {
  getSupportNetwork: vi.fn(),
  updateRelationship: vi.fn(),
  deleteRelationship: vi.fn(),
  queryGraph: vi.fn(),
  exportGraph: vi.fn()
};

// Test wrapper component
interface TestWrapperProps {
  children: React.ReactNode;
  initialEntries?: string[];
  queryClient?: QueryClient;
}

export const TestWrapper: React.FC<TestWrapperProps> = ({ 
  children, 
  initialEntries = ['/'],
  queryClient 
}) => {
  const defaultQueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        cacheTime: 0,
      },
      mutations: {
        retry: false,
      },
    },
  });

  const client = queryClient || defaultQueryClient;

  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <AuthProvider>
            {children}
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

// Custom render function
export const renderWithProviders = (
  ui: React.ReactElement,
  options: RenderOptions & {
    initialEntries?: string[];
    queryClient?: QueryClient;
  } = {}
) => {
  const { initialEntries, queryClient, ...renderOptions } = options;

  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <TestWrapper initialEntries={initialEntries} queryClient={queryClient}>
      {children}
    </TestWrapper>
  );

  return render(ui, { wrapper: Wrapper, ...renderOptions });
};

// Mock API responses
export const mockApiResponse = <T>(data: T, delay = 0) => {
  return new Promise<{ data: T }>((resolve) => {
    setTimeout(() => {
      resolve({ data });
    }, delay);
  });
};

export const mockApiError = (message: string, status = 400, delay = 0) => {
  return new Promise((_, reject) => {
    setTimeout(() => {
      reject({
        response: {
          status,
          data: {
            error: 'Error',
            message
          }
        }
      });
    }, delay);
  });
};

// Utility functions for testing
export const waitForLoadingToFinish = () => {
  return new Promise(resolve => setTimeout(resolve, 0));
};

export const mockIntersectionObserver = () => {
  const mockIntersectionObserver = vi.fn();
  mockIntersectionObserver.mockReturnValue({
    observe: () => null,
    unobserve: () => null,
    disconnect: () => null
  });
  window.IntersectionObserver = mockIntersectionObserver;
};

export const mockResizeObserver = () => {
  const mockResizeObserver = vi.fn();
  mockResizeObserver.mockReturnValue({
    observe: () => null,
    unobserve: () => null,
    disconnect: () => null
  });
  window.ResizeObserver = mockResizeObserver;
};

// Mock chart.js for testing
export const mockChartJS = () => {
  vi.mock('chart.js', () => ({
    Chart: {
      register: vi.fn(),
    },
    CategoryScale: vi.fn(),
    LinearScale: vi.fn(),
    BarElement: vi.fn(),
    Title: vi.fn(),
    Tooltip: vi.fn(),
    Legend: vi.fn(),
  }));
};

// Mock D3 for graph testing
export const mockD3 = () => {
  vi.mock('d3', () => ({
    select: vi.fn(() => ({
      selectAll: vi.fn(() => ({
        data: vi.fn(() => ({
          enter: vi.fn(() => ({
            append: vi.fn(() => ({
              attr: vi.fn(() => ({
                style: vi.fn(() => ({
                  text: vi.fn()
                }))
              }))
            }))
          }))
        }))
      }))
    })),
    scaleOrdinal: vi.fn(() => vi.fn()),
    schemeCategory10: [],
    forceSimulation: vi.fn(() => ({
      nodes: vi.fn(() => ({
        links: vi.fn(() => ({
          force: vi.fn(() => ({
            on: vi.fn()
          }))
        }))
      }))
    })),
    forceManyBody: vi.fn(),
    forceCenter: vi.fn(),
    forceLink: vi.fn()
  }));
};