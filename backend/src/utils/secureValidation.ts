import Joi from 'joi';
import { HandbookType, Gender, RecordType } from '@prisma/client';
import { logger } from './logger';

/**
 * セキュリティ強化されたバリデーションスキーマ
 * XSS、SQLインジェクション、その他の攻撃パターンを検出・防止
 */

// セキュリティ強化のためのカスタムバリデーション
const secureStringSchema = Joi.string().custom((value, helpers) => {
  // XSS攻撃パターンの検出
  const xssPatterns = [
    /<script[^>]*>.*?<\/script>/i,
    /javascript:/i,
    /on\w+\s*=/i,
    /<iframe[^>]*>.*?<\/iframe>/i,
    /eval\s*\(/i,
    /document\.cookie/i,
    /<object[^>]*>.*?<\/object>/i,
    /<embed[^>]*>.*?<\/embed>/i,
    /<link[^>]*>/i,
    /<meta[^>]*>/i
  ];
  
  for (const pattern of xssPatterns) {
    if (pattern.test(value)) {
      logger.warn('XSS attempt detected in input validation', {
        value: value.substring(0, 100),
        pattern: pattern.toString()
      });
      return helpers.error('string.xss');
    }
  }
  
  // SQL Injection パターンの検出
  const sqlPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|TRUNCATE|REPLACE)\b)/i,
    /(\b(OR|AND)\s+\d+\s*=\s*\d+)/i,
    /(\'|\"|;|--|\*|\/\*|\*\/)/,
    /(\b(SCRIPT|JAVASCRIPT|VBSCRIPT|ONLOAD|ONERROR)\b)/i,
    /(\bINTO\s+(OUTFILE|DUMPFILE)\b)/i,
    /(\bLOAD_FILE\s*\()/i,
    /(\bUNION\s+(ALL\s+)?SELECT)/i
  ];
  
  for (const pattern of sqlPatterns) {
    if (pattern.test(value)) {
      logger.warn('SQL injection attempt detected in input validation', {
        value: value.substring(0, 100),
        pattern: pattern.toString()
      });
      return helpers.error('string.sql');
    }
  }
  
  // Path Traversal パターンの検出
  const pathTraversalPatterns = [
    /\.\.\//,
    /\.\.\\/,
    /%2e%2e%2f/i,
    /%2e%2e%5c/i,
    /\.\.%2f/i,
    /\.\.%5c/i
  ];
  
  for (const pattern of pathTraversalPatterns) {
    if (pattern.test(value)) {
      logger.warn('Path traversal attempt detected in input validation', {
        value: value.substring(0, 100),
        pattern: pattern.toString()
      });
      return helpers.error('string.pathTraversal');
    }
  }
  
  // LDAP Injection パターンの検出
  const ldapPatterns = [
    /[()&|!]/,
    /\*[^a-zA-Z0-9]/,
    /\\\*/
  ];
  
  for (const pattern of ldapPatterns) {
    if (pattern.test(value)) {
      logger.warn('LDAP injection attempt detected in input validation', {
        value: value.substring(0, 100),
        pattern: pattern.toString()
      });
      return helpers.error('string.ldap');
    }
  }
  
  return value;
}, 'secure string validation').messages({
  'string.xss': 'XSS攻撃の可能性がある文字列が検出されました',
  'string.sql': 'SQLインジェクション攻撃の可能性がある文字列が検出されました',
  'string.pathTraversal': 'パストラバーサル攻撃の可能性がある文字列が検出されました',
  'string.ldap': 'LDAPインジェクション攻撃の可能性がある文字列が検出されました'
});

// 日本語文字列の検証（ひらがな、カタカナ、漢字、英数字のみ許可）
const japaneseStringSchema = secureStringSchema.pattern(/^[ひらがなカタカナ漢字ａ-ｚＡ-Ｚ０-９a-zA-Z0-9\s\-ー・（）()]+$/).messages({
  'string.pattern.base': '日本語、英数字、ハイフン、中点、括弧のみ使用できます'
});

// カタカナのみの検証
const katakanaOnlySchema = secureStringSchema.pattern(/^[ァ-ヶー\s]*$/).messages({
  'string.pattern.base': 'カタカナで入力してください'
});

