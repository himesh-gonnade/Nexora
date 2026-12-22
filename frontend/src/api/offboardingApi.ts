import { apiClient } from './client';
import type { ApiResponse } from '../types/auth';
import type {
  AssetReturnStatus,
  ExitType,
  OffboardingAssetReturn,
  OffboardingCase,
  OffboardingCategory,
  OffboardingChecklistTemplateItem,
  OffboardingDashboard,
  OffboardingDepartment,
  OffboardingEmployeePrefill,
  OffboardingStatus,
  OffboardingTask,
  OffboardingTaskStatus,
} from '../types/offboarding';

export const offboardingApi = {
  listEligibleEmployees: async () =>
    (await apiClient.get<ApiResponse<OffboardingEmployeePrefill[]>>('/api/v1/offboarding/employees/eligible')).data.data,

  getDashboard: async () =>
    (await apiClient.get<ApiResponse<OffboardingDashboard>>('/api/v1/offboarding/dashboard')).data.data,

  listCases: async (filters?: {
    department?: string;
    membershipId?: string;
    exitType?: ExitType;
    status?: OffboardingStatus;
    from?: string;
    to?: string;
  }) => {
    const q = new URLSearchParams();
    if (filters?.department) q.set('department', filters.department);
    if (filters?.membershipId) q.set('membershipId', filters.membershipId);
    if (filters?.exitType) q.set('exitType', filters.exitType);
    if (filters?.status) q.set('status', filters.status);
    if (filters?.from) q.set('from', filters.from);
    if (filters?.to) q.set('to', filters.to);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return (await apiClient.get<ApiResponse<OffboardingCase[]>>(`/api/v1/offboarding/cases${qs}`)).data.data;
  },

  getCase: async (caseId: string) =>
    (await apiClient.get<ApiResponse<OffboardingCase>>(`/api/v1/offboarding/cases/${caseId}`)).data.data,

  initiateCase: async (payload: {
    membershipId: string;
    exitType: ExitType;
    exitReason?: string;
    resignationDate?: string;
    proposedLastWorkingDay?: string;
    actualLastWorkingDay?: string;
    noticePeriodDays?: number;
    noticePeriodNotes?: string;
    hrRemarks?: string;
  }) => (await apiClient.post<ApiResponse<OffboardingCase>>('/api/v1/offboarding/cases', payload)).data.data,

  updateCase: async (caseId: string, payload: Record<string, unknown>) =>
    (await apiClient.put<ApiResponse<OffboardingCase>>(`/api/v1/offboarding/cases/${caseId}`, payload)).data.data,

  completeCase: async (caseId: string, payload?: { actualLastWorkingDay?: string; hrRemarks?: string }) =>
    (await apiClient.post<ApiResponse<OffboardingCase>>(`/api/v1/offboarding/cases/${caseId}/complete`, payload || {})).data.data,

  cancelCase: async (caseId: string) =>
    (await apiClient.post<ApiResponse<OffboardingCase>>(`/api/v1/offboarding/cases/${caseId}/cancel`)).data.data,

  getMyOffboarding: async () =>
    (await apiClient.get<ApiResponse<OffboardingCase | null>>('/api/v1/offboarding/me')).data.data,

  listMyAssignedTasks: async () =>
    (await apiClient.get<ApiResponse<OffboardingTask[]>>('/api/v1/offboarding/tasks/my')).data.data,

  createCustomTask: async (
    caseId: string,
    payload: {
      category: OffboardingCategory;
      title: string;
      description?: string;
      mandatory: boolean;
      approvalRequired: boolean;
      assignedDepartment: OffboardingDepartment;
      assignedToUserId?: string;
      dueDate?: string;
    }
  ) => (await apiClient.post<ApiResponse<OffboardingTask>>(`/api/v1/offboarding/cases/${caseId}/tasks`, payload)).data.data,

  updateTask: async (
    taskId: string,
    payload: {
      status?: OffboardingTaskStatus;
      remarks?: string;
      supportingDocumentName?: string;
      supportingDocumentUrl?: string;
      assignedToUserId?: string;
      assignedDepartment?: OffboardingDepartment;
      dueDate?: string;
      mandatory?: boolean;
      approvalRequired?: boolean;
    }
  ) => (await apiClient.put<ApiResponse<OffboardingTask>>(`/api/v1/offboarding/tasks/${taskId}`, payload)).data.data,

  reviewTask: async (taskId: string, approved: boolean, notes?: string) =>
    (await apiClient.post<ApiResponse<OffboardingTask>>(`/api/v1/offboarding/tasks/${taskId}/review`, { approved, notes })).data.data,

  updateAssetReturn: async (
    assetReturnId: string,
    payload: { returnStatus: AssetReturnStatus; returnDate?: string; remarks?: string }
  ) => (await apiClient.put<ApiResponse<OffboardingAssetReturn>>(`/api/v1/offboarding/asset-returns/${assetReturnId}`, payload)).data.data,

  listChecklistTemplates: async () =>
    (await apiClient.get<ApiResponse<OffboardingChecklistTemplateItem[]>>('/api/v1/offboarding/settings/checklist')).data.data,

  createChecklistTemplate: async (payload: Omit<OffboardingChecklistTemplateItem, 'id' | 'defaultAssigneeName'>) =>
    (await apiClient.post<ApiResponse<OffboardingChecklistTemplateItem>>('/api/v1/offboarding/settings/checklist', payload)).data.data,

  updateChecklistTemplate: async (itemId: string, payload: Omit<OffboardingChecklistTemplateItem, 'id' | 'defaultAssigneeName'>) =>
    (await apiClient.put<ApiResponse<OffboardingChecklistTemplateItem>>(`/api/v1/offboarding/settings/checklist/${itemId}`, payload)).data.data,

  deleteChecklistTemplate: async (itemId: string) =>
    await apiClient.delete(`/api/v1/offboarding/settings/checklist/${itemId}`),
};
