import * as yup from 'yup';

// 共通バリデーションルール
export const commonValidation = {
  required: (fieldName: string) => `${fieldName}は必須です`,
  email: 'メールアドレスの形式が正しくありません',
  minLength: (min: number) => `${min}文字以上で入力してください`,
  maxLength: (max: number) => `${max}文字以下で入力してください`,
  phoneNumber: '電話番号の形式が正しくありません',
  postalCode: '郵便番号の形式が正しくありません（例：123-4567）',
};

// ログインフォームバリデーション
export const loginSchema = yup.object({
  username: yup
    .string()
    .required(commonValidation.required('ユーザー名'))
    .min(3, commonValidation.minLength(3)),
  password: yup
    .string()
    .required(commonValidation.required('パスワード'))
    .min(6, commonValidation.minLength(6)),
});

// 対象者基本情報バリデーション
export const clientPersonalInfoSchema = yup.object({
  firstName: yup.string().required(commonValidation.required('名')),
  lastName: yup.string().required(commonValidation.required('姓')),
  firstNameKana: yup.string().required(commonValidation.required('名（カナ）')),
  lastNameKana: yup.string().required(commonValidation.required('姓（カナ）')),
  birthDate: yup.date().required(commonValidation.required('生年月日')),
  gender: yup.string().oneOf(['male', 'female', 'other']).required(commonValidation.required('性別')),
  address: yup.object({
    postalCode: yup
      .string()
      .required(commonValidation.required('郵便番号'))
      .matches(/^\d{3}-\d{4}$/, commonValidation.postalCode),
    prefecture: yup.string().required(commonValidation.required('都道府県')),
    city: yup.string().required(commonValidation.required('市区町村')),
    ward: yup.string().required(commonValidation.required('区')),
    streetAddress: yup.string().required(commonValidation.required('住所')),
    building: yup.string(),
  }),
  phoneNumber: yup
    .string()
    .matches(/^[\d-+()]+$/, commonValidation.phoneNumber),
});

// 障害情報バリデーション
export const disabilityInfoSchema = yup.object({
  handbookType: yup
    .string()
    .oneOf(['intellectual', 'mental', 'physical'])
    .required(commonValidation.required('手帳種別')),
  handbookGrade: yup.string().required(commonValidation.required('等級')),
  handbookExpiry: yup.date().required(commonValidation.required('手帳有効期限')),
  supportLevel: yup
    .number()
    .oneOf([1, 2, 3, 4, 5, 6])
    .required(commonValidation.required('支援区分')),
  supportLevelExpiry: yup.date().required(commonValidation.required('支援区分有効期限')),
  issuingAuthority: yup.string().required(commonValidation.required('交付機関')),
});

// 支援記録バリデーション
export const supportRecordSchema = yup.object({
  date: yup.date().required(commonValidation.required('記録日')),
  type: yup
    .string()
    .oneOf(['positive', 'issue', 'response', 'general'])
    .required(commonValidation.required('記録種別')),
  title: yup
    .string()
    .required(commonValidation.required('タイトル'))
    .max(100, commonValidation.maxLength(100)),
  content: yup
    .string()
    .required(commonValidation.required('内容'))
    .max(2000, commonValidation.maxLength(2000)),
  tags: yup.array().of(yup.string()),
});

// ファイルアップロードバリデーション
export const validateFile = (file: File): string | null => {
  const maxSize = 10 * 1024 * 1024; // 10MB
  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/gif',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];

  if (file.size > maxSize) {
    return 'ファイルサイズは10MB以下にしてください';
  }

  if (!allowedTypes.includes(file.type)) {
    return 'サポートされていないファイル形式です';
  }

  return null;
};