// 電話番号の厳密な検証（日本の電話番号形式）
const phoneNumberSchema = secureStringSchema.pattern(/^(0\d{1,4}-\d{1,4}-\d{4}|0\d{9,10})$/).messages({
  'string.pattern.base': '正しい日本の電話番号形式で入力してください（例: 03-1234-5678 または 09012345678）'
});

// 郵便番号の検証（日本の郵便番号形式）
const postalCodeSchema = secureStringSchema.pattern(/^\d{3}-\d{4}$/).messages({
  'string.pattern.base': '正しい郵便番号形式で入力してください（例: 123-4567）'
});

// 手帳番号の検証（英数字とハイフンのみ）
const handbookNumberSchema = secureStringSchema.pattern(/^[A-Za-z0-9\-]+$/).messages({
  'string.pattern.base': '手帳番号は英数字とハイフンのみ使用できます'
});

// UUIDの厳密な検証
const strictUuidSchema = Joi.string().uuid({ version: 'uuidv4' }).required().messages({
  'string.guid': '有効なUUID v4形式である必要があります',
  'any.required': 'IDは必須です'
});

// 対象者作成用バリデーションスキーマ（セキュリティ強化版）
export const createClientSchema = Joi.object({
  firstName: japaneseStringSchema.min(1).max(50).required().messages({
    'string.empty': '名前（名）は必須です',
    'string.min': '名前（名）は1文字以上で入力してください',
    'string.max': '名前（名）は50文字以内で入力してください',
    'any.required': '名前（名）は必須です'
  }),
  lastName: japaneseStringSchema.min(1).max(50).required().messages({
    'string.empty': '名前（姓）は必須です',
    'string.min': '名前（姓）は1文字以上で入力してください',
    'string.max': '名前（姓）は50文字以内で入力してください',
    'any.required': '名前（姓）は必須です'
  }),
  firstNameKana: katakanaOnlySchema.max(50).allow('', null).messages({
    'string.max': '名前（名）カナは50文字以内で入力してください'
  }),
  lastNameKana: katakanaOnlySchema.max(50).allow('', null).messages({
    'string.max': '名前（姓）カナは50文字以内で入力してください'
  }),
  birthDate: Joi.date().max('now').min('1900-01-01').required().messages({
    'date.base': '生年月日は有効な日付で入力してください',
    'date.max': '生年月日は現在の日付以前で入力してください',
    'date.min': '生年月日は1900年以降で入力してください',
    'any.required': '生年月日は必須です'
  }),
  gender: Joi.string().valid(...Object.values(Gender)).required().messages({
    'any.only': '性別は有効な値を選択してください',
    'any.required': '性別は必須です'
  }),
  address: japaneseStringSchema.max(200).allow('', null).messages({
    'string.max': '住所は200文字以内で入力してください'
  }),
  postalCode: postalCodeSchema.allow('', null),
  phone: phoneNumberSchema.allow('', null),
  emergencyContact: secureStringSchema.max(100).allow('', null).messages({
    'string.max': '緊急連絡先は100文字以内で入力してください'
  }),
  guardianName: japaneseStringSchema.max(100).allow('', null).messages({
    'string.max': '保護者名は100文字以内で入力してください'
  }),
  guardianRelation: japaneseStringSchema.max(50).allow('', null).messages({
    'string.max': '保護者続柄は50文字以内で入力してください'
  }),
  guardianPhone: phoneNumberSchema.allow('', null),
  // 障害情報（オプション）
  disabilityInfo: Joi.object({
    handbookType: Joi.string().valid(...Object.values(HandbookType)).required().messages({
      'any.only': '手帳種別は有効な値を選択してください',
      'any.required': '手帳種別は必須です'
    }),
    handbookGrade: secureStringSchema.min(1).max(10).required().messages({
      'string.empty': '手帳等級は必須です',
      'string.min': '手帳等級は1文字以上で入力してください',
      'string.max': '手帳等級は10文字以内で入力してください',
      'any.required': '手帳等級は必須です'
    }),
    handbookNumber: handbookNumberSchema.max(50).allow('', null).messages({
      'string.max': '手帳番号は50文字以内で入力してください'
    }),
    handbookIssueDate: Joi.date().max('now').min('1900-01-01').required().messages({
      'date.base': '手帳交付日は有効な日付で入力してください',
      'date.max': '手帳交付日は現在の日付以前で入力してください',
      'date.min': '手帳交付日は1900年以降で入力してください',
      'any.required': '手帳交付日は必須です'
    }),
    handbookExpiryDate: Joi.date().min(Joi.ref('handbookIssueDate')).max(Joi.date().add(50, 'years')).allow(null).messages({
      'date.base': '手帳有効期限は有効な日付で入力してください',
      'date.min': '手帳有効期限は交付日以降で入力してください',
      'date.max': '手帳有効期限は現在から50年以内で入力してください'
    }),
    supportLevel: Joi.number().integer().min(1).max(6).allow(null).messages({
      'number.base': '支援区分は数値で入力してください',
      'number.integer': '支援区分は整数で入力してください',
      'number.min': '支援区分は1以上で入力してください',
      'number.max': '支援区分は6以下で入力してください'
    }),
    supportLevelIssueDate: Joi.date().max('now').min('1900-01-01').when('supportLevel', {
      is: Joi.exist(),
      then: Joi.required(),
      otherwise: Joi.allow(null)
    }).messages({
      'date.base': '支援区分認定日は有効な日付で入力してください',
      'date.max': '支援区分認定日は現在の日付以前で入力してください',
      'date.min': '支援区分認定日は1900年以降で入力してください',
      'any.required': '支援区分が設定されている場合、認定日は必須です'
    }),
    supportLevelExpiryDate: Joi.date().min(Joi.ref('supportLevelIssueDate')).max(Joi.date().add(10, 'years')).when('supportLevel', {
      is: Joi.exist(),
      then: Joi.required(),
      otherwise: Joi.allow(null)
    }).messages({
      'date.base': '支援区分有効期限は有効な日付で入力してください',
      'date.min': '支援区分有効期限は認定日以降で入力してください',
      'date.max': '支援区分有効期限は現在から10年以内で入力してください',
      'any.required': '支援区分が設定されている場合、有効期限は必須です'
    }),
    issuingAuthority: japaneseStringSchema.max(100).allow('', null).messages({
      'string.max': '交付機関は100文字以内で入力してください'
    }),
    medicalCondition: secureStringSchema.max(1000).allow('', null).messages({
      'string.max': '医学的状況は1000文字以内で入力してください'
    }),
    specialNeeds: secureStringSchema.max(1000).allow('', null).messages({
      'string.max': '特別な配慮事項は1000文字以内で入力してください'
    })
  }).allow(null)
});

