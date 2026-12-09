import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, type LoginPayload, type RegisterCandidatePayload } from '../api/authApi';
import { tokenStorage } from '../api/client';
import type { AuthResponse, CurrentUser, MembershipSummary } from '../types/auth';

interface AuthContextValue {
  user: CurrentUser | null;
  memberships: MembershipSummary[];
  requiresCompanySelection: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<AuthResponse>;
  registerCandidate: (payload: RegisterCandidatePayload) => Promise<AuthResponse>;
  selectCompany: (companyId: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [memberships, setMemberships] = useState<MembershipSummary[]>([]);
  const [requiresCompanySelection, setRequiresCompanySelection] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      setMemberships([]);
      setRequiresCompanySelection(false);
      setIsLoading(false);
      return;
    }

    try {
      const currentUser = await authApi.me();
      setUser(currentUser);
      setMemberships(currentUser.memberships || []);
      setRequiresCompanySelection(
        currentUser.userType === 'COMPANY_USER' &&
          !currentUser.activeCompanyId &&
          (currentUser.memberships?.length ?? 0) > 1
      );
    } catch {
      tokenStorage.clear();
      setUser(null);
      setMemberships([]);
      setRequiresCompanySelection(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const applyAuthResponse = (res: AuthResponse) => {
    tokenStorage.setTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    setMemberships(res.memberships || []);
    setRequiresCompanySelection(res.requiresCompanySelection);
  };

  const login = async (payload: LoginPayload): Promise<AuthResponse> => {
    const res = await authApi.login(payload);
    applyAuthResponse(res);
    return res;
  };

  const registerCandidate = async (payload: RegisterCandidatePayload): Promise<AuthResponse> => {
    const res = await authApi.registerCandidate(payload);
    applyAuthResponse(res);
    return res;
  };

  const selectCompany = async (companyId: string): Promise<void> => {
    const refreshToken = tokenStorage.getRefreshToken();
    if (!refreshToken) {
      throw new Error('Missing refresh token');
    }
    const res = await authApi.refresh(refreshToken, companyId);
    applyAuthResponse(res);
  };

  const logout = async (): Promise<void> => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await authApi.logout(refreshToken);
      }
    } finally {
      tokenStorage.clear();
      setUser(null);
      setMemberships([]);
      setRequiresCompanySelection(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        memberships,
        requiresCompanySelection,
        isLoading,
        isAuthenticated: Boolean(user),
        login,
        registerCandidate,
        selectCompany,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export function resolveDashboardRoute(user: CurrentUser | null, requiresSelection: boolean): string {
  if (!user) return '/login';
  if (requiresSelection) return '/select-company';
  if (user.userType === 'SUPER_ADMIN') return '/dashboard/super-admin';
  if (user.userType === 'CANDIDATE') return '/dashboard/candidate';
  if (user.roles.includes('COMPANY_ADMIN')) return '/dashboard/company-admin';
  return '/dashboard/hr';
}
