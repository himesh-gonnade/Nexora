import { apiClient } from './client';
import type { ApiResponse, AuthResponse, CurrentUser } from '../types/auth';

export interface LoginPayload {
  email: string;
  password: string;
  companyId?: string;
}

export interface RegisterCandidatePayload {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

export const authApi = {
  login: async (payload: LoginPayload): Promise<AuthResponse> => {
    const res = await apiClient.post<ApiResponse<AuthResponse>>('/api/v1/auth/login', payload);
    return res.data.data;
  },

  registerCandidate: async (payload: RegisterCandidatePayload): Promise<AuthResponse> => {
    const res = await apiClient.post<ApiResponse<AuthResponse>>(
      '/api/v1/auth/register/candidate',
      payload
    );
    return res.data.data;
  },

  refresh: async (refreshToken: string, companyId?: string): Promise<AuthResponse> => {
    const res = await apiClient.post<ApiResponse<AuthResponse>>('/api/v1/auth/refresh', {
      refreshToken,
      companyId,
    });
    return res.data.data;
  },

  logout: async (refreshToken: string): Promise<void> => {
    await apiClient.post('/api/v1/auth/logout', { refreshToken });
  },

  me: async (): Promise<CurrentUser> => {
    const res = await apiClient.get<ApiResponse<CurrentUser>>('/api/v1/auth/me');
    return res.data.data;
  },

  updateMe: async (payload: { fullName?: string; phone?: string }): Promise<CurrentUser> => {
    const res = await apiClient.put<ApiResponse<CurrentUser>>('/api/v1/auth/me', payload);
    return res.data.data;
  },

  changePassword: async (payload: {
    currentPassword: string;
    newPassword: string;
    confirmNewPassword: string;
  }): Promise<string> => {
    const res = await apiClient.post<ApiResponse<void>>('/api/v1/auth/change-password', payload);
    return res.data.message || 'Password changed successfully';
  },

  validateActivationToken: async (token: string) => {
    const res = await apiClient.get<
      ApiResponse<{
        valid: boolean;
        officialEmail: string;
        fullName: string;
        employeeId: string;
        companyName: string;
        designation?: string;
        expiresAt: string;
      }>
    >('/api/v1/auth/activate/validate', { params: { token } });
    return res.data.data;
  },

  activateAccount: async (token: string, password: string) => {
    const res = await apiClient.post<
      ApiResponse<{
        officialEmail: string;
        fullName: string;
        employeeId: string;
        companyName: string;
        activatedAt: string;
      }>
    >('/api/v1/auth/activate', { token, password });
    return res.data.data;
  },
};
