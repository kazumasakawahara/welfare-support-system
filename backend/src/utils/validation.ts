import Joi from 'joi';
import { HandbookType, Gender, RecordType } from '@prisma/client';
import { logger } from './logger';

// セキュリティ強化のためのカスタムバリデーション
const secureStringSchema = Joi.string().custom((value, helpers) => {
  // XSS攻撃パターンの検出
  const xssPatterns = [
    /<script[^>]*>.*?<\/script>/i,
    /javascript:/i,
    /on\w+\s*=/i,
    /<iframe[^>]*>.*?<\/iframe>/i,
    /eval\s*\(/i,
    /document\.cookie/i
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
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b)/i,
    /(\b(OR|AND)\s+\d+\s*=\s*\d+)/i,
    /(\'|\"|;|--|\*|\/\*|\*\/)/,
    /(\b(SCRIPT|JAVASCRIPT|VBSCRIPT|ONLOAD|ONERROR)\b)/i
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
  
  return value;
}, 'secure string validation').messages({
  'string.xss': 'XSS攻撃の可能性がある文字列が検出されました',
  'string.sql': 'SQLインジェクション攻撃の可能性がある文字列が検出されました'
});

// 日本語文字列の検証（ひらがな、カタカナ、漢字、英数字のみ許可）
const japaneseStringSchema = Joi.string().pattern(/^[ひらがなカタカナ漢字ａ-ｚＡ-Ｚ０-９a-zA-Z0-9\s\-ー・]+$/).messages({
  'string.pattern.base': '日本語、英数字、ハイフン、中点のみ使用できます'
});

// 電話番号の厳密な検証（日本の電話番号形式）
const phoneNumberSchema = Joi.string().pattern(/^(0\d{1,4}-\d{1,4}-\d{4}|0\d{9,10})$/).messages({
  'string.pattern.base': '正しい日本の電話番号形式で入力してください（例: 03-1234-5678 または 09012345678）'
});

// 郵便番号の検証（日本の郵便番号形式）
const postalCodeSchema = Joi.string().pattern(/^\d{3}-\d{4}$/).messages({
  'string.pattern.base': '正しい郵便番号形式で入力してください（例: 123-4567）'
});

// 対象者作成用バリデーションスキーマ
export const createClientSchema = Joi.object({
  firstName: secureStringSchema.concat(japaneseStringSchema).min(1).max(50).required().messages({
    'string.empty': '名前（名）は必須です',
    'string.min': '名前（名）は1文字以上で入力してください',
    'string.max': '名前（名）は50文字以内で入力してください',
    'any.required': '名前（名）は必須です'
  }),
  lastName: secureStringSchema.concat(japaneseStringSchema).min(1).max(50).required().messages({
    'string.empty': '名前（姓）は必須です',
    'string.min': '名前（姓）は1文字以上で入力してください',
    'string.max': '名前（姓）は50文字以内で入力してください',
    'any.required': '名前（姓）は必須です'
  }),
  firstNameKana: secureStringSchema.pattern(/^[ァ-ヶー\s]*$/).max(50).allow('', null).messages({
    'string.max': '名前（名）カナは50文字以内で入力してください',
    'string.pattern.base': 'カタカナで入力してください'
  }),
  lastNameKana: secureStringSchema.pattern(/^[ァ-ヶー\s]*$/).max(50).allow('', null).messages({
    'string.max': '名前（姓）カナは50文字以内で入力してください',
    'string.pattern.base': 'カタカナで入力してください'
  }),
  birthDate: Joi.date().max('now').required().messages({
    'date.base': '生年月日は有効な日付で入力してください',
    'date.max': '生年月日は現在の日付以前で入力してください',
    'any.required': '生年月日は必須です'
  }),
  gender: Joi.string().valid(...Object.values(Gender)).required().messages({
    'any.only': '性別は有効な値を選択してください',
    'any.required': '性別は必須です'
  }),
  address: Joi.string().max(200).allow('', null).messages({
    'string.max': '住所は200文字以内で入力してください'
  }),
  phone: Joi.string().pattern(/^[0-9\-\+\(\)\s]+$/).max(20).allow('', null).messages({
    'string.pattern.base': '電話番号は有効な形式で入力してください',
    'string.max': '電話番号は20文字以内で入力してください'
  }),
  emergencyContact: Joi.string().max(100).allow('', null).messages({
    'string.max': '緊急連絡先は100文字以内で入力してください'
  }),
  guardianName: Joi.string().max(100).allow('', null).messages({
    'string.max': '保護者名は100文字以内で入力してください'
  }),
  guardianRelation: Joi.string().max(50).allow('', null).messages({
    'string.max': '保護者続柄は50文字以内で入力してください'
  }),
  guardianPhone: Joi.string().pattern(/^[0-9\-\+\(\)\s]+$/).max(20).allow('', null).messages({
    'string.pattern.base': '保護者電話番号は有効な形式で入力してください',
    'string.max': '保護者電話番号は20文字以内で入力してください'
  }),
  // 障害情報（オプション）
  disabilityInfo: Joi.object({
    handbookType: Joi.string().valid(...Object.values(HandbookType)).required().messages({
      'any.only': '手帳種別は有効な値を選択してください',
      'any.required': '手帳種別は必須です'
    }),
    handbookGrade: Joi.string().min(1).max(10).required().messages({
      'string.empty': '手帳等級は必須です',
      'string.min': '手帳等級は1文字以上で入力してください',
      'string.max': '手帳等級は10文字以内で入力してください',
      'any.required': '手帳等級は必須です'
    }),
    handbookNumber: Joi.string().max(50).allow('', null).messages({
      'string.max': '手帳番号は50文字以内で入力してください'
    }),
    handbookIssueDate: Joi.date().max('now').required().messages({
      'date.base': '手帳交付日は有効な日付で入力してください',
      'date.max': '手帳交付日は現在の日付以前で入力してください',
      'any.required': '手帳交付日は必須です'
    }),
    handbookExpiryDate: Joi.date().min(Joi.ref('handbookIssueDate')).allow(null).messages({
      'date.base': '手帳有効期限は有効な日付で入力してください',
      'date.min': '手帳有効期限は交付日以降で入力してください'
    }),
    supportLevel: Joi.number().integer().min(1).max(6).allow(null).messages({
      'number.base': '支援区分は数値で入力してください',
      'number.integer': '支援区分は整数で入力してください',
      'number.min': '支援区分は1以上で入力してください',
      'number.max': '支援区分は6以下で入力してください'
    }),
    supportLevelIssueDate: Joi.date().max('now').when('supportLevel', {
      is: Joi.exist(),
      then: Joi.required(),
      otherwise: Joi.allow(null)
    }).messages({
      'date.base': '支援区分認定日は有効な日付で入力してください',
      'date.max': '支援区分認定日は現在の日付以前で入力してください',
      'any.required': '支援区分が設定されている場合、認定日は必須です'
    }),
    supportLevelExpiryDate: Joi.date().min(Joi.ref('supportLevelIssueDate')).when('supportLevel', {
      is: Joi.exist(),
      then: Joi.required(),
      otherwise: Joi.allow(null)
    }).messages({
      'date.base': '支援区分有効期限は有効な日付で入力してください',
      'date.min': '支援区分有効期限は認定日以降で入力してください',
      'any.required': '支援区分が設定されている場合、有効期限は必須です'
    }),
    issuingAuthority: Joi.string().max(100).allow('', null).messages({
      'string.max': '交付機関は100文字以内で入力してください'
    }),
    medicalCondition: Joi.string().max(500).allow('', null).messages({
      'string.max': '医学的状況は500文字以内で入力してください'
    }),
    specialNeeds: Joi.string().max(500).allow('', null).messages({
      'string.max': '特別な配慮事項は500文字以内で入力してください'
    })
  }).allow(null)
});

// 対象者更新用バリデーションスキーマ
export const updateClientSchema = Joi.object({
  firstName: Joi.string().min(1).max(50).messages({
    'string.empty': '名前（名）は必須です',
    'string.min': '名前（名）は1文字以上で入力してください',
    'string.max': '名前（名）は50文字以内で入力してください'
  }),
  lastName: Joi.string().min(1).max(50).messages({
    'string.empty': '名前（姓）は必須です',
    'string.min': '名前（姓）は1文字以上で入力してください',
    'string.max': '名前（姓）は50文字以内で入力してください'
  }),
  firstNameKana: Joi.string().max(50).allow('', null).messages({
    'string.max': '名前（名）カナは50文字以内で入力してください'
  }),
  lastNameKana: Joi.string().max(50).allow('', null).messages({
    'string.max': '名前（姓）カナは50文字以内で入力してください'
  }),
  birthDate: Joi.date().max('now').messages({
    'date.base': '生年月日は有効な日付で入力してください',
    'date.max': '生年月日は現在の日付以前で入力してください'
  }),
  gender: Joi.string().valid(...Object.values(Gender)).messages({
    'any.only': '性別は有効な値を選択してください'
  }),
  address: Joi.string().max(200).allow('', null).messages({
    'string.max': '住所は200文字以内で入力してください'
  }),
  phone: Joi.string().pattern(/^[0-9\-\+\(\)\s]+$/).max(20).allow('', null).messages({
    'string.pattern.base': '電話番号は有効な形式で入力してください',
    'string.max': '電話番号は20文字以内で入力してください'
  }),
  emergencyContact: Joi.string().max(100).allow('', null).messages({
    'string.max': '緊急連絡先は100文字以内で入力してください'
  }),
  guardianName: Joi.string().max(100).allow('', null).messages({
    'string.max': '保護者名は100文字以内で入力してください'
  }),
  guardianRelation: Joi.string().max(50).allow('', null).messages({
    'string.max': '保護者続柄は50文字以内で入力してください'
  }),
  guardianPhone: Joi.string().pattern(/^[0-9\-\+\(\)\s]+$/).max(20).allow('', null).messages({
    'string.pattern.base': '保護者電話番号は有効な形式で入力してください',
    'string.max': '保護者電話番号は20文字以内で入力してください'
  }),
  // 障害情報（オプション）
  disabilityInfo: Joi.object({
    handbookType: Joi.string().valid(...Object.values(HandbookType)).messages({
      'any.only': '手帳種別は有効な値を選択してください'
    }),
    handbookGrade: Joi.string().min(1).max(10).messages({
      'string.empty': '手帳等級は必須です',
      'string.min': '手帳等級は1文字以上で入力してください',
      'string.max': '手帳等級は10文字以内で入力してください'
    }),
    handbookNumber: Joi.string().max(50).allow('', null).messages({
      'string.max': '手帳番号は50文字以内で入力してください'
    }),
    handbookIssueDate: Joi.date().max('now').messages({
      'date.base': '手帳交付日は有効な日付で入力してください',
      'date.max': '手帳交付日は現在の日付以前で入力してください'
    }),
    handbookExpiryDate: Joi.date().min(Joi.ref('handbookIssueDate')).allow(null).messages({
      'date.base': '手帳有効期限は有効な日付で入力してください',
      'date.min': '手帳有効期限は交付日以降で入力してください'
    }),
    supportLevel: Joi.number().integer().min(1).max(6).allow(null).messages({
      'number.base': '支援区分は数値で入力してください',
      'number.integer': '支援区分は整数で入力してください',
      'number.min': '支援区分は1以上で入力してください',
      'number.max': '支援区分は6以下で入力してください'
    }),
    supportLevelIssueDate: Joi.date().max('now').when('supportLevel', {
      is: Joi.exist(),
      then: Joi.required(),
      otherwise: Joi.allow(null)
    }).messages({
      'date.base': '支援区分認定日は有効な日付で入力してください',
      'date.max': '支援区分認定日は現在の日付以前で入力してください',
      'any.required': '支援区分が設定されている場合、認定日は必須です'
    }),
    supportLevelExpiryDate: Joi.date().min(Joi.ref('supportLevelIssueDate')).when('supportLevel', {
      is: Joi.exist(),
      then: Joi.required(),
      otherwise: Joi.allow(null)
    }).messages({
      'date.base': '支援区分有効期限は有効な日付で入力してください',
      'date.min': '支援区分有効期限は認定日以降で入力してください',
      'any.required': '支援区分が設定されている場合、有効期限は必須です'
    }),
    issuingAuthority: Joi.string().max(100).allow('', null).messages({
      'string.max': '交付機関は100文字以内で入力してください'
    }),
    medicalCondition: Joi.string().max(500).allow('', null).messages({
      'string.max': '医学的状況は500文字以内で入力してください'
    }),
    specialNeeds: Joi.string().max(500).allow('', null).messages({
      'string.max': '特別な配慮事項は500文字以内で入力してください'
    })
  }).allow(null)
});

// 対象者検索用バリデーションスキーマ
export const searchClientsSchema = Joi.object({
  name: Joi.string().max(100).allow('').messages({
    'string.max': '名前は100文字以内で入力してください'
  }),
  ward: Joi.string().max(50).allow('').messages({
    'string.max': '区名は50文字以内で入力してください'
  }),
  address: Joi.string().max(200).allow('').messages({
    'string.max': '住所は200文字以内で入力してください'
  }),
  clientCode: Joi.string().max(50).allow('').messages({
    'string.max': '対象者コードは50文字以内で入力してください'
  }),
  handbookType: Joi.string().valid(...Object.values(HandbookType)).allow('').messages({
    'any.only': '手帳種別は有効な値を選択してください'
  }),
  handbookGrade: Joi.string().max(10).allow('').messages({
    'string.max': '手帳等級は10文字以内で入力してください'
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
  ageMax: Joi.number().integer().min(0).max(150).allow(null).messages({
    'number.base': '最大年齢は数値で入力してください',
    'number.integer': '最大年齢は整数で入力してください',
    'number.min': '最大年齢は0以上で入力してください',
    'number.max': '最大年齢は150以下で入力してください'
  }),
  expiryStatus: Joi.string().valid('expiring_soon', 'handbook_expiring', 'support_level_expiring', 'expired').allow('').messages({
    'any.only': '期限状況は有効な値を選択してください'
  }),
  expiryAlert: Joi.boolean().allow(null).messages({
    'boolean.base': '緊急アラートフラグはtrue/falseで指定してください'
  }),
  expiryDays: Joi.number().integer().min(1).max(365).default(90).messages({
    'number.base': '期限日数は数値で入力してください',
    'number.integer': '期限日数は整数で入力してください',
    'number.min': '期限日数は1以上で入力してください',
    'number.max': '期限日数は365以下で入力してください'
  }),
  hasDisabilityInfo: Joi.boolean().allow(null).messages({
    'boolean.base': '障害情報有無フラグはtrue/falseで指定してください'
  }),
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'ページ番号は数値で入力してください',
    'number.integer': 'ページ番号は整数で入力してください',
    'number.min': 'ページ番号は1以上で入力してください'
  }),
  limit: Joi.number().integer().min(1).max(100).default(20).messages({
    'number.base': '取得件数は数値で入力してください',
    'number.integer': '取得件数は整数で入力してください',
    'number.min': '取得件数は1以上で入力してください',
    'number.max': '取得件数は100以下で入力してください'
  }),
  sortBy: Joi.string().valid('name', 'birthDate', 'createdAt', 'updatedAt', 'clientCode').default('createdAt').messages({
    'any.only': 'ソート項目は有効な値を選択してください'
  }),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc').messages({
    'any.only': 'ソート順は有効な値を選択してください'
  })
});

