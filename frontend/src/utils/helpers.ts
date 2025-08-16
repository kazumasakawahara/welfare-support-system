import { format, parseISO, isValid } from 'date-fns';
import { ja } from 'date-fns/locale/ja';

/**
 * 日付を日本語形式でフォーマット
 */
export const formatDate = (date: Date | string, formatStr = 'yyyy年MM月dd日'): string => {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(dateObj)) return '';
  return format(dateObj, formatStr, { locale: ja });
};

/**
 * 日付時刻を日本語形式でフォーマット
 */
export const formatDateTime = (date: Date | string): string => {
  return formatDate(date, 'yyyy年MM月dd日 HH:mm');
};

/**
 * 有効期限のアラート判定
 */
export const isExpiryAlert = (expiryDate: Date | string, alertDays = 30): boolean => {
  const expiry = typeof expiryDate === 'string' ? parseISO(expiryDate) : expiryDate;
  if (!isValid(expiry)) return false;
  
  const today = new Date();
  const diffTime = expiry.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays <= alertDays && diffDays >= 0;
};

/**
 * 有効期限が近いかどうかの判定（isExpiryAlertのエイリアス）
 */
export const isExpiryNear = (expiryDate: Date | string, alertDays = 30): boolean => {
  return isExpiryAlert(expiryDate, alertDays);
};

/**
 * 年齢計算
 */
export const calculateAge = (birthDate: Date | string): number => {
  const birth = typeof birthDate === 'string' ? parseISO(birthDate) : birthDate;
  if (!isValid(birth)) return 0;
  
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  
  return age;
};

/**
 * ファイルサイズを人間が読みやすい形式に変換
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

/**
 * エラーメッセージを取得
 */
export const getErrorMessage = (error: any): string => {
  if (typeof error === 'string') return error;
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.message) return error.message;
  return '予期しないエラーが発生しました';
};

/**
 * 権限チェック
 */
export const hasPermission = (
  userPermissions: Array<{ resource: string; actions: string[] }>,
  resource: string,
  action: string
): boolean => {
  const permission = userPermissions.find(p => p.resource === resource);
  return permission?.actions.includes(action) || false;
};

/**
 * 安全なJSON.parse
 */
export const safeJsonParse = <T>(json: string, defaultValue: T): T => {
  try {
    return JSON.parse(json);
  } catch {
    return defaultValue;
  }
};