// 対象者更新用バリデーションスキーマ（セキュリティ強化版）
export const updateClientSchema = createClientSchema.fork(
  ['firstName', 'lastName', 'birthDate', 'gender'],
  (schema) => schema.optional()
);

// 支援記録作成用バリデーションスキーマ（セキュリティ強化版）
export const createSupportRecordSchema = Joi.object({
  clientId: strictUuidSchema,
  recordDate: Joi.date().max('now').min('1900-01-01').required().messages({
    'date.base': '記録日は有効な日付で入力してください',
    'date.max': '記録日は現在の日付以前で入力してください',
    'date.min': '記録日は1900年以降で入力してください',
    'any.required': '記録日は必須です'
  }),
  recordType: Joi.string().valid(...Object.values(RecordType)).required().messages({
    'any.only': '記録種別は有効な値を選択してください',
    'any.required': '記録種別は必須です'
  }),
  title: secureStringSchema.min(1).max(200).required().messages({
    'string.empty': 'タイトルは必須です',
    'string.min': 'タイトルは1文字以上で入力してください',
    'string.max': 'タイトルは200文字以内で入力してください',
    'any.required': 'タイトルは必須です'
  }),
  content: secureStringSchema.min(1).max(10000).required().messages({
    'string.empty': '内容は必須です',
    'string.min': '内容は1文字以上で入力してください',
    'string.max': '内容は10000文字以内で入力してください',
    'any.required': '内容は必須です'
  }),
  tags: Joi.array().items(
    secureStringSchema.min(1).max(50).pattern(/^[ひらがなカタカナ漢字ａ-ｚＡ-Ｚ０-９a-zA-Z0-9\s\-ー・]+$/).messages({
      'string.empty': 'タグは空文字列にできません',
      'string.min': 'タグは1文字以上で入力してください',
      'string.max': 'タグは50文字以内で入力してください',
      'string.pattern.base': 'タグには日本語、英数字、ハイフン、中点のみ使用できます'
    })
  ).max(20).unique().default([]).messages({
    'array.max': 'タグは20個以内で設定してください',
    'array.unique': '重複するタグは設定できません'
  }),
  isImportant: Joi.boolean().default(false).messages({
    'boolean.base': '重要フラグはtrue/falseで指定してください'
  })
});

