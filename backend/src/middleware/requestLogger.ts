import { Request, Response, NextFunction } from 'express';
import morgan from 'morgan';
import { logger, morganStream, apiLogger } from '../utils/logger';
import { AuthenticatedRequest } from './auth';

/**
 * カスタムMorganトークン定義
 */
morgan.token('id', (req: Request) => {
  return (req as any).id || 'unknown';
});

morgan.token('user-id', (req: AuthenticatedRequest) => {
  return req.user?.id || 'anonymous';
});

morgan.token('user-role', (req: AuthenticatedRequest) => {
  return req.user?.role || 'none';
});

morgan.token('real-ip', (req: Request) => {
  return req.headers['x-forwarded-for'] as string || 
         req.headers['x-real-ip'] as string || 
         req.connection.remoteAddress || 
         req.ip;
});

/**
 * リクエストID生成ミドルウェア
 */
export const requestId = (req: Request, res: Response, next: NextFunction): void => {
  const id = Math.random().toString(36).substring(2, 15) + 
             Math.random().toString(36).substring(2, 15);
  (req as any).id = id;
  res.setHeader('X-Request-ID', id);
  next();
};

/**
 * 開発環境用の詳細ログフォーマット
 */
const developmentFormat = ':id :method :url :status :res[content-length] - :response-time ms - :user-id (:user-role) - :real-ip';

/**
 * 本番環境用のログフォーマット
 */
const productionFormat = ':id :remote-addr - :remote-user [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent" :response-time ms :user-id';

/**
 * Morgan HTTPログミドルウェア
 */
export const httpLogger = morgan(
  process.env.NODE_ENV === 'development' ? developmentFormat : productionFormat,
  {
    stream: morganStream,
    skip: (req: Request, res: Response) => {
      // ヘルスチェックエンドポイントはログをスキップ
      return req.path === '/api/health' && res.statusCode < 400;
    }
  }
);

/**
 * 詳細リクエストログミドルウェア
 */
export const detailedRequestLogger = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const startTime = Date.now();
  const requestId = (req as any).id;

  // リクエスト開始ログ
  logger.info('リクエスト開始', {
    requestId,
    method: req.method,
    url: req.url,
    path: req.path,
    query: req.query,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: req.user?.id,
    userRole: req.user?.role,
    contentType: req.get('Content-Type'),
    contentLength: req.get('Content-Length'),
    timestamp: new Date().toISOString()
  });

  // レスポンス完了時のログ
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const statusCode = res.statusCode;

    logger.info('リクエスト完了', {
      requestId,
      method: req.method,
      url: req.url,
      path: req.path,
      statusCode,
      duration,
      contentLength: res.get('Content-Length'),
      userId: req.user?.id,
      userRole: req.user?.role,
      timestamp: new Date().toISOString()
    });

    // API操作ログ
    apiLogger.response(req.method, req.path, statusCode, duration);

    // エラーレスポンスの場合は警告ログ
    if (statusCode >= 400) {
      logger.warn('エラーレスポンス', {
        requestId,
        method: req.method,
        url: req.url,
        statusCode,
        duration,
        userId: req.user?.id,
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });
    }
  });

  // レスポンスエラー時のログ
  res.on('error', (error) => {
    logger.error('レスポンスエラー', {
      requestId,
      method: req.method,
      url: req.url,
      error: error.message,
      stack: error.stack,
      userId: req.user?.id,
      timestamp: new Date().toISOString()
    });
  });

  next();
};

/**
 * セキュリティ関連リクエストログ
 */
export const securityRequestLogger = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const sensitiveEndpoints = ['/api/auth', '/api/users', '/api/admin'];
  const isSensitive = sensitiveEndpoints.some(endpoint => req.path.startsWith(endpoint));

  if (isSensitive) {
    logger.info('セキュリティ関連リクエスト', {
      method: req.method,
      path: req.path,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: req.user?.id,
      userRole: req.user?.role,
      timestamp: new Date().toISOString(),
      type: 'security'
    });
  }

  next();
};

/**
 * 大容量リクエスト監視
 */
export const largeRequestLogger = (req: Request, res: Response, next: NextFunction): void => {
  const contentLength = parseInt(req.get('Content-Length') || '0', 10);
  const threshold = 1024 * 1024; // 1MB

  if (contentLength > threshold) {
    logger.warn('大容量リクエスト検出', {
      method: req.method,
      path: req.path,
      contentLength,
      threshold,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      timestamp: new Date().toISOString()
    });
  }

  next();
};

/**
 * 疑わしい活動検出
 */
export const suspiciousActivityLogger = (req: Request, res: Response, next: NextFunction): void => {
  const suspiciousPatterns = [
    /\.\./,  // ディレクトリトラバーサル
    /<script/i,  // XSS
    /union.*select/i,  // SQL injection
    /javascript:/i,  // JavaScript injection
  ];

  const url = req.url;
  const userAgent = req.get('User-Agent') || '';
  
  const isSuspicious = suspiciousPatterns.some(pattern => 
    pattern.test(url) || pattern.test(userAgent)
  );

  if (isSuspicious) {
    logger.warn('疑わしい活動検出', {
      method: req.method,
      url,
      userAgent,
      ip: req.ip,
      timestamp: new Date().toISOString(),
      type: 'security',
      event: 'suspicious_request'
    });
  }

  next();
};