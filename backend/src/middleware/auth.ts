import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { logger } from '../utils/logger';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    username: string;
    role: 'admin' | 'supporter' | 'viewer';
    permissions: string[];
    districtId?: string;
  };
}

export interface JWTPayload {
  id: string;
  username: string;
  role: 'admin' | 'supporter' | 'viewer';
  permissions: string[];
  districtId?: string;
  iat?: number;
  exp?: number;
}

/**
 * JWT認証ミドルウェア
 * Authorizationヘッダーからトークンを検証し、ユーザー情報をリクエストに追加
 */
export const authenticateToken = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    logger.warn('認証トークンが提供されていません', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      path: req.path
    });
    res.status(401).json({
      error: 'Unauthorized',
      message: '認証トークンが必要です'
    });
    return;
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    logger.error('JWT_SECRETが設定されていません');
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'サーバー設定エラー'
    });
    return;
  }

  try {
    const decoded = jwt.verify(token, jwtSecret) as JWTPayload;
    req.user = {
      id: decoded.id,
      username: decoded.username,
      role: decoded.role,
      permissions: decoded.permissions,
      districtId: decoded.districtId
    };

    logger.info('ユーザー認証成功', {
      userId: decoded.id,
      username: decoded.username,
      role: decoded.role,
      path: req.path
    });

    next();
  } catch (error) {
    logger.warn('無効な認証トークン', {
      error: error instanceof Error ? error.message : 'Unknown error',
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      path: req.path
    });

    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        error: 'Token Expired',
        message: '認証トークンの有効期限が切れています'
      });
    } else if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        error: 'Invalid Token',
        message: '無効な認証トークンです'
      });
    } else {
      res.status(401).json({
        error: 'Unauthorized',
        message: '認証に失敗しました'
      });
    }
  }
};

/**
 * 権限チェックミドルウェア
 * 指定されたロールまたは権限を持つユーザーのみアクセス許可
 */
export const requireRole = (allowedRoles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Unauthorized',
        message: '認証が必要です'
      });
      return;
    }

    const hasRole = allowedRoles.includes(req.user.role);
    if (!hasRole) {
      logger.warn('権限不足でアクセス拒否', {
        userId: req.user.id,
        userRole: req.user.role,
        requiredRoles: allowedRoles,
        path: req.path
      });

      res.status(403).json({
        error: 'Forbidden',
        message: 'このリソースにアクセスする権限がありません'
      });
      return;
    }

    next();
  };
};

/**
 * 権限チェックミドルウェア（詳細権限）
 * 特定の権限を持つユーザーのみアクセス許可
 */
export const requirePermission = (requiredPermission: string) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Unauthorized',
        message: '認証が必要です'
      });
      return;
    }

    const hasPermission = req.user.permissions.includes(requiredPermission);
    if (!hasPermission) {
      logger.warn('権限不足でアクセス拒否', {
        userId: req.user.id,
        userPermissions: req.user.permissions,
        requiredPermission,
        path: req.path
      });

      res.status(403).json({
        error: 'Forbidden',
        message: 'このリソースにアクセスする権限がありません'
      });
      return;
    }

    next();
  };
};