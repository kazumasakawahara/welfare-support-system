import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderWithProviders, mockAuthService, mockApiResponse, mockApiError } from '@/test/test-utils';
import LoginForm from './LoginForm';

// Mock the auth service
vi.mock('@/services/authService', () => ({
  default: mockAuthService
}));

describe('LoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('正常にレンダリングされること', () => {
    renderWithProviders(<LoginForm />);
    
    expect(screen.getByLabelText(/ユーザー名/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/パスワード/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ログイン/i })).toBeInTheDocument();
  });

  it('フォーム入力が正常に動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginForm />);
    
    const usernameInput = screen.getByLabelText(/ユーザー名/i);
    const passwordInput = screen.getByLabelText(/パスワード/i);
    
    await user.type(usernameInput, 'testuser');
    await user.type(passwordInput, 'password123');
    
    expect(usernameInput).toHaveValue('testuser');
    expect(passwordInput).toHaveValue('password123');
  });

  it('正常なログインが成功すること', async () => {
    const user = userEvent.setup();
    const mockLoginResponse = {
      token: 'mock-token',
      user: {
        id: '1',
        username: 'testuser',
        role: 'supporter'
      }
    };
    
    mockAuthService.login.mockResolvedValue(mockApiResponse(mockLoginResponse));
    
    renderWithProviders(<LoginForm />);
    
    await user.type(screen.getByLabelText(/ユーザー名/i), 'testuser');
    await user.type(screen.getByLabelText(/パスワード/i), 'password123');
    await user.click(screen.getByRole('button', { name: /ログイン/i }));
    
    await waitFor(() => {
      expect(mockAuthService.login).toHaveBeenCalledWith({
        username: 'testuser',
        password: 'password123'
      });
    });
  });

  it('バリデーションエラーが表示されること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginForm />);
    
    // 空のフォームで送信
    await user.click(screen.getByRole('button', { name: /ログイン/i }));
    
    await waitFor(() => {
      expect(screen.getByText(/ユーザー名は必須です/i)).toBeInTheDocument();
      expect(screen.getByText(/パスワードは必須です/i)).toBeInTheDocument();
    });
  });

  it('ログインエラーが表示されること', async () => {
    const user = userEvent.setup();
    mockAuthService.login.mockRejectedValue(
      mockApiError('ユーザー名またはパスワードが正しくありません', 401)
    );
    
    renderWithProviders(<LoginForm />);
    
    await user.type(screen.getByLabelText(/ユーザー名/i), 'wronguser');
    await user.type(screen.getByLabelText(/パスワード/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /ログイン/i }));
    
    await waitFor(() => {
      expect(screen.getByText(/ユーザー名またはパスワードが正しくありません/i)).toBeInTheDocument();
    });
  });

  it('ローディング状態が表示されること', async () => {
    const user = userEvent.setup();
    mockAuthService.login.mockImplementation(() => 
      mockApiResponse({ token: 'token', user: {} }, 1000)
    );
    
    renderWithProviders(<LoginForm />);
    
    await user.type(screen.getByLabelText(/ユーザー名/i), 'testuser');
    await user.type(screen.getByLabelText(/パスワード/i), 'password123');
    await user.click(screen.getByRole('button', { name: /ログイン/i }));
    
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('パスワード表示切り替えが動作すること', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginForm />);
    
    const passwordInput = screen.getByLabelText(/パスワード/i);
    const toggleButton = screen.getByRole('button', { name: /パスワードを表示/i });
    
    expect(passwordInput).toHaveAttribute('type', 'password');
    
    await user.click(toggleButton);
    expect(passwordInput).toHaveAttribute('type', 'text');
    
    await user.click(toggleButton);
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('Enterキーでフォーム送信されること', async () => {
    const user = userEvent.setup();
    mockAuthService.login.mockResolvedValue(mockApiResponse({ token: 'token', user: {} }));
    
    renderWithProviders(<LoginForm />);
    
    await user.type(screen.getByLabelText(/ユーザー名/i), 'testuser');
    await user.type(screen.getByLabelText(/パスワード/i), 'password123');
    await user.keyboard('{Enter}');
    
    await waitFor(() => {
      expect(mockAuthService.login).toHaveBeenCalled();
    });
  });

  it('北九州市のロゴが表示されること', () => {
    renderWithProviders(<LoginForm />);
    
    expect(screen.getByText(/北九州市/i)).toBeInTheDocument();
    expect(screen.getByText(/障害者支援システム/i)).toBeInTheDocument();
  });

  it('アクセシビリティ要件を満たすこと', () => {
    renderWithProviders(<LoginForm />);
    
    // フォーム要素にラベルが適切に関連付けられている
    const usernameInput = screen.getByLabelText(/ユーザー名/i);
    const passwordInput = screen.getByLabelText(/パスワード/i);
    
    expect(usernameInput).toHaveAttribute('aria-required', 'true');
    expect(passwordInput).toHaveAttribute('aria-required', 'true');
    
    // ボタンにアクセシブルな名前がある
    const loginButton = screen.getByRole('button', { name: /ログイン/i });
    expect(loginButton).toBeInTheDocument();
  });
});