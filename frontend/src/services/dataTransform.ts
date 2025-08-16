import { Client as FrontendClient, PersonalInfo, DisabilityInfo, AdministrativeInfo } from '@/types/client';
import { KITAKYUSHU_WARDS } from '@/utils/constants';

// Backend client structure (based on the API test)
export interface BackendClient {
  id: string;
  clientCode: string;
  firstName: string;
  lastName: string;
  firstNameKana?: string | null;
  lastNameKana?: string | null;
  birthDate: string | Date;
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  address?: string | null;
  phone?: string | null;
  emergencyContact?: string | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
  guardianPhone?: string | null;
  age?: number;
  disabilityInfo?: BackendDisabilityInfo | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface BackendDisabilityInfo {
  id: string;
  clientId: string;
  handbookType: 'INTELLECTUAL' | 'MENTAL' | 'PHYSICAL';
  handbookGrade: string;
  handbookNumber?: string | null;
  handbookIssueDate: string | Date;
  handbookExpiryDate?: string | Date | null;
  supportLevel?: number | null;
  supportLevelIssueDate?: string | Date | null;
  supportLevelExpiryDate?: string | Date | null;
  issuingAuthority?: string | null;
  medicalCondition?: string | null;
  specialNeeds?: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

/**
 * バックエンドのクライアントデータをフロントエンド形式に変換
 */
export function transformBackendClientToFrontend(backendClient: BackendClient): FrontendClient {
  // 住所を解析（簡易的な実装）
  const parseAddress = (addressStr?: string | null) => {
    if (!addressStr) {
      return {
        postalCode: '',
        prefecture: '福岡県',
        city: '北九州市',
        ward: '小倉北区', // デフォルト
        streetAddress: '',
        building: undefined,
      };
    }

    // 北九州市の区を検出
    let ward = '小倉北区'; // デフォルト
    for (const kitaWard of KITAKYUSHU_WARDS) {
      if (addressStr.includes(kitaWard)) {
        ward = kitaWard;
        break;
      }
    }

    return {
      postalCode: '', // バックエンドに郵便番号フィールドがないため空
      prefecture: '福岡県',
      city: '北九州市',
      ward,
      streetAddress: addressStr,
      building: undefined,
    };
  };

  // 緊急連絡先を解析（簡易的な実装）
  const parseEmergencyContact = (contactStr?: string | null) => {
    if (!contactStr) return undefined;
    
    // 簡易的な解析（実際のデータ形式に応じて調整が必要）
    return {
      name: backendClient.guardianName || '緊急連絡先',
      relationship: backendClient.guardianRelation || '家族',
      phoneNumber: backendClient.guardianPhone || contactStr,
    };
  };

  const personalInfo: PersonalInfo = {
    firstName: backendClient.firstName,
    lastName: backendClient.lastName,
    firstNameKana: backendClient.firstNameKana || '',
    lastNameKana: backendClient.lastNameKana || '',
    birthDate: new Date(backendClient.birthDate),
    gender: backendClient.gender.toLowerCase() as 'male' | 'female' | 'other',
    address: parseAddress(backendClient.address),
    phoneNumber: backendClient.phone || undefined,
    emergencyContact: parseEmergencyContact(backendClient.emergencyContact),
  };

  let disabilityInfo: DisabilityInfo | undefined;
  if (backendClient.disabilityInfo) {
    const backend = backendClient.disabilityInfo;
    disabilityInfo = {
      handbookType: backend.handbookType.toLowerCase() as 'intellectual' | 'mental' | 'physical',
      handbookGrade: backend.handbookGrade,
      handbookExpiry: backend.handbookExpiryDate ? new Date(backend.handbookExpiryDate) : new Date(),
      supportLevel: (backend.supportLevel || 1) as 1 | 2 | 3 | 4 | 5 | 6,
      supportLevelExpiry: backend.supportLevelExpiryDate ? new Date(backend.supportLevelExpiryDate) : new Date(),
      issuingAuthority: backend.issuingAuthority || '北九州市',
    };
  } else {
    // デフォルトの障害情報（必須フィールドのため）
    disabilityInfo = {
      handbookType: 'intellectual',
      handbookGrade: '不明',
      handbookExpiry: new Date(),
      supportLevel: 1,
      supportLevelExpiry: new Date(),
      issuingAuthority: '北九州市',
    };
  }

  // 行政情報（バックエンドにないため、デフォルト値を設定）
  const administrativeInfo: AdministrativeInfo = {
    assignedWard: personalInfo.address.ward,
    caseworker: '担当者未設定',
    caseworkerContact: '093-000-0000',
    lastAssessment: new Date(backendClient.createdAt),
    nextAssessment: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1年後
  };

  return {
    id: backendClient.id,
    personalInfo,
    disabilityInfo,
    administrativeInfo,
    createdAt: new Date(backendClient.createdAt),
    updatedAt: new Date(backendClient.updatedAt),
  };
}

/**
 * フロントエンドのクライアントデータをバックエンド形式に変換
 */
export function transformFrontendClientToBackend(frontendClient: Partial<FrontendClient>): Partial<BackendClient> {
  const result: Partial<BackendClient> = {};

  if (frontendClient.personalInfo) {
    const personal = frontendClient.personalInfo;
    result.firstName = personal.firstName;
    result.lastName = personal.lastName;
    result.firstNameKana = personal.firstNameKana || null;
    result.lastNameKana = personal.lastNameKana || null;
    result.birthDate = personal.birthDate;
    result.gender = personal.gender.toUpperCase() as 'MALE' | 'FEMALE' | 'OTHER';
    result.phone = personal.phoneNumber || null;
    
    // 住所を文字列に変換
    if (personal.address) {
      const addr = personal.address;
      result.address = `${addr.prefecture}${addr.city}${addr.ward}${addr.streetAddress}${addr.building ? ' ' + addr.building : ''}`;
    }

    // 緊急連絡先情報
    if (personal.emergencyContact) {
      result.emergencyContact = personal.emergencyContact.phoneNumber;
      result.guardianName = personal.emergencyContact.name;
      result.guardianRelation = personal.emergencyContact.relationship;
      result.guardianPhone = personal.emergencyContact.phoneNumber;
    }
  }

  // 障害情報の変換は複雑なため、別途実装が必要
  // 現在は基本情報のみ対応

  return result;
}

/**
 * バックエンドの検索結果をフロントエンド形式に変換
 */
export function transformBackendSearchResult(backendResult: {
  clients: BackendClient[];
  total: number;
  page: number;
  limit: number;
  totalPages?: number;
}) {
  return {
    data: backendResult.clients.map(transformBackendClientToFrontend),
    total: backendResult.total,
    page: backendResult.page - 1, // フロントエンドは0ベース
    limit: backendResult.limit,
    totalPages: backendResult.totalPages,
  };
}