// UUIDバリデーション
export const uuidSchema = Joi.string().uuid().required().messages({
  'string.guid': '有効なIDを指定してください',
  'any.required': 'IDは必須です'
});

// 支援記録作成用バリデーションスキーマ
export const createSupportRecordSchema = Joi.object({
  clientId: Joi.string().uuid().required().messages({
    'string.guid': '対象者IDは有効なUUIDである必要があります',
    'any.required': '対象者IDは必須です'
  }),
  recordDate: Joi.date().max('now').required().messages({
    'date.base': '記録日は有効な日付で入力してください',
    'date.max': '記録日は現在の日付以前で入力してください',
    'any.required': '記録日は必須です'
  }),
  recordType: Joi.string().valid(...Object.values(RecordType)).required().messages({
    'any.only': '記録種別は有効な値を選択してください',
    'any.required': '記録種別は必須です'
  }),
  title: Joi.string().min(1).max(200).required().messages({
    'string.empty': 'タイトルは必須です',
    'string.min': 'タイトルは1文字以上で入力してください',
    'string.max': 'タイトルは200文字以内で入力してください',
    'any.required': 'タイトルは必須です'
  }),
  content: Joi.string().min(1).max(5000).required().messages({
    'string.empty': '内容は必須です',
    'string.min': '内容は1文字以上で入力してください',
    'string.max': '内容は5000文字以内で入力してください',
    'any.required': '内容は必須です'
  }),
  tags: Joi.array().items(
    Joi.string().min(1).max(50).messages({
      'string.empty': 'タグは空文字列にできません',
      'string.min': 'タグは1文字以上で入力してください',
      'string.max': 'タグは50文字以内で入力してください'
    })
  ).max(20).default([]).messages({
    'array.max': 'タグは20個以内で設定してください'
  }),
  isImportant: Joi.boolean().default(false).messages({
    'boolean.base': '重要フラグはtrue/falseで指定してください'
  })
});

