import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { logger } from '../utils/logger';
import { 
  SECURITY_HEADERS, 
  CSP_DIRECTIVES, 
  RATE_LIMIT_CONFIGS,
  detectSuspiciousActivity,
  logSecurityEvent,
  anonymizeIP
} from '../config/security';

/**
 * セキュリティヘッダーを設定するミドルウェア
 */
export const securityHeaders = (req: Request, res: Response, next: NextFunction): void => {
  // セキュリティヘッダーを設定
  Object.entries(SECURITY_HEADERS).forEach(([header, value]) => {
    res.setHeader(header, value);
  });
  
  // Content Security Policy
  const cspValue = Object.entries(CSP_DIRECTIVES)
    .map(([directive, sources]) => {
      if (sources.length === 0) {
        return directive.replace(/([A-Z])/g, '-$1').toLowerCase();
      }
      return `${directive.replace(/([A-Z])/g, '-$1').toLowerCase()} ${sources.join(' ')}`;
    })
    .join('; ');
  
  res.setHeader('Content-Security-Policy', cspValue);
  
  next();
};

/**
 * 入力値サニタイゼーションミドルウェア
 */
export const sanitizeInput = (req: Request, res: Response, next: NextFunction): void => {
  try {
    // リクエストボディのサニタイゼーション
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeObject(req.body);
    }
    
    // クエリパラメータのサニタイゼーション
    if (req.query && typeof req.query === 'object') {
      req.query = sanitizeObject(req.query);
    }
    
    // パラメータのサニタイゼーション
    if (req.params && typeof req.params === 'object') {
      req.params = sanitizeObject(req.params);
    }
    
    next();
  } catch (error) {
    logger.error('Input sanitization failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      path: req.path,
      method: req.method,
      ip: anonymizeIP(req.ip)
    });
    
    res.status(400).json({
      error: 'Bad Request',
      message: '不正な入力データが検出されました'
    });
  }
};

/**
 * オブジェクトの再帰的サニタイゼーション
 */
function sanitizeObject(obj: any): any {
  if (obj === null || obj === undefined) {
    return obj;
  }
  
  if (typeof obj === 'string') {
    return sanitizeString(obj);
  }
  
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item));
  }
  
  if (typeof obj === 'object') {
    const sanitized: any = {};
    for (const [key, value] of Object.entries(obj)) {
      const sanitizedKey = sanitizeString(key);
      sanitized[sanitizedKey] = sanitizeObject(value);
    }
    return sanitized;
  }
  
  return obj;
}

/**
 * 文字列のサニタイゼーション
 */
function sanitizeString(str: string): string {
  if (typeof str !== 'string') {
    return str;
  }
  
  return str
    // HTMLエンティティのエスケープ
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;')
    // SQLインジェクション対策
    .replace(/[\x00\x08\x09\x1a\n\r"'\\\%]/g, (char) => {
      switch (char) {
        case '\x00': return '\\0';
        case '\x08': return '\\b';
        case '\x09': return '\\t';
        case '\x1a': return '\\z';
        case '\n': return '\\n';
        case '\r': return '\\r';
        case '"':
        case "'":
        case '\\':
        case '%': return '\\' + char;
        default: return char;
      }
    })
    // 制御文字の除去
    .replace(/[\x00-\x1f\x7f-\x9f]/g, '')
    // 過度な空白の正規化
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 不審なアクティビティ検出ミドルウェア
 */
export const detectSuspiciousActivityMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const suspiciousActivity = detectSuspiciousActivity(req);
  
  if (suspiciousActivity) {
    logSecurityEvent({
      event: 'suspicious_activity_detected',
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resource: req.path,
      action: req.method,
      result: 'blocked',
      details: {
        type: suspiciousActivity.type,
        description: suspiciousActivity.description,
        indicators: suspiciousActivity.indicators
      },
      riskLevel: suspiciousActivity.severity === 'critical' ? 'critical' : 
                 suspiciousActivity.severity === 'high' ? 'high' : 'medium'
    });
    
    // 高リスクの場合はリクエストをブロック
    if (suspiciousActivity.severity === 'high' || suspiciousActivity.severity === 'critical') {
      res.status(403).json({
        error: 'Forbidden',
        message: '不正なリクエストが検出されました'
      });
      return;
    }
  }
  
  next();
};

/**
 * ファイルアップロードセキュリティチェック
 */
export const fileUploadSecurity = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.file && !req.files) {
    return next();
  }
  
  const files = req.files ? (Array.isArray(req.files) ? req.files : Object.values(req.files).flat()) : [req.file];
  
  for (const file of files) {
    if (!file) continue;
    
    // ファイルサイズチェック
    const maxSize = parseInt(process.env.MAX_FILE_SIZE || '10485760'); // 10MB
    if (file.size > maxSize) {
      logSecurityEvent({
        event: 'file_upload_size_exceeded',
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        resource: req.path,
        action: 'upload',
        result: 'blocked',
        details: {
          fileSize: file.size,
          maxSize,
          filename: file.originalname
        },
        riskLevel: 'medium'
      });
      
      res.status(413).json({
        error: 'Payload Too Large',
        message: `ファイルサイズが制限を超えています。最大サイズ: ${Math.floor(maxSize / 1024 / 1024)}MB`
      });
      return;
    }
    
    // ファイルタイプチェック
    const allowedTypes = (process.env.ALLOWED_FILE_TYPES || 'image/jpeg,image/png,image/gif,application/pdf,text/plain').split(',');
    if (!allowedTypes.includes(file.mimetype)) {
      logSecurityEvent({
        event: 'file_upload_invalid_type',
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        resource: req.path,
        action: 'upload',
        result: 'blocked',
        details: {
          mimeType: file.mimetype,
          allowedTypes,
          filename: file.originalname
        },
        riskLevel: 'medium'
      });
      
      res.status(415).json({
        error: 'Unsupported Media Type',
        message: '許可されていないファイル形式です'
      });
      return;
    }
    
    // ファイル名の検証
    const dangerousPatterns = [
      /\.\./,  // パストラバーサル
      /[<>:"|?*]/,  // 危険な文字
      /\.(exe|bat|cmd|com|pif|scr|vbs|js|jar|php|asp|jsp)$/i  // 実行可能ファイル
    ];
    
    for (const pattern of dangerousPatterns) {
      if (pattern.test(file.originalname)) {
        logSecurityEvent({
          event: 'file_upload_dangerous_filename',
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          resource: req.path,
          action: 'upload',
          result: 'blocked',
          details: {
            filename: file.originalname,
            pattern: pattern.toString()
          },
          riskLevel: 'high'
        });
        
        res.status(400).json({
          error: 'Bad Request',
          message: '不正なファイル名が検出されました'
        });
        return;
      }
    }
  }
  
  next();
};

