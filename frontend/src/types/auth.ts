export type UserType = 'SUPER_ADMIN' | 'COMPANY_USER' | 'CANDIDATE';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING_INVITE';

export interface MembershipSummary {
  companyId: string;
  companyName: string;
  companySlug: string;
  defaultCompany: boolean;
  roles: string[];
}

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  userType: UserType;
  status: UserStatus;
  activeCompanyId?: string | null;
  roles: string[];
  permissions: string[];
  memberships: MembershipSummary[];
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
  requiresCompanySelection: boolean;
  activeCompanyId?: string | null;
  user: CurrentUser;
  memberships: MembershipSummary[];
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errorCode?: string;
  errors?: Record<string, string>;
  timestamp: string;
}
