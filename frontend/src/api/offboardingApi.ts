import { apiClient } from './client';
import type { ApiResponse } from '../types/auth';
import type { AssetCondition } from '../types/assets';
import type {
  AssetClearanceDashboard,
  AssetClearanceStatus,
  AssetReturnStatus,
  ExitDocumentType,
  ExitInterview,
  ExitType,
  FinalSettlement,
  ManagerRecommendation,
  OffboardingAssetRecovery,
  OffboardingAssetReturn,
  OffboardingCase,
  OffboardingCategory,
  OffboardingChecklistTemplateItem,
  OffboardingDashboard,
  OffboardingDepartment,
  OffboardingDocumentItem,
  OffboardingEmployeePrefill,
  OffboardingNotificationItem,
  OffboardingStatus,
  OffboardingTask,
  OffboardingTaskStatus,
  PayrollRecordOption,
  RecoveryMethod,
  ResignationDashboard,
  ResignationRequestItem,
  ResignationStatus,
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
    nonResignationExit?: boolean;
    exceptionAuthorizationReason?: string;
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
    payload: {
      returnStatus: AssetReturnStatus;
      returnDate?: string;
      inspectedCondition?: AssetCondition;
      remarks?: string;
      damageDescription?: string;
      estimatedRepairCost?: number;
      recoveryAmount?: number;
      requiresMaintenance?: boolean;
    }
  ) => (await apiClient.put<ApiResponse<OffboardingAssetReturn>>(`/api/v1/offboarding/asset-returns/${assetReturnId}`, payload)).data.data,

  inspectAssetReturn: async (
    assetReturnId: string,
    payload: {
      returnStatus: AssetReturnStatus;
      returnDate?: string;
      inspectedCondition?: AssetCondition;
      remarks?: string;
      damageDescription?: string;
      estimatedRepairCost?: number;
      recoveryAmount?: number;
      requiresMaintenance?: boolean;
    },
    evidence?: File | null
  ) => {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    if (evidence) {
      fd.append('evidence', evidence);
    }
    return (
      await apiClient.post<ApiResponse<OffboardingAssetReturn>>(
        `/api/v1/offboarding/asset-returns/${assetReturnId}/inspect`,
        fd,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      )
    ).data.data;
  },

  submitAssetHandover: async (assetReturnId: string, notes?: string, evidence?: File | null) => {
    if (evidence) {
      const fd = new FormData();
      if (notes) fd.append('notes', notes);
      fd.append('evidence', evidence);
      return (
        await apiClient.post<ApiResponse<OffboardingAssetReturn>>(
          `/api/v1/offboarding/asset-returns/${assetReturnId}/submit-handover`,
          fd,
          { headers: { 'Content-Type': 'multipart/form-data' } }
        )
      ).data.data;
    }
    return (
      await apiClient.post<ApiResponse<OffboardingAssetReturn>>(
        `/api/v1/offboarding/asset-returns/${assetReturnId}/submit-handover`,
        { notes }
      )
    ).data.data;
  },

  downloadEvidence: async (assetReturnId: string) =>
    (await apiClient.get<Blob>(`/api/v1/offboarding/asset-returns/${assetReturnId}/evidence`, { responseType: 'blob' })).data,

  approveRecovery: async (recoveryId: string, payload?: { recoveryAmount?: number; approvalRemarks?: string }) =>
    (await apiClient.post<ApiResponse<OffboardingAssetRecovery>>(`/api/v1/offboarding/recoveries/${recoveryId}/approve`, payload || {})).data.data,

  settleRecovery: async (
    recoveryId: string,
    payload: {
      recoveryMethod: RecoveryMethod;
      settlementReference?: string;
      recoveryDate?: string;
      payrollRecordId?: string;
      notes?: string;
    }
  ) => (await apiClient.post<ApiResponse<OffboardingAssetRecovery>>(`/api/v1/offboarding/recoveries/${recoveryId}/settle`, payload)).data.data,

  approveAssetClearance: async (caseId: string, remarks?: string) =>
    (await apiClient.post<ApiResponse<OffboardingCase>>(`/api/v1/offboarding/cases/${caseId}/asset-clearance/approve`, { remarks })).data.data,

  getAssetClearanceDashboard: async (filters?: {
    returnStatus?: AssetReturnStatus;
    condition?: AssetCondition;
    clearanceStatus?: AssetClearanceStatus;
    search?: string;
  }) => {
    const q = new URLSearchParams();
    if (filters?.returnStatus) q.set('returnStatus', filters.returnStatus);
    if (filters?.condition) q.set('condition', filters.condition);
    if (filters?.clearanceStatus) q.set('clearanceStatus', filters.clearanceStatus);
    if (filters?.search) q.set('search', filters.search);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return (await apiClient.get<ApiResponse<AssetClearanceDashboard>>(`/api/v1/offboarding/asset-clearance/dashboard${qs}`)).data.data;
  },

  listPayrollOptions: async (caseId: string) =>
    (await apiClient.get<ApiResponse<PayrollRecordOption[]>>(`/api/v1/offboarding/cases/${caseId}/payroll-options`)).data.data,

  listNotifications: async () =>
    (await apiClient.get<ApiResponse<OffboardingNotificationItem[]>>('/api/v1/offboarding/notifications/me')).data.data,

  markNotificationRead: async (notificationId: string) =>
    await apiClient.post(`/api/v1/offboarding/notifications/${notificationId}/read`),

  // Corporate Resignation Workflow
  getMyResignationPrefill: async () =>
    (await apiClient.get<ApiResponse<OffboardingEmployeePrefill>>('/api/v1/offboarding/resignations/me/prefill')).data.data,

  listMyResignations: async () =>
    (await apiClient.get<ApiResponse<ResignationRequestItem[]>>('/api/v1/offboarding/resignations/me')).data.data,

  submitResignation: async (
    payload: { proposedLastWorkingDay: string; reason: string; detailedExplanation: string },
    letter: File,
    supportingDoc?: File | null
  ) => {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    fd.append('letter', letter);
    if (supportingDoc) fd.append('supportingDoc', supportingDoc);
    return (
      await apiClient.post<ApiResponse<ResignationRequestItem>>('/api/v1/offboarding/resignations', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data.data;
  },

  respondClarification: async (resignationId: string, remarks: string, attachment?: File | null) => {
    if (attachment) {
      const fd = new FormData();
      fd.append('remarks', remarks);
      fd.append('attachment', attachment);
      return (
        await apiClient.post<ApiResponse<ResignationRequestItem>>(
          `/api/v1/offboarding/resignations/${resignationId}/clarification-response`,
          fd,
          { headers: { 'Content-Type': 'multipart/form-data' } }
        )
      ).data.data;
    }
    return (
      await apiClient.post<ApiResponse<ResignationRequestItem>>(
        `/api/v1/offboarding/resignations/${resignationId}/clarification-response`,
        { remarks }
      )
    ).data.data;
  },

  requestWithdrawal: async (resignationId: string, reason: string) =>
    (await apiClient.post<ApiResponse<ResignationRequestItem>>(`/api/v1/offboarding/resignations/${resignationId}/withdraw`, { reason })).data.data,

  getResignationDashboard: async () =>
    (await apiClient.get<ApiResponse<ResignationDashboard>>('/api/v1/offboarding/resignations/dashboard')).data.data,

  listResignations: async (filters?: { department?: string; membershipId?: string; status?: ResignationStatus; from?: string; to?: string }) => {
    const q = new URLSearchParams();
    if (filters?.department) q.set('department', filters.department);
    if (filters?.membershipId) q.set('membershipId', filters.membershipId);
    if (filters?.status) q.set('status', filters.status);
    if (filters?.from) q.set('from', filters.from);
    if (filters?.to) q.set('to', filters.to);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return (await apiClient.get<ApiResponse<ResignationRequestItem[]>>(`/api/v1/offboarding/resignations${qs}`)).data.data;
  },

  listTeamResignations: async () =>
    (await apiClient.get<ApiResponse<ResignationRequestItem[]>>('/api/v1/offboarding/resignations/team')).data.data,

  getResignation: async (resignationId: string) =>
    (await apiClient.get<ApiResponse<ResignationRequestItem>>(`/api/v1/offboarding/resignations/${resignationId}`)).data.data,

  downloadResignationLetter: async (resignationId: string, supportDoc = false) =>
    (await apiClient.get<Blob>(`/api/v1/offboarding/resignations/${resignationId}/letter?supportDoc=${supportDoc}`, { responseType: 'blob' })).data,

  acceptResignation: async (
    resignationId: string,
    payload?: { approvedLastWorkingDay?: string; lwdChangeReason?: string; noticePeriodDays?: number; hrDecisionRemarks?: string }
  ) => (await apiClient.post<ApiResponse<ResignationRequestItem>>(`/api/v1/offboarding/resignations/${resignationId}/accept`, payload || {})).data.data,

  declineResignation: async (resignationId: string, reason: string) =>
    (await apiClient.post<ApiResponse<ResignationRequestItem>>(`/api/v1/offboarding/resignations/${resignationId}/decline`, { reason })).data.data,

  requestClarification: async (resignationId: string, remarks: string) =>
    (await apiClient.post<ApiResponse<ResignationRequestItem>>(`/api/v1/offboarding/resignations/${resignationId}/clarification`, { remarks })).data.data,

  submitManagerReview: async (resignationId: string, recommendation: ManagerRecommendation, comments?: string) =>
    (await apiClient.post<ApiResponse<ResignationRequestItem>>(`/api/v1/offboarding/resignations/${resignationId}/manager-review`, { recommendation, comments })).data.data,

  reviewWithdrawal: async (resignationId: string, approved: boolean, remarks: string) =>
    (await apiClient.post<ApiResponse<ResignationRequestItem>>(`/api/v1/offboarding/resignations/${resignationId}/withdrawal-review`, { approved, remarks })).data.data,

  amendApprovedLwd: async (resignationId: string, newLastWorkingDay: string, reason: string) =>
    (await apiClient.post<ApiResponse<ResignationRequestItem>>(`/api/v1/offboarding/resignations/${resignationId}/amend-lwd`, { newLastWorkingDay, reason })).data.data,

  adjustNoticePeriod: async (
    caseId: string,
    payload: { action: string; newLastWorkingDay?: string; buyoutAmount?: number; reason: string }
  ) => (await apiClient.post<ApiResponse<OffboardingCase>>(`/api/v1/offboarding/cases/${caseId}/notice-period`, payload)).data.data,

  saveExitInterview: async (caseId: string, payload: Record<string, unknown>) =>
    (await apiClient.put<ApiResponse<ExitInterview>>(`/api/v1/offboarding/cases/${caseId}/exit-interview`, payload)).data.data,

  saveFinalSettlement: async (caseId: string, payload: Record<string, unknown>) =>
    (await apiClient.put<ApiResponse<FinalSettlement>>(`/api/v1/offboarding/cases/${caseId}/final-settlement`, payload)).data.data,

  approveFinalSettlement: async (caseId: string, remarks?: string) =>
    (await apiClient.post<ApiResponse<FinalSettlement>>(`/api/v1/offboarding/cases/${caseId}/final-settlement/approve`, { remarks })).data.data,

  payFinalSettlement: async (caseId: string, payload: { paymentDate: string; transactionReference: string; remarks?: string }) =>
    (await apiClient.post<ApiResponse<FinalSettlement>>(`/api/v1/offboarding/cases/${caseId}/final-settlement/pay`, payload)).data.data,

  generateDocument: async (caseId: string, docType: ExitDocumentType) =>
    (await apiClient.post<ApiResponse<OffboardingDocumentItem>>(`/api/v1/offboarding/cases/${caseId}/documents/${docType}`)).data.data,

  uploadDocument: async (
    caseId: string,
    file: File,
    meta: { title?: string; description?: string; category?: string; uploadDate?: string }
  ) => {
    const fd = new FormData();
    fd.append('file', file);
    if (meta.title) fd.append('title', meta.title);
    if (meta.description) fd.append('description', meta.description);
    if (meta.category) fd.append('category', meta.category);
    if (meta.uploadDate) fd.append('uploadDate', meta.uploadDate);
    return (
      await apiClient.post<ApiResponse<OffboardingDocumentItem>>(
        `/api/v1/offboarding/cases/${caseId}/documents/upload`,
        fd,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      )
    ).data.data;
  },

  replaceDocument: async (
    documentId: string,
    file: File,
    meta?: { title?: string; description?: string; category?: string; uploadDate?: string }
  ) => {
    const fd = new FormData();
    fd.append('file', file);
    if (meta?.title) fd.append('title', meta.title);
    if (meta?.description !== undefined) fd.append('description', meta.description);
    if (meta?.category) fd.append('category', meta.category);
    if (meta?.uploadDate) fd.append('uploadDate', meta.uploadDate);
    return (
      await apiClient.put<ApiResponse<OffboardingDocumentItem>>(
        `/api/v1/offboarding/documents/${documentId}/replace`,
        fd,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      )
    ).data.data;
  },

  deleteDocument: async (documentId: string) =>
    await apiClient.delete(`/api/v1/offboarding/documents/${documentId}`),

  downloadDocument: async (documentId: string) =>
    (await apiClient.get<Blob>(`/api/v1/offboarding/documents/${documentId}/download`, { responseType: 'blob' })).data,

  listChecklistTemplates: async () =>
    (await apiClient.get<ApiResponse<OffboardingChecklistTemplateItem[]>>('/api/v1/offboarding/settings/checklist')).data.data,

  createChecklistTemplate: async (payload: Omit<OffboardingChecklistTemplateItem, 'id' | 'defaultAssigneeName'>) =>
    (await apiClient.post<ApiResponse<OffboardingChecklistTemplateItem>>('/api/v1/offboarding/settings/checklist', payload)).data.data,

  updateChecklistTemplate: async (itemId: string, payload: Omit<OffboardingChecklistTemplateItem, 'id' | 'defaultAssigneeName'>) =>
    (await apiClient.put<ApiResponse<OffboardingChecklistTemplateItem>>(`/api/v1/offboarding/settings/checklist/${itemId}`, payload)).data.data,

  deleteChecklistTemplate: async (itemId: string) =>
    await apiClient.delete(`/api/v1/offboarding/settings/checklist/${itemId}`),
};
