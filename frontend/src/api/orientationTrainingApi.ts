import { apiClient } from './client';

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export type TrainingSessionType = 'ORIENTATION' | 'TRAINING';
export type TrainingSessionStatus = 'UPCOMING' | 'COMPLETED' | 'CANCELLED';

export interface AssignedEmployeeOption {
  membershipId: string;
  fullName: string;
  email: string;
  employeeId?: string;
  departmentName?: string;
}

export interface OrientationTrainingSessionItem {
  id: string;
  title: string;
  sessionType: TrainingSessionType;
  description?: string;
  trainerName: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  meetingLocation?: string;
  meetingLink?: string;
  additionalInstructions?: string;
  status: TrainingSessionStatus;
  createdByName?: string;
  createdAt: string;
  assignedEmployees: AssignedEmployeeOption[];
}

export interface SaveOrientationTrainingPayload {
  title: string;
  sessionType: TrainingSessionType;
  description?: string;
  trainerName: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  meetingLocation?: string;
  meetingLink?: string;
  additionalInstructions?: string;
  status?: TrainingSessionStatus;
  membershipIds: string[];
}

export const orientationTrainingApi = {
  listMySessions: async () =>
    (await apiClient.get<ApiResponse<OrientationTrainingSessionItem[]>>('/api/v1/orientation-training/my-sessions')).data.data,

  listAssignableEmployees: async () =>
    (await apiClient.get<ApiResponse<AssignedEmployeeOption[]>>('/api/v1/orientation-training/employees')).data.data,

  listCompanySessions: async (params?: { sessionType?: TrainingSessionType; status?: TrainingSessionStatus }) => {
    const q = new URLSearchParams();
    if (params?.sessionType) q.set('sessionType', params.sessionType);
    if (params?.status) q.set('status', params.status);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return (await apiClient.get<ApiResponse<OrientationTrainingSessionItem[]>>(`/api/v1/orientation-training/sessions${qs}`)).data.data;
  },

  createSession: async (payload: SaveOrientationTrainingPayload) =>
    (await apiClient.post<ApiResponse<OrientationTrainingSessionItem>>('/api/v1/orientation-training/sessions', payload)).data.data,

  updateSession: async (sessionId: string, payload: SaveOrientationTrainingPayload) =>
    (await apiClient.put<ApiResponse<OrientationTrainingSessionItem>>(`/api/v1/orientation-training/sessions/${sessionId}`, payload)).data.data,

  cancelSession: async (sessionId: string) =>
    (await apiClient.post<ApiResponse<OrientationTrainingSessionItem>>(`/api/v1/orientation-training/sessions/${sessionId}/cancel`)).data.data,

  deleteSession: async (sessionId: string) =>
    await apiClient.delete(`/api/v1/orientation-training/sessions/${sessionId}`),
};
