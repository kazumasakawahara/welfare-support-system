import winston from 'winston';
import path from 'path';

// ログレベル定義
const logLevels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// ログ色設定
const logColors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
};

winston.addColors(logColors);

// カスタムフォーマット
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.colorize({ all: true }),
  winston.format.printf((info) => {
    if (info.stack) {
      return `${info.timestamp} ${info.level}: ${info.message}\n${info.stack}`;
    }
    return `${info.timestamp} ${info.level}: ${info.message}`;
  })
);

// ファイル用フォーマット（色なし）
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// ログディレクトリ
const logDir = path.join(process.cwd(), 'logs');

// トランスポート設定
const transports: winston.transport[] = [
  // コンソール出力
  new winston.transports.Console({
    format: logFormat,
  }),
  
  // エラーログファイル
  new winston.transports.File({
    filename: path.join(logDir, 'error.log'),
    level: 'error',
    format: fileFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
  }),
  
  // 全ログファイル
  new winston.transports.File({
    filename: path.join(logDir, 'combined.log'),
    format: fileFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
  }),
];

// 本番環境では詳細ログを追加
if (process.env.NODE_ENV === 'production') {
  transports.push(
    new winston.transports.File({
      filename: path.join(logDir, 'access.log'),
      level: 'http',
      format: fileFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 10,
    })
  );
}

// ロガー作成
export const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'development' ? 'debug' : 'info',
  levels: logLevels,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports,
  exitOnError: false,
});

// 開発環境でのデバッグ情報
if (process.env.NODE_ENV === 'development') {
  logger.debug('Logger initialized', {
    level: logger.level,
    transports: transports.length,
  });
}

/**
 * HTTPリクエストログ用のMorganストリーム
 */
export const morganStream = {
  write: (message: string) => {
    logger.http(message.substring(0, message.lastIndexOf('\n')));
  },
};

/**
 * 構造化ログ用ヘルパー関数
 */
export const logWithContext = (
  level: 'error' | 'warn' | 'info' | 'debug',
  message: string,
  context?: Record<string, any>
) => {
  logger.log(level, message, context);
};

/**
 * セキュリティ関連ログ
 */
export const securityLogger = {
  loginAttempt: (username: string, ip: string, success: boolean) => {
    logger.info('ログイン試行', {
      username,
      ip,
      success,
      type: 'security',
      event: 'login_attempt'
    });
  },
  
  accessDenied: (userId: string, resource: string, ip: string) => {
    logger.warn('アクセス拒否', {
      userId,
      resource,
      ip,
      type: 'security',
      event: 'access_denied'
    });
  },
  
  suspiciousActivity: (description: string, ip: string, userAgent?: string) => {
    logger.warn('疑わしい活動', {
      description,
      ip,
      userAgent,
      type: 'security',
      event: 'suspicious_activity'
    });
  }
};

/**
 * データベース操作ログ
 */
export const dbLogger = {
  query: (operation: string, table: string, duration?: number) => {
    logger.debug('データベース操作', {
      operation,
      table,
      duration,
      type: 'database'
    });
  },
  
  error: (operation: string, error: string, query?: string) => {
    logger.error('データベースエラー', {
      operation,
      error,
      query,
      type: 'database'
    });
  }
};

/**
 * API操作ログ
 */
export const apiLogger = {
  request: (method: string, path: string, userId?: string, ip?: string) => {
    logger.info('API リクエスト', {
      method,
      path,
      userId,
      ip,
      type: 'api'
    });
  },
  
  response: (method: string, path: string, statusCode: number, duration?: number) => {
    logger.info('API レスポンス', {
      method,
      path,
      statusCode,
      duration,
      type: 'api'
    });
  }
};