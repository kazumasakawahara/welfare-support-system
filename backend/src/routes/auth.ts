import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Joi from 'joi';
import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';
import { authenticateToken, AuthenticatedRequest } from '../middleware/auth';
import { auditLogger } from '../services/auditService';

const router = express.Router();
const prisma = new PrismaClient();

// バリデーションスキーマ
const registerSchema = Joi.object({
  username: Joi.string().alphanum().min(3).max(30).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(8).pattern(new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#\$%\^&\*])')).required(),
  firstName: Joi.string().min(1).max(50).required(),
  lastName: Joi.string().min(1).max(50).required(),
  role: Joi.string().valid('ADMIN', 'SUPPORTER', 'VIEWER').default('VIEWER'),
  districtId: Joi.string().uuid().optional()
});

const loginSchema = Joi.object({
  username: Joi.string().required(),
  password: Joi.string().required()
});

const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: Joi.string().min(8).pattern(new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#\$%\^&\*])')).required()
});

// ロール別権限定義
const rolePermissions = {
  ADMIN: [
    'users:create', 'users:read', 'users:update', 'users:delete',
    'clients:create', 'clients:read', 'clients:update', 'clients:delete',
    'records:create', 'records:read', 'records:update', 'records:delete',
    'graph:read', 'graph:update',
    'reports:read', 'reports:export',
    'audit:read'
  ],
  SUPPORTER: [
    'clients:create', 'clients:read', 'clients:update',
    'records:create', 'records:read', 'records:update',
    'graph:read', 'graph:update',
    'reports:read'
  ],
  VIEWER: [
    'clients:read',
    'records:read',
    'graph:read',
    'reports:read'
  ]
};

// JWTトークン生成
const generateToken = (user: any): string => {
  const payload = {
    id: user.id,
    username: user.username,
    role: user.role,
    permissions: rolePermissions[user.role as keyof typeof rolePermissions] || [],
    districtId: user.districtId
  };

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.sign(payload, secret, { 
    expiresIn: process.env.JWT_EXPIRES_IN || '24h'
  } as jwt.SignOptions);
};

/**
 * POST /api/auth/register
 * ユーザー登録
 */
router.post('/register', async (req, res) => {
  try {
    // バリデーション
    const { error, value } = registerSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'バリデーションエラー',
        details: error.details.map(d => d.message)
      });
    }

    const { username, email, password, firstName, lastName, role, districtId } = value;

    // 既存ユーザーチェック
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { username },
          { email }
        ]
      }
    });

    if (existingUser) {
      logger.warn('ユーザー登録失敗: 既存ユーザー', {
        username,
        email,
        ip: req.ip
      });

      return res.status(409).json({
        error: 'User Already Exists',
        message: 'ユーザー名またはメールアドレスが既に使用されています'
      });
    }

    // パスワードハッシュ化
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // 行政区の存在確認（指定された場合）
    if (districtId) {
      const district = await prisma.administrativeDistrict.findUnique({
        where: { id: districtId }
      });

      if (!district) {
        return res.status(400).json({
          error: 'Invalid District',
          message: '指定された行政区が存在しません'
        });
      }
    }

    // ユーザー作成
    const newUser = await prisma.user.create({
      data: {
        username,
        email,
        password: hashedPassword,
        firstName,
        lastName,
        role: role as any,
        districtId
      },
      select: {
        id: true,
        username: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        districtId: true,
        isActive: true,
        createdAt: true,
        district: {
          select: {
            id: true,
            districtName: true
          }
        }
      }
    });

    // 監査ログ記録
    await auditLogger.log({
      userId: newUser.id,
      action: 'USER_REGISTER',
      resource: 'user',
      resourceId: newUser.id,
      details: {
        username: newUser.username,
        role: newUser.role
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    logger.info('ユーザー登録成功', {
      userId: newUser.id,
      username: newUser.username,
      role: newUser.role,
      ip: req.ip
    });

    res.status(201).json({
      message: 'ユーザー登録が完了しました',
      user: newUser
    });

  } catch (error) {
    logger.error('ユーザー登録エラー', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      ip: req.ip
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'ユーザー登録中にエラーが発生しました'
    });
  }
});

/**
 * POST /api/auth/login
 * ユーザーログイン
 */
