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
};