// 支援記録更新用バリデーションスキーマ（セキュリティ強化版）
export const updateSupportRecordSchema = createSupportRecordSchema.fork(
  ['clientId', 'recordDate', 'recordType', 'title', 'content'],
  (schema) => schema.optional()
);

// 検索用バリデーションスキーマ（セキュリティ強化版）
export const searchClientsSchema = Joi.object({
  name: secureStringSchema.max(100).allow('').messages({
    'string.max': '名前は100文字以内で入力してください'
  }),
  handbookType: Joi.string().valid(...Object.values(HandbookType), '').messages({
    'any.only': '手帳種別は有効な値を選択してください'
  }),
  supportLevel: Joi.number().integer().min(1).max(6).allow(null).messages({
    'number.base': '支援区分は数値で入力してください',
    'number.integer': '支援区分は整数で入力してください',
    'number.min': '支援区分は1以上で入力してください',
    'number.max': '支援区分は6以下で入力してください'
  }),
  ageMin: Joi.number().integer().min(0).max(150).allow(null).messages({
    'number.base': '最小年齢は数値で入力してください',
    'number.integer': '最小年齢は整数で入力してください',
    'number.min': '最小年齢は0以上で入力してください',
    'number.max': '最小年齢は150以下で入力してください'
  }),
  ageMax: Joi.number().integer().min(Joi.ref('ageMin')).max(150).allow(null).messages({
    'number.base': '最大年齢は数値で入力してください',
    'number.integer': '最大年齢は整数で入力してください',
    'number.min': '最大年齢は最小年齢以上で入力してください',
    'number.max': '最大年齢は150以下で入力してください'
  }),
  page: Joi.number().integer().min(1).max(1000).default(1).messages({
    'number.base': 'ページ番号は数値で入力してください',
    'number.integer': 'ページ番号は整数で入力してください',
    'number.min': 'ページ番号は1以上で入力してください',
    'number.max': 'ページ番号は1000以下で入力してください'
  }),
  limit: Joi.number().integer().min(1).max(100).default(20).messages({
    'number.base': '取得件数は数値で入力してください',
    'number.integer': '取得件数は整数で入力してください',
    'number.min': '取得件数は1以上で入力してください',
    'number.max': '取得件数は100以下で入力してください'
  }),
  sortBy: Joi.string().valid('name', 'birthDate', 'createdAt', 'updatedAt').default('createdAt').messages({
    'any.only': 'ソート項目は有効な値を選択してください'
  }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'any.only': 'ソート順は有効な値を選択してください'
  })
});

// 支援記録検索用バリデーションスキーマ（セキュリティ強化版）
export const searchSupportRecordsSchema = Joi.object({
  clientId: Joi.string().uuid().allow('').messages({
    'string.guid': '対象者IDは有効なUUIDである必要があります'
  }),
  recordType: Joi.string().valid(...Object.values(RecordType), '').messages({
    'any.only': '記録種別は有効な値を選択してください'
  }),
  tags: Joi.array().items(
    secureStringSchema.min(1).max(50)
  ).max(10).allow(null).messages({
    'array.base': 'タグは配列で指定してください',
    'array.max': '検索タグは10個以内で指定してください'
  }),
  dateFrom: Joi.date().min('1900-01-01').max('now').allow(null).messages({
    'date.base': '開始日は有効な日付で入力してください',
    'date.min': '開始日は1900年以降で入力してください',
    'date.max': '開始日は現在の日付以前で入力してください'
  }),
  dateTo: Joi.date().min(Joi.ref('dateFrom')).max('now').allow(null).messages({
    'date.base': '終了日は有効な日付で入力してください',
    'date.min': '終了日は開始日以降で入力してください',
    'date.max': '終了日は現在の日付以前で入力してください'
  }),
  isImportant: Joi.boolean().allow(null).messages({
    'boolean.base': '重要フラグはtrue/falseで指定してください'
  }),
  searchText: secureStringSchema.max(200).allow('').messages({
    'string.max': '検索テキストは200文字以内で入力してください'
  }),
  page: Joi.number().integer().min(1).max(1000).default(1).messages({
    'number.base': 'ページ番号は数値で入力してください',
    'number.integer': 'ページ番号は整数で入力してください',
    'number.min': 'ページ番号は1以上で入力してください',
    'number.max': 'ページ番号は1000以下で入力してください'
  }),
  limit: Joi.number().integer().min(1).max(100).default(20).messages({
    'number.base': '取得件数は数値で入力してください',
    'number.integer': '取得件数は整数で入力してください',
    'number.min': '取得件数は1以上で入力してください',
    'number.max': '取得件数は100以下で入力してください'
  }),
  sortBy: Joi.string().valid('recordDate', 'createdAt', 'updatedAt', 'title').default('recordDate').messages({
    'any.only': 'ソート項目は有効な値を選択してください'
  }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'any.only': 'ソート順は有効な値を選択してください'
  })
});