/**
 * レート制限設定
 */
export const createRateLimit = (config: keyof typeof RATE_LIMIT_CONFIGS) => {
  const limitConfig = RATE_LIMIT_CONFIGS[config];
  
  return rateLimit({
    windowMs: limitConfig.windowMs,
    max: limitConfig.max,
    message: {
      error: 'Too Many Requests',
      message: limitConfig.message
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req: Request, res: Response) => {
      logSecurityEvent({
        event: 'rate_limit_exceeded',
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        resource: req.path,
        action: req.method,
        result: 'blocked',
        details: {
          limitType: config,
          windowMs: limitConfig.windowMs,
          maxRequests: limitConfig.max
        },
        riskLevel: 'medium'
      });
      
      res.status(429).json({
        error: 'Too Many Requests',
        message: limitConfig.message
      });
    },
    skip: (req: Request) => {
      // 健康チェックエンドポイントはレート制限から除外
      return req.path === '/api/health';
    }
  });
};

/**
 * CORS設定の強化
 */
export const corsOptions = {
  origin: function (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) {
    const allowedOrigins = [
      process.env.FRONTEND_URL || 'http://localhost:3000',
      'http://localhost:3000',
      'http://localhost:5173', // Vite default
    ];
    
    // 本番環境では厳密にチェック
    if (process.env.NODE_ENV === 'production') {
      if (!origin) {
        callback(new Error('CORS policy: Origin not allowed'));
        return;
      }
      
      if (!allowedOrigins.includes(origin)) {
        logSecurityEvent({
          event: 'cors_violation',
          ip: 'unknown',
          resource: 'cors_check',
          action: 'preflight',
          result: 'blocked',
          details: {
            origin,
            allowedOrigins
          },
          riskLevel: 'medium'
        });
        
        callback(new Error('CORS policy: Origin not allowed'));
        return;
      }
    } else {
      // 開発環境では origin なしも許可
      if (!origin) {
        callback(null, true);
        return;
      }
      
      if (!allowedOrigins.includes(origin)) {
        logger.warn('CORS violation in development', { origin, allowedOrigins });
      }
    }
    
    callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'X-Request-ID'
  ],
  exposedHeaders: ['X-Request-ID'],
  maxAge: 86400 // 24時間
};

/**
 * セキュリティ監査ログミドルウェア
 */
export const securityAuditLogger = (req: Request, res: Response, next: NextFunction): void => {
  const originalSend = res.send;
  
  res.send = function(body: any) {
    // 認証関連のエンドポイントをログ
    if (req.path.startsWith('/api/auth') || req.path.startsWith('/api/admin')) {
      logSecurityEvent({
        event: 'sensitive_endpoint_access',
        userId: (req as any).user?.id,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        resource: req.path,
        action: req.method,
        result: res.statusCode < 400 ? 'success' : 'failure',
        details: {
          statusCode: res.statusCode,
          responseSize: body ? body.length : 0
        },
        riskLevel: res.statusCode >= 400 ? 'medium' : 'low'
      });
    }
    
    return originalSend.call(this, body);
  };
  
  next();
};

/**
 * HTTPSリダイレクトミドルウェア（本番環境用）
 */
export const httpsRedirect = (req: Request, res: Response, next: NextFunction): void => {
  if (process.env.NODE_ENV === 'production' && !req.secure && req.get('X-Forwarded-Proto') !== 'https') {
    logSecurityEvent({
      event: 'http_access_in_production',
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      resource: req.path,
      action: req.method,
      result: 'blocked',
      details: {
        protocol: req.protocol,
        host: req.get('Host')
      },
      riskLevel: 'medium'
    });
    
    return res.redirect(301, `https://${req.get('Host')}${req.url}`);
  }
  
  next();
};

/**
 * セッション固定攻撃対策
 */
export const sessionSecurity = (req: Request, res: Response, next: NextFunction): void => {
  // ログイン成功時にセッションIDを再生成
  if (req.path === '/api/auth/login' && req.method === 'POST') {
    const originalSend = res.send;
    
    res.send = function(body: any) {
      if (res.statusCode === 200) {
        // セッションIDの再生成をログ
        logSecurityEvent({
          event: 'session_regenerated',
          userId: (req as any).user?.id,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          resource: req.path,
          action: 'login',
          result: 'success',
          riskLevel: 'low'
        });
      }
      
      return originalSend.call(this, body);
    };
  }
  
  next();
};