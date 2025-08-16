import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
  code?: string;
}

/**
 * カスタムエラークラス
 */
export class CustomError extends Error implements AppError {
  public statusCode: number;
  public isOperational: boolean;
  public code?: string;

  constructor(message: string, statusCode: number = 500, isOperational: boolean = true, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.code = code;
    
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * バリデーションエラー作成ヘルパー
 */
export const createValidationError = (message: string, field?: string): CustomError => {
  const error = new CustomError(message, 400, true, 'VALIDATION_ERROR');
  if (field) {
    (error as any).field = field;
  }
  return error;
};

/**
 * 認証エラー作成ヘルパー
 */
export const createAuthError = (message: string = '認証に失敗しました'): CustomError => {
  return new CustomError(message, 401, true, 'AUTH_ERROR');
};

/**
 * 認可エラー作成ヘルパー
 */
export const createForbiddenError = (message: string = 'アクセス権限がありません'): CustomError => {
  return new CustomError(message, 403, true, 'FORBIDDEN_ERROR');
};

/**
 * リソース未発見エラー作成ヘルパー
 */
export const createNotFoundError = (resource: string = 'リソース'): CustomError => {
  return new CustomError(`${resource}が見つかりません`, 404, true, 'NOT_FOUND_ERROR');
};

/**
 * データベースエラーハンドラー
 */
const handleDatabaseError = (error: any): CustomError => {
  // Prisma エラー
  if (error.code === 'P2002') {
    return new CustomError('データの重複エラーが発生しました', 409, true, 'DUPLICATE_ERROR');
  }
  if (error.code === 'P2025') {
    return new CustomError('指定されたデータが見つかりません', 404, true, 'NOT_FOUND_ERROR');
  }
  if (error.code?.startsWith('P')) {
    return new CustomError('データベースエラーが発生しました', 500, true, 'DATABASE_ERROR');
  }

  // Neo4j エラー
  if (error.code === 'Neo.ClientError.Statement.SyntaxError') {
    return new CustomError('クエリの構文エラーです', 400, true, 'QUERY_SYNTAX_ERROR');
  }
  if (error.code?.startsWith('Neo.')) {
    return new CustomError('グラフデータベースエラーが発生しました', 500, true, 'GRAPH_DB_ERROR');
  }

  return new CustomError('データベースエラーが発生しました', 500, true, 'DATABASE_ERROR');
};

/**
 * JWTエラーハンドラー
 */
const handleJWTError = (error: any): CustomError => {
  if (error.name === 'TokenExpiredError') {
    return new CustomError('認証トークンの有効期限が切れています', 401, true, 'TOKEN_EXPIRED');
  }
  if (error.name === 'JsonWebTokenError') {
    return new CustomError('無効な認証トークンです', 401, true, 'INVALID_TOKEN');
  }
  return new CustomError('認証エラーが発生しました', 401, true, 'AUTH_ERROR');
};

/**
 * エラーレスポンス送信
 */
const sendErrorResponse = (error: AppError, req: Request, res: Response): void => {
  const statusCode = error.statusCode || 500;
  const isDevelopment = process.env.NODE_ENV === 'development';

  // エラーログ記録
  logger.error('API エラー', {
    message: error.message,
    statusCode,
    code: error.code,
    stack: isDevelopment ? error.stack : undefined,
    path: req.path,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: (req as any).user?.id
  });

  // レスポンス構築
  const errorResponse: any = {
    error: getErrorTitle(statusCode),
    message: error.message,
    timestamp: new Date().toISOString(),
    path: req.path
  };

  // 開発環境では詳細情報を追加
  if (isDevelopment) {
    errorResponse.stack = error.stack;
    errorResponse.code = error.code;
  }

  // バリデーションエラーの場合はフィールド情報を追加
  if (error.code === 'VALIDATION_ERROR' && (error as any).field) {
    errorResponse.field = (error as any).field;
  }

  res.status(statusCode).json(errorResponse);
};

/**
 * ステータスコードに応じたエラータイトル取得
 */
const getErrorTitle = (statusCode: number): string => {
  switch (statusCode) {
    case 400: return 'Bad Request';
    case 401: return 'Unauthorized';
    case 403: return 'Forbidden';
    case 404: return 'Not Found';
    case 409: return 'Conflict';
    case 422: return 'Unprocessable Entity';
    case 429: return 'Too Many Requests';
    case 500: return 'Internal Server Error';
    case 502: return 'Bad Gateway';
    case 503: return 'Service Unavailable';
    default: return 'Error';
  }
};

/**
 * メインエラーハンドリングミドルウェア
 */
export const errorHandler = (
  error: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  let processedError: AppError;

  // 既にAppErrorの場合はそのまま使用
  if ((error as AppError).statusCode) {
    processedError = error as AppError;
  } else {
    // 特定のエラータイプに応じて処理
    if (error.name === 'ValidationError') {
      processedError = createValidationError(error.message);
    } else if (error.name?.includes('JWT') || error.name?.includes('Token')) {
      processedError = handleJWTError(error);
    } else if ((error as any).code?.startsWith('P') || (error as any).code?.startsWith('Neo.')) {
      processedError = handleDatabaseError(error);
    } else {
      // 一般的なエラー
      processedError = new CustomError(
        process.env.NODE_ENV === 'development' ? error.message : 'サーバーエラーが発生しました',
        500,
        false
      );
    }
  }

  sendErrorResponse(processedError, req, res);
};

/**
 * 404エラーハンドラー
 */
export const notFoundHandler = (req: Request, res: Response): void => {
  const error = createNotFoundError(`ルート ${req.originalUrl}`);
  sendErrorResponse(error, req, res);
};

/**
 * 非同期エラーキャッチャー
 */
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};