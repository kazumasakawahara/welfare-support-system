export interface Client {
  id: string;
  personalInfo: PersonalInfo;
  disabilityInfo: DisabilityInfo;
  administrativeInfo: AdministrativeInfo;
  createdAt: Date;
  updatedAt: Date;
}

export interface PersonalInfo {
  firstName: string;
  lastName: string;
  firstNameKana: string;
  lastNameKana: string;
  birthDate: Date;
  gender: 'male' | 'female' | 'other';
  address: Address;
  phoneNumber?: string;
  emergencyContact?: EmergencyContact;
}

export interface Address {
  postalCode: string;
  prefecture: string;
  city: string;
  ward: string; // 北九州市の区
  streetAddress: string;
  building?: string;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phoneNumber: string;
}

export interface DisabilityInfo {
  handbookType: 'intellectual' | 'mental' | 'physical';
  handbookGrade: string;
  handbookExpiry: Date;
  supportLevel: 1 | 2 | 3 | 4 | 5 | 6;
  supportLevelExpiry: Date;
  issuingAuthority: string;
}

export interface AdministrativeInfo {
  assignedWard: string;
  caseworker: string;
  caseworkerContact: string;
  lastAssessment: Date;
  nextAssessment: Date;
}

export interface CreateClientRequest {
  personalInfo: Omit<PersonalInfo, 'id'>;
  disabilityInfo: DisabilityInfo;
  administrativeInfo: AdministrativeInfo;
}

export interface UpdateClientRequest {
  personalInfo?: Partial<PersonalInfo>;
  disabilityInfo?: Partial<DisabilityInfo>;
  administrativeInfo?: Partial<AdministrativeInfo>;
}

export interface SearchCriteria {
  name?: string;
  ward?: string;
  address?: string;
  clientCode?: string;
  handbookType?: string;
  handbookGrade?: string;
  supportLevel?: number;
  ageMin?: number;
  ageMax?: number;
  expiryStatus?: 'expiring_soon' | 'handbook_expiring' | 'support_level_expiring' | 'expired';
  expiryAlert?: boolean;
  expiryDays?: number;
  hasDisabilityInfo?: boolean;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'birthDate' | 'createdAt' | 'updatedAt' | 'clientCode';
  sortOrder?: 'asc' | 'desc';
}