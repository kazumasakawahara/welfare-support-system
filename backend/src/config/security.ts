import crypto from 'crypto';
import { logger } from '../utils/logger';

/**
 * セキュリティ設定とユーティリティ
 */

// 暗号化設定
export const ENCRYPTION_CONFIG = {
  algorithm: 'aes-256-gcm',
  keyLength: 32,
  ivLength: 16,
  tagLength: 16,
  saltLength: 32
} as const;

// セキュリティヘッダー設定
export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
  'X-Permitted-Cross-Domain-Policies': 'none'
} as const;

// CSP設定
export const CSP_DIRECTIVES = {
  defaultSrc: ["'self'"],
  styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  scriptSrc: ["'self'", "'unsafe-eval'"], // React開発時のみ
  imgSrc: ["'self'", 'data:', 'https:'],
  connectSrc: ["'self'", 'https://api.kitakyushu.lg.jp'],
  fontSrc: ["'self'", 'https://fonts.gstatic.com'],
  objectSrc: ["'none'"],
  mediaSrc: ["'self'"],
  frameSrc: ["'none'"],
  childSrc: ["'none'"],
  workerSrc: ["'self'"],
  manifestSrc: ["'self'"],
  baseUri: ["'self'"],
  formAction: ["'self'"],
  frameAncestors: ["'none'"],
  upgradeInsecureRequests: []
} as const;

// 個人情報暗号化キーの生成・取得
export function getEncryptionKey(): Buffer {
  const keyString = process.env.ENCRYPTION_KEY;
  
  if (!keyString) {
    logger.error('ENCRYPTION_KEY環境変数が設定されていません');
    throw new Error('暗号化キーが設定されていません');
  }

  // Base64デコードしてBufferに変換
  try {
    const key = Buffer.from(keyString, 'base64');
    if (key.length !== ENCRYPTION_CONFIG.keyLength) {
      throw new Error(`暗号化キーの長さが不正です。期待値: ${ENCRYPTION_CONFIG.keyLength}, 実際: ${key.length}`);
    }
    return key;
  } catch (error) {
    logger.error('暗号化キーの形式が不正です', { error });
    throw new Error('暗号化キーの形式が不正です');
  }
}

// 暗号化キーの生成（初期設定用）
export function generateEncryptionKey(): string {
  const key = crypto.randomBytes(ENCRYPTION_CONFIG.keyLength);
  return key.toString('base64');
}

/**
 * 個人情報の暗号化
 */
export function encryptPersonalInfo(plaintext: string): string {
  try {
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(ENCRYPTION_CONFIG.ivLength);
    const salt = crypto.randomBytes(ENCRYPTION_CONFIG.saltLength);
    
    // PBKDF2でキーを強化
    const derivedKey = crypto.pbkdf2Sync(key, salt, 100000, ENCRYPTION_CONFIG.keyLength, 'sha256');
    
    const cipher = crypto.createCipher(ENCRYPTION_CONFIG.algorithm, derivedKey);
    cipher.setAAD(Buffer.from('disability-support-system'));
    
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const tag = cipher.getAuthTag();
    
    // salt + iv + tag + encrypted を結合
    const result = Buffer.concat([
      salt,
      iv,
      tag,
      Buffer.from(encrypted, 'hex')
    ]).toString('base64');
    
    return result;
  } catch (error) {
    logger.error('個人情報の暗号化に失敗', { error });
    throw new Error('暗号化処理に失敗しました');
  }
}

/**
 * 個人情報の復号化
 */
export function decryptPersonalInfo(encryptedData: string): string {
  try {
    const key = getEncryptionKey();
    const buffer = Buffer.from(encryptedData, 'base64');
    
    // データを分解
    const salt = buffer.subarray(0, ENCRYPTION_CONFIG.saltLength);
    const iv = buffer.subarray(ENCRYPTION_CONFIG.saltLength, ENCRYPTION_CONFIG.saltLength + ENCRYPTION_CONFIG.ivLength);
    const tag = buffer.subarray(
      ENCRYPTION_CONFIG.saltLength + ENCRYPTION_CONFIG.ivLength,
      ENCRYPTION_CONFIG.saltLength + ENCRYPTION_CONFIG.ivLength + ENCRYPTION_CONFIG.tagLength
    );
    const encrypted = buffer.subarray(ENCRYPTION_CONFIG.saltLength + ENCRYPTION_CONFIG.ivLength + ENCRYPTION_CONFIG.tagLength);
    
    // PBKDF2でキーを強化
    const derivedKey = crypto.pbkdf2Sync(key, salt, 100000, ENCRYPTION_CONFIG.keyLength, 'sha256');
    
    const decipher = crypto.createDecipher(ENCRYPTION_CONFIG.algorithm, derivedKey);
    decipher.setAuthTag(tag);
    decipher.setAAD(Buffer.from('disability-support-system'));
    
    let decrypted = decipher.update(encrypted, undefined, 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    logger.error('個人情報の復号化に失敗', { error });
    throw new Error('復号化処理に失敗しました');
  }
}

/**
 * パスワードハッシュ化の設定
 */
export const PASSWORD_CONFIG = {
  saltRounds: parseInt(process.env.BCRYPT_ROUNDS || '12'),
  minLength: 8,
  maxLength: 128,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSpecialChars: true
} as const;

/**
 * パスワード強度チェック
 */
export function validatePasswordStrength(password: string): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (password.length < PASSWORD_CONFIG.minLength) {
    errors.push(`パスワードは${PASSWORD_CONFIG.minLength}文字以上である必要があります`);
  }
  
  if (password.length > PASSWORD_CONFIG.maxLength) {
    errors.push(`パスワードは${PASSWORD_CONFIG.maxLength}文字以下である必要があります`);
  }
  
  if (PASSWORD_CONFIG.requireUppercase && !/[A-Z]/.test(password)) {
    errors.push('パスワードには大文字を含める必要があります');
  }
  
  if (PASSWORD_CONFIG.requireLowercase && !/[a-z]/.test(password)) {
    errors.push('パスワードには小文字を含める必要があります');
  }
  
  if (PASSWORD_CONFIG.requireNumbers && !/\d/.test(password)) {
    errors.push('パスワードには数字を含める必要があります');
  }
  
  if (PASSWORD_CONFIG.requireSpecialChars && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('パスワードには特殊文字を含める必要があります');
  }
  
  // 一般的な弱いパスワードのチェック
  const commonPasswords = [
    'password', 'password123', '123456', '123456789', 'qwerty',
    'abc123', 'password1', 'admin', 'root', 'user', 'test'
  ];
  
  if (commonPasswords.includes(password.toLowerCase())) {
    errors.push('一般的すぎるパスワードは使用できません');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * セキュアなランダム文字列生成
 */
export function generateSecureToken(length: number = 32): string {
  return crypto.randomBytes(length).toString('hex');
}

/**
 * IPアドレスの匿名化
 */
export function anonymizeIP(ip: string): string {
  if (ip.includes(':')) {
    // IPv6の場合、最後の2セグメントをマスク
    const segments = ip.split(':');
    if (segments.length >= 2) {
      segments[segments.length - 1] = '0000';
      segments[segments.length - 2] = '0000';
    }
    return segments.join(':');
  } else {
    // IPv4の場合、最後のオクテットをマスク
    const segments = ip.split('.');
    if (segments.length === 4) {
      segments[3] = '0';
    }
    return segments.join('.');
  }
}

/**
 * セキュリティ監査ログ
 */
export interface SecurityAuditLog {
  timestamp: Date;
  event: string;
  userId?: string;
  ip: string;
  userAgent?: string;
  resource?: string;
  action?: string;
  result: 'success' | 'failure' | 'blocked';
  details?: Record<string, any>;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
}

export function logSecurityEvent(event: Omit<SecurityAuditLog, 'timestamp'>): void {
  const auditLog: SecurityAuditLog = {
    timestamp: new Date(),
    ...event,
    ip: anonymizeIP(event.ip)
  };
  
  logger.warn('Security Event', auditLog);
  
  // 高リスクイベントの場合は即座にアラート
  if (event.riskLevel === 'critical' || event.riskLevel === 'high') {
    logger.error('High Risk Security Event Detected', auditLog);
    // TODO: 管理者への通知機能を実装
  }
}

/**
 * 不審なアクティビティの検出
 */
export interface SuspiciousActivity {
  type: 'brute_force' | 'sql_injection' | 'xss_attempt' | 'path_traversal' | 'unusual_access_pattern';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  indicators: string[];
}

export function detectSuspiciousActivity(req: any): SuspiciousActivity | null {
  const suspiciousPatterns = {
    sqlInjection: [
      /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b)/i,
      /(\b(OR|AND)\s+\d+\s*=\s*\d+)/i,
      /(\'|\"|;|--|\*|\/\*|\*\/)/,
      /(\b(SCRIPT|JAVASCRIPT|VBSCRIPT|ONLOAD|ONERROR)\b)/i
    ],
    xssAttempt: [
      /<script[^>]*>.*?<\/script>/i,
      /javascript:/i,
      /on\w+\s*=/i,
      /<iframe[^>]*>.*?<\/iframe>/i,
      /eval\s*\(/i,
      /document\.cookie/i
    ],
    pathTraversal: [
      /\.\.\//,
      /\.\.\\/,
      /%2e%2e%2f/i,
      /%2e%2e%5c/i,
      /\.\.%2f/i,
      /\.\.%5c/i
    ]
  };
  
  const requestData = JSON.stringify({
    url: req.url,
    query: req.query,
    body: req.body,
    headers: req.headers
  });
  
  // SQL Injection検出
  for (const pattern of suspiciousPatterns.sqlInjection) {
    if (pattern.test(requestData)) {
      return {
        type: 'sql_injection',
        severity: 'high',
        description: 'SQL Injection attempt detected',
        indicators: [pattern.toString()]
      };
    }
  }
  
  // XSS検出
  for (const pattern of suspiciousPatterns.xssAttempt) {
    if (pattern.test(requestData)) {
      return {
        type: 'xss_attempt',
        severity: 'high',
        description: 'XSS attempt detected',
        indicators: [pattern.toString()]
      };
    }
  }
  
  // Path Traversal検出
  for (const pattern of suspiciousPatterns.pathTraversal) {
    if (pattern.test(requestData)) {
      return {
        type: 'path_traversal',
        severity: 'medium',
        description: 'Path traversal attempt detected',
        indicators: [pattern.toString()]
      };
    }
  }
  
  return null;
}

/**
 * レート制限の設定
 */
export const RATE_LIMIT_CONFIGS = {
  // 一般的なAPI
  general: {
    windowMs: 15 * 60 * 1000, // 15分
    max: 1000, // リクエスト数
    message: 'リクエスト数が制限を超えました'
  },
  // 認証API（より厳しい制限）
  auth: {
    windowMs: 15 * 60 * 1000, // 15分
    max: 10, // ログイン試行回数
    message: 'ログイン試行回数が制限を超えました。しばらく待ってから再試行してください'
  },
  // ファイルアップロード
  upload: {
    windowMs: 60 * 60 * 1000, // 1時間
    max: 50, // アップロード回数
    message: 'ファイルアップロード回数が制限を超えました'
  },
  // 検索API
  search: {
    windowMs: 1 * 60 * 1000, // 1分
    max: 60, // 検索回数
    message: '検索回数が制限を超えました'
  }
} as const;

/**
 * セキュリティ設定の検証
 */
export function validateSecurityConfig(): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  // JWT_SECRETの検証
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32) {
    errors.push('JWT_SECRETは32文字以上である必要があります');
  }
  
  // ENCRYPTION_KEYの検証
  const encryptionKey = process.env.ENCRYPTION_KEY;
  if (!encryptionKey) {
    errors.push('ENCRYPTION_KEY環境変数が設定されていません');
  } else {
    try {
      const key = Buffer.from(encryptionKey, 'base64');
      if (key.length !== ENCRYPTION_CONFIG.keyLength) {
        errors.push(`ENCRYPTION_KEYの長さが不正です。期待値: ${ENCRYPTION_CONFIG.keyLength}`);
      }
    } catch {
      errors.push('ENCRYPTION_KEYの形式が不正です（Base64形式である必要があります）');
    }
  }
  
  // NODE_ENVの検証
  const nodeEnv = process.env.NODE_ENV;
  if (nodeEnv === 'production') {
    // 本番環境での追加チェック
    if (jwtSecret === 'your-super-secret-jwt-key-change-in-production-minimum-32-characters') {
      errors.push('本番環境でデフォルトのJWT_SECRETを使用しています');
    }
    
    if (!process.env.HTTPS_ENABLED) {
      errors.push('本番環境ではHTTPSを有効にする必要があります');
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}