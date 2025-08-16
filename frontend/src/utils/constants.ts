// API endpoints
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    REFRESH: '/auth/refresh',
    ME: '/auth/me',
  },
  CLIENTS: {
    BASE: '/clients',
    SEARCH: '/clients/search',
  },
  RECORDS: {
    BASE: '/records',
    SEARCH: '/records/search',
  },
  GRAPH: {
    BASE: '/graph',
    NETWORK: '/graph/network',
    QUERY: '/graph/query',
    EXPORT: '/graph/export',
  },
  REPORTS: {
    BASE: '/reports',
    EXPORT: '/reports/export',
  },
} as const;

// 北九州市の区
export const KITAKYUSHU_WARDS = [
  '門司区',
  '小倉北区', 
  '小倉南区',
  '若松区',
  '八幡東区',
  '八幡西区',
  '戸畑区',
] as const;

// 障害者手帳の種類
export const HANDBOOK_TYPES = {
  intellectual: '療育手帳',
  mental: '精神障害者保健福祉手帳',
  physical: '身体障害者手帳',
} as const;

// 支援区分
export const SUPPORT_LEVELS = [1, 2, 3, 4, 5, 6] as const;

// 記録の種類
export const RECORD_TYPES = {
  positive: '良かったこと',
  issue: '問題',
  response: '対応',
  general: '一般',
} as const;

// ユーザーロール
export const USER_ROLES = {
  admin: '管理者',
  supporter: '支援者',
  viewer: '閲覧者',
} as const;

// ローカルストレージキー
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'auth_token',
  REFRESH_TOKEN: 'refresh_token',
  USER_PREFERENCES: 'user_preferences',
} as const;