router.post('/login', async (req, res) => {
  try {
    // バリデーション
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'バリデーションエラー',
        details: error.details.map(d => d.message)
      });
    }

    const { username, password } = value;

    // ユーザー検索
    const user = await prisma.user.findUnique({
      where: { username },
      include: {
        district: {
          select: {
            id: true,
            districtName: true
          }
        }
      }
    });

    if (!user) {
      logger.warn('ログイン失敗: ユーザーが見つからない', {
        username,
        ip: req.ip
      });

      return res.status(401).json({
        error: 'Invalid Credentials',
        message: 'ユーザー名またはパスワードが正しくありません'
      });
    }

    // アクティブユーザーチェック
    if (!user.isActive) {
      logger.warn('ログイン失敗: 非アクティブユーザー', {
        userId: user.id,
        username: user.username,
        ip: req.ip
      });

      return res.status(401).json({
        error: 'Account Disabled',
        message: 'アカウントが無効化されています'
      });
    }

    // パスワード検証
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      logger.warn('ログイン失敗: パスワード不正', {
        userId: user.id,
        username: user.username,
        ip: req.ip
      });

      return res.status(401).json({
        error: 'Invalid Credentials',
        message: 'ユーザー名またはパスワードが正しくありません'
      });
    }

    // 最終ログイン時刻更新
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() }
    });

    // JWTトークン生成
    const token = generateToken(user);

    // 監査ログ記録
    await auditLogger.log({
      userId: user.id,
      action: 'USER_LOGIN',
      resource: 'user',
      resourceId: user.id,
      details: {
        username: user.username,
        role: user.role
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    logger.info('ログイン成功', {
      userId: user.id,
      username: user.username,
      role: user.role,
      ip: req.ip
    });

    // パスワードを除外してレスポンス
    const { password: _, ...userWithoutPassword } = user;

    res.json({
      message: 'ログインしました',
      token,
      user: {
        ...userWithoutPassword,
        permissions: rolePermissions[user.role as keyof typeof rolePermissions] || []
      }
    });

  } catch (error) {
    logger.error('ログインエラー', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      ip: req.ip
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'ログイン中にエラーが発生しました'
    });
  }
});

/**
 * POST /api/auth/logout
 * ユーザーログアウト
 */
router.post('/logout', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: '認証が必要です'
      });
    }

    // 監査ログ記録
    await auditLogger.log({
      userId: req.user.id,
      action: 'USER_LOGOUT',
      resource: 'user',
      resourceId: req.user.id,
      details: {
        username: req.user.username,
        role: req.user.role
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    logger.info('ログアウト', {
      userId: req.user.id,
      username: req.user.username,
      ip: req.ip
    });

    res.json({
      message: 'ログアウトしました'
    });

  } catch (error) {
    logger.error('ログアウトエラー', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      userId: req.user?.id,
      ip: req.ip
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'ログアウト中にエラーが発生しました'
    });
  }
});

/**
 * GET /api/auth/me
 * 現在のユーザー情報取得
 */
router.get('/me', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: '認証が必要です'
      });
    }

    // 最新のユーザー情報を取得
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        username: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        districtId: true,
        isActive: true,
        lastLogin: true,
        createdAt: true,
        updatedAt: true,
        district: {
          select: {
            id: true,
            districtName: true
          }
        }
      }
    });

    if (!user) {
      return res.status(404).json({
        error: 'User Not Found',
        message: 'ユーザーが見つかりません'
      });
    }

    res.json({
      user: {
        ...user,
        permissions: rolePermissions[user.role as keyof typeof rolePermissions] || []
      }
    });

  } catch (error) {
    logger.error('ユーザー情報取得エラー', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      userId: req.user?.id,
      ip: req.ip
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'ユーザー情報取得中にエラーが発生しました'
    });
  }
});

/**
 * PUT /api/auth/change-password
 * パスワード変更
 */
router.put('/change-password', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: '認証が必要です'
      });
    }

    // バリデーション
    const { error, value } = changePasswordSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'バリデーションエラー',
        details: error.details.map(d => d.message)
      });
    }

    const { currentPassword, newPassword } = value;

    // 現在のユーザー情報取得
    const user = await prisma.user.findUnique({
      where: { id: req.user.id }
    });

    if (!user) {
      return res.status(404).json({
        error: 'User Not Found',
        message: 'ユーザーが見つかりません'
      });
    }

    // 現在のパスワード検証
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isCurrentPasswordValid) {
      logger.warn('パスワード変更失敗: 現在のパスワードが不正', {
        userId: user.id,
        username: user.username,
        ip: req.ip
      });

      return res.status(400).json({
        error: 'Invalid Current Password',
        message: '現在のパスワードが正しくありません'
      });
    }

    // 新しいパスワードをハッシュ化
    const saltRounds = 12;
    const hashedNewPassword = await bcrypt.hash(newPassword, saltRounds);

    // パスワード更新
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedNewPassword }
    });

    // 監査ログ記録
    await auditLogger.log({
      userId: user.id,
      action: 'PASSWORD_CHANGE',
      resource: 'user',
      resourceId: user.id,
      details: {
        username: user.username
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    logger.info('パスワード変更成功', {
      userId: user.id,
      username: user.username,
      ip: req.ip
    });

    res.json({
      message: 'パスワードを変更しました'
    });

  } catch (error) {
    logger.error('パスワード変更エラー', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      userId: req.user?.id,
      ip: req.ip
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'パスワード変更中にエラーが発生しました'
    });
  }
});

export default router;