// ログイン用バリデーションスキーマ（セキュリティ強化版）
export const loginSchema = Joi.object({
  username: secureStringSchema.min(3).max(50).required().messages({
    'string.empty': 'ユーザー名は必須です',
    'string.min': 'ユーザー名は3文字以上で入力してください',
    'string.max': 'ユーザー名は50文字以内で入力してください',
    'any.required': 'ユーザー名は必須です'
  }),
  password: Joi.string().min(8).max(128).required().messages({
    'string.empty': 'パスワードは必須です',
    'string.min': 'パスワードは8文字以上で入力してください',
    'string.max': 'パスワードは128文字以内で入力してください',
    'any.required': 'パスワードは必須です'
  })
});

// パスワード変更用バリデーションスキーマ（セキュリティ強化版）
export const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required().messages({
    'string.empty': '現在のパスワードは必須です',
    'any.required': '現在のパスワードは必須です'
  }),
  newPassword: Joi.string().min(8).max(128).required().messages({
    'string.empty': '新しいパスワードは必須です',
    'string.min': '新しいパスワードは8文字以上で入力してください',
    'string.max': '新しいパスワードは128文字以内で入力してください',
    'any.required': '新しいパスワードは必須です'
  }),
  confirmPassword: Joi.string().valid(Joi.ref('newPassword')).required().messages({
    'any.only': 'パスワード確認が一致しません',
    'any.required': 'パスワード確認は必須です'
  })
});

// ファイルアップロード用バリデーションスキーマ
export const fileUploadSchema = Joi.object({
  filename: secureStringSchema.max(255).pattern(/^[^<>:"|?*\\\/]+$/).required().messages({
    'string.max': 'ファイル名は255文字以内で入力してください',
    'string.pattern.base': 'ファイル名に使用できない文字が含まれています',
    'any.required': 'ファイル名は必須です'
  }),
  mimetype: Joi.string().valid(
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'application/pdf', 'text/plain', 'text/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ).required().messages({
    'any.only': '許可されていないファイル形式です',
    'any.required': 'ファイル形式の指定は必須です'
  }),
  size: Joi.number().max(10485760).required().messages({ // 10MB
    'number.max': 'ファイルサイズは10MB以下である必要があります',
    'any.required': 'ファイルサイズの指定は必須です'
  })
});

// バリデーションヘルパー関数（セキュリティ強化版）
export function validateRequest<T>(schema: Joi.Schema<T>, data: any, options?: {
  allowUnknown?: boolean;
  stripUnknown?: boolean;
}): { error?: string; value?: T; details?: any[] } {
  const { error, value } = schema.validate(data, {
    abortEarly: false,
    stripUnknown: options?.stripUnknown ?? true,
    allowUnknown: options?.allowUnknown ?? false,
    convert: true,
    presence: 'required'
  });

  if (error) {
    const errorMessage = error.details.map(detail => detail.message).join(', ');
    logger.warn('Validation failed', {
      error: errorMessage,
      details: error.details,
      data: JSON.stringify(data).substring(0, 500) // 最初の500文字のみログ
    });
    
    return { 
      error: errorMessage, 
      details: error.details 
    };
  }

  return { value };
}

// セキュリティ監査用のバリデーション結果ログ
export function logValidationResult(
  schema: string, 
  success: boolean, 
  data: any, 
  error?: string
): void {
  logger.info('Validation result', {
    schema,
    success,
    dataSize: JSON.stringify(data).length,
    error: error?.substring(0, 200), // エラーメッセージの最初の200文字のみ
    timestamp: new Date().toISOString()
  });
}