// 支援記録更新用バリデーションスキーマ
export const updateSupportRecordSchema = Joi.object({
  recordDate: Joi.date().max('now').messages({
    'date.base': '記録日は有効な日付で入力してください',
    'date.max': '記録日は現在の日付以前で入力してください'
  }),
  recordType: Joi.string().valid(...Object.values(RecordType)).messages({
    'any.only': '記録種別は有効な値を選択してください'
  }),
  title: Joi.string().min(1).max(200).messages({
    'string.empty': 'タイトルは必須です',
    'string.min': 'タイトルは1文字以上で入力してください',
    'string.max': 'タイトルは200文字以内で入力してください'
  }),
  content: Joi.string().min(1).max(5000).messages({
    'string.empty': '内容は必須です',
    'string.min': '内容は1文字以上で入力してください',
    'string.max': '内容は5000文字以内で入力してください'
  }),
  tags: Joi.array().items(
    Joi.string().min(1).max(50).messages({
      'string.empty': 'タグは空文字列にできません',
      'string.min': 'タグは1文字以上で入力してください',
      'string.max': 'タグは50文字以内で入力してください'
    })
  ).max(20).messages({
    'array.max': 'タグは20個以内で設定してください'
  }),
  isImportant: Joi.boolean().messages({
    'boolean.base': '重要フラグはtrue/falseで指定してください'
  })
});

