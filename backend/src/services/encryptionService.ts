import { encryptPersonalInfo, decryptPersonalInfo } from '../config/security';
import { logger } from '../utils/logger';

/**
 * 個人情報暗号化サービス
 * 
 * 個人情報保護法に準拠した暗号化・復号化機能を提供
 */

export interface EncryptedField {
  encrypted: string;
  isEncrypted: boolean;
}

export interface PersonalInfoFields {
  firstName?: string;
  lastName?: string;
  firstNameKana?: string;
  lastNameKana?: string;
  address?: string;
  phone?: string;
  emergencyContact?: string;
  guardianName?: string;
  guardianPhone?: string;
  medicalCondition?: string;
  specialNeeds?: string;
}

export class EncryptionService {
  /**
   * 個人情報フィールドを暗号化
   */
  static encryptPersonalData(data: PersonalInfoFields): Record<string, EncryptedField> {
    const encrypted: Record<string, EncryptedField> = {};

    Object.entries(data).forEach(([key, value]) => {
      if (value && typeof value === 'string' && value.trim() !== '') {
        try {
          encrypted[key] = {
            encrypted: encryptPersonalInfo(value),
            isEncrypted: true
          };
          
          logger.debug('Personal data encrypted', {
            field: key,
            originalLength: value.length,
            encryptedLength: encrypted[key].encrypted.length
          });
        } catch (error) {
          logger.error('Failed to encrypt personal data', {
            field: key,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
          
          // 暗号化に失敗した場合は元の値を保持（本番環境では例外を投げる）
          if (process.env.NODE_ENV === 'production') {
            throw new Error(`個人情報の暗号化に失敗しました: ${key}`);
          }
          
          encrypted[key] = {
            encrypted: value,
            isEncrypted: false
          };
        }
      } else {
        // 空の値や null の場合はそのまま保持
        encrypted[key] = {
          encrypted: value || '',
          isEncrypted: false
        };
      }
    });

    return encrypted;
  }

  /**
   * 個人情報フィールドを復号化
   */
  static decryptPersonalData(encryptedData: Record<string, EncryptedField>): PersonalInfoFields {
    const decrypted: PersonalInfoFields = {};

    Object.entries(encryptedData).forEach(([key, fieldData]) => {
      if (fieldData && typeof fieldData === 'object' && 'encrypted' in fieldData) {
        if (fieldData.isEncrypted && fieldData.encrypted) {
          try {
            decrypted[key as keyof PersonalInfoFields] = decryptPersonalInfo(fieldData.encrypted);
            
            logger.debug('Personal data decrypted', {
              field: key,
              encryptedLength: fieldData.encrypted.length
            });
          } catch (error) {
            logger.error('Failed to decrypt personal data', {
              field: key,
              error: error instanceof Error ? error.message : 'Unknown error'
            });
            
            // 復号化に失敗した場合は空文字列を返す
            decrypted[key as keyof PersonalInfoFields] = '';
          }
        } else {
          // 暗号化されていない場合はそのまま返す
          decrypted[key as keyof PersonalInfoFields] = fieldData.encrypted || '';
        }
      }
    });

    return decrypted;
  }

  /**
   * データベース保存用の個人情報暗号化
   */
  static encryptForDatabase(clientData: any): any {
    const personalInfoFields: PersonalInfoFields = {
      firstName: clientData.firstName,
      lastName: clientData.lastName,
      firstNameKana: clientData.firstNameKana,
      lastNameKana: clientData.lastNameKana,
      address: clientData.address,
      phone: clientData.phone,
      emergencyContact: clientData.emergencyContact,
      guardianName: clientData.guardianName,
      guardianPhone: clientData.guardianPhone
    };

    const encryptedFields = this.encryptPersonalData(personalInfoFields);

    // 暗号化されたデータで元のオブジェクトを更新
    const encryptedClientData = { ...clientData };
    
    Object.entries(encryptedFields).forEach(([key, fieldData]) => {
      encryptedClientData[key] = fieldData.encrypted;
      // 暗号化フラグを別フィールドとして保存
      encryptedClientData[`${key}_encrypted`] = fieldData.isEncrypted;
    });

    // 障害情報の暗号化
    if (clientData.disabilityInfo) {
      const disabilityPersonalFields: PersonalInfoFields = {
        medicalCondition: clientData.disabilityInfo.medicalCondition,
        specialNeeds: clientData.disabilityInfo.specialNeeds
      };

      const encryptedDisabilityFields = this.encryptPersonalData(disabilityPersonalFields);
      
      encryptedClientData.disabilityInfo = {
        ...clientData.disabilityInfo,
        medicalCondition: encryptedDisabilityFields.medicalCondition?.encrypted || '',
        medicalCondition_encrypted: encryptedDisabilityFields.medicalCondition?.isEncrypted || false,
        specialNeeds: encryptedDisabilityFields.specialNeeds?.encrypted || '',
        specialNeeds_encrypted: encryptedDisabilityFields.specialNeeds?.isEncrypted || false
      };
    }

    logger.info('Client data encrypted for database storage', {
      clientId: clientData.id,
      encryptedFields: Object.keys(encryptedFields).filter(key => encryptedFields[key].isEncrypted)
    });

    return encryptedClientData;
  }

  /**
   * データベースから取得したデータの復号化
   */
  static decryptFromDatabase(encryptedClientData: any): any {
    if (!encryptedClientData) {
      return encryptedClientData;
    }

    const personalInfoFields: Record<string, EncryptedField> = {};
    
    // 個人情報フィールドの復号化
    const personalFieldNames = [
      'firstName', 'lastName', 'firstNameKana', 'lastNameKana',
      'address', 'phone', 'emergencyContact', 'guardianName', 'guardianPhone'
    ];

    personalFieldNames.forEach(fieldName => {
      if (encryptedClientData[fieldName] !== undefined) {
        personalInfoFields[fieldName] = {
          encrypted: encryptedClientData[fieldName],
          isEncrypted: encryptedClientData[`${fieldName}_encrypted`] || false
        };
      }
    });

    const decryptedPersonalInfo = this.decryptPersonalData(personalInfoFields);
    
    // 復号化されたデータで元のオブジェクトを更新
    const decryptedClientData = { ...encryptedClientData };
    
    Object.entries(decryptedPersonalInfo).forEach(([key, value]) => {
      decryptedClientData[key] = value;
      // 暗号化フラグフィールドを削除
      delete decryptedClientData[`${key}_encrypted`];
    });

    // 障害情報の復号化
    if (encryptedClientData.disabilityInfo) {
      const disabilityFields: Record<string, EncryptedField> = {
        medicalCondition: {
          encrypted: encryptedClientData.disabilityInfo.medicalCondition || '',
          isEncrypted: encryptedClientData.disabilityInfo.medicalCondition_encrypted || false
        },
        specialNeeds: {
          encrypted: encryptedClientData.disabilityInfo.specialNeeds || '',
          isEncrypted: encryptedClientData.disabilityInfo.specialNeeds_encrypted || false
        }
      };

      const decryptedDisabilityInfo = this.decryptPersonalData(disabilityFields);
      
      decryptedClientData.disabilityInfo = {
        ...encryptedClientData.disabilityInfo,
        medicalCondition: decryptedDisabilityInfo.medicalCondition || '',
        specialNeeds: decryptedDisabilityInfo.specialNeeds || ''
      };

      // 暗号化フラグフィールドを削除
      delete decryptedClientData.disabilityInfo.medicalCondition_encrypted;
      delete decryptedClientData.disabilityInfo.specialNeeds_encrypted;
    }

    logger.debug('Client data decrypted from database', {
      clientId: decryptedClientData.id,
      decryptedFields: Object.keys(decryptedPersonalInfo)
    });

    return decryptedClientData;
  }

  /**
   * 支援記録の暗号化
   */
  static encryptSupportRecord(recordData: any): any {
    const sensitiveFields: PersonalInfoFields = {
      // 支援記録の内容は個人情報を含む可能性があるため暗号化
    };

    // 記録内容に個人情報が含まれている可能性があるため、内容全体を暗号化
    const encryptedRecord = { ...recordData };
    
    if (recordData.content && recordData.content.trim() !== '') {
      try {
        encryptedRecord.content = encryptPersonalInfo(recordData.content);
        encryptedRecord.content_encrypted = true;
        
        logger.debug('Support record content encrypted', {
          recordId: recordData.id,
          originalLength: recordData.content.length
        });
      } catch (error) {
        logger.error('Failed to encrypt support record content', {
          recordId: recordData.id,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        
        if (process.env.NODE_ENV === 'production') {
          throw new Error('支援記録の暗号化に失敗しました');
        }
        
        encryptedRecord.content_encrypted = false;
      }
    }

    return encryptedRecord;
  }

  /**
   * 支援記録の復号化
   */
  static decryptSupportRecord(encryptedRecord: any): any {
    if (!encryptedRecord) {
      return encryptedRecord;
    }

    const decryptedRecord = { ...encryptedRecord };

    if (encryptedRecord.content && encryptedRecord.content_encrypted) {
      try {
        decryptedRecord.content = decryptPersonalInfo(encryptedRecord.content);
        
        logger.debug('Support record content decrypted', {
          recordId: encryptedRecord.id
        });
      } catch (error) {
        logger.error('Failed to decrypt support record content', {
          recordId: encryptedRecord.id,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        
        // 復号化に失敗した場合は空文字列を設定
        decryptedRecord.content = '';
      }
    }

    // 暗号化フラグフィールドを削除
    delete decryptedRecord.content_encrypted;

    return decryptedRecord;
  }

  /**
   * 個人情報のマスキング（ログ出力用）
   */
  static maskPersonalInfo(data: any, fieldsToMask: string[] = []): any {
    if (!data || typeof data !== 'object') {
      return data;
    }

    const defaultMaskFields = [
      'firstName', 'lastName', 'firstNameKana', 'lastNameKana',
      'address', 'phone', 'emergencyContact', 'guardianName', 'guardianPhone',
      'medicalCondition', 'specialNeeds', 'content'
    ];

    const maskFields = fieldsToMask.length > 0 ? fieldsToMask : defaultMaskFields;
    const masked = { ...data };

    maskFields.forEach(field => {
      if (masked[field] && typeof masked[field] === 'string') {
        const value = masked[field];
        if (value.length <= 2) {
          masked[field] = '*'.repeat(value.length);
        } else {
          masked[field] = value.charAt(0) + '*'.repeat(value.length - 2) + value.charAt(value.length - 1);
        }
      }
    });

    // ネストされたオブジェクトの処理
    if (masked.disabilityInfo && typeof masked.disabilityInfo === 'object') {
      masked.disabilityInfo = this.maskPersonalInfo(masked.disabilityInfo, ['medicalCondition', 'specialNeeds']);
    }

    return masked;
  }

  /**
   * 暗号化状態の検証
   */
  static validateEncryptionStatus(data: any): { isValid: boolean; issues: string[] } {
    const issues: string[] = [];
    
    if (!data) {
      return { isValid: true, issues: [] };
    }

    // 個人情報フィールドが暗号化されているかチェック
    const personalFields = [
      'firstName', 'lastName', 'address', 'phone', 'emergencyContact'
    ];

    personalFields.forEach(field => {
      if (data[field] && !data[`${field}_encrypted`]) {
        issues.push(`${field} が暗号化されていません`);
      }
    });

    // 支援記録の内容が暗号化されているかチェック
    if (data.content && !data.content_encrypted) {
      issues.push('支援記録の内容が暗号化されていません');
    }

    return {
      isValid: issues.length === 0,
      issues
    };
  }
}