// 支援記録検索用バリデーションスキーマ
export const searchSupportRecordsSchema = Joi.object({
  clientId: Joi.string().uuid().allow('').messages({
    'string.guid': '対象者IDは有効なUUIDである必要があります'
  }),
  recordType: Joi.string().valid(...Object.values(RecordType)).allow('').messages({
    'any.only': '記録種別は有効な値を選択してください'
  }),
  tags: Joi.array().items(
    Joi.string().min(1).max(50)
  ).allow(null).messages({
    'array.base': 'タグは配列で指定してください'
  }),
  dateFrom: Joi.date().allow(null).messages({
    'date.base': '開始日は有効な日付で入力してください'
  }),
  dateTo: Joi.date().min(Joi.ref('dateFrom')).allow(null).messages({
    'date.base': '終了日は有効な日付で入力してください',
    'date.min': '終了日は開始日以降で入力してください'
  }),
  isImportant: Joi.boolean().allow(null).messages({
    'boolean.base': '重要フラグはtrue/falseで指定してください'
  }),
  searchText: Joi.string().max(200).allow('').messages({
    'string.max': '検索テキストは200文字以内で入力してください'
  }),
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'ページ番号は数値で入力してください',
    'number.integer': 'ページ番号は整数で入力してください',
    'number.min': 'ページ番号は1以上で入力してください'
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

// バリデーションヘルパー関数
export function validateRequest<T>(schema: Joi.Schema<T>, data: any): { error?: string; value?: T } {
  const { error, value } = schema.validate(data, {
    abortEarly: false,
    stripUnknown: true,
    convert: true
  });

  if (error) {
    const errorMessage = error.details.map(detail => detail.message).join(', ');
    return { error: errorMessage };
  }

  return { value };
}