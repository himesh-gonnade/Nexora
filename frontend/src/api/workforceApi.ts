import { apiClient } from './client';
import type {
  ActivityType,
  AdjustmentType,
  AttendanceStatus,
  CompensationModel,
  MilestoneStatus,
  ProjectStatus,
  ProjectTaskStatus,
  RoundingRule,
  WfAttendanceCorrection,
  WfAttendancePolicy,
  WfAttendanceRecord,
  WfAttendanceSummary,
  WfCompensation,
  WfEmployeeCompensationProfile,
  WfEmployeeOption,
  WfEmployeeSelfDashboard,
  WfHoliday,
  WfLeave,
  WfLeaveBalance,
  WfPayrollPeriod,
  WfPayrollRecord,
  WfProject,
  WfProjectActivity,
  WfProjectDocument,
  WfProjectTask,
  WfSalaryStructure,
  WfTaskOverview,
  WfWorkingDaysPreview,
  WfWorkReport,
  WfWorkReportEntry,
  WorkEntryStatus,
  WorkPriority,
} from '../types/workforce';

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export const workforceApi = {
  listEmployees: async () =>
    (await apiClient.get<ApiResponse<WfEmployeeOption[]>>('/api/v1/workforce/employees')).data.data,

  // Projects
  listProjects: async (includeArchived = false) =>
    (await apiClient.get<ApiResponse<WfProject[]>>(`/api/v1/workforce/projects?includeArchived=${includeArchived}`)).data.data,
  getProject: async (id: string) =>
    (await apiClient.get<ApiResponse<WfProject>>(`/api/v1/workforce/projects/${id}`)).data.data,
  createProject: async (payload: {
    name: string; description?: string; objectives?: string; startDate?: string; deadline?: string;
    priority?: WorkPriority; status?: ProjectStatus; managerUserId?: string; budgetAmount?: number;
  }) => (await apiClient.post<ApiResponse<WfProject>>('/api/v1/workforce/projects', payload)).data.data,
  updateProject: async (id: string, payload: Record<string, unknown>) =>
    (await apiClient.put<ApiResponse<WfProject>>(`/api/v1/workforce/projects/${id}`, payload)).data.data,
  assignMember: async (projectId: string, membershipId: string, roleOnProject = 'MEMBER', responsibilities?: string) =>
    (await apiClient.post(`/api/v1/workforce/projects/${projectId}/members`, { membershipId, roleOnProject, responsibilities })).data.data,
  removeMember: async (projectId: string, membershipId: string) =>
    await apiClient.delete(`/api/v1/workforce/projects/${projectId}/members/${membershipId}`),
  createTask: async (projectId: string, payload: {
    title: string; description?: string; assigneeMembershipId?: string; assigneeMembershipIds?: string[]; startDate?: string; dueDate?: string;
    estimatedHours?: number; priority?: WorkPriority; parentTaskId?: string;
  }) => (await apiClient.post<ApiResponse<WfProjectTask>>(`/api/v1/workforce/projects/${projectId}/tasks`, payload)).data.data,
  updateTask: async (taskId: string, payload: {
    title?: string; description?: string; startDate?: string; dueDate?: string; priority?: WorkPriority;
    status?: ProjectTaskStatus; progressPercent?: number; feedback?: string; assigneeMembershipId?: string; assigneeMembershipIds?: string[];
  }) => (await apiClient.put<ApiResponse<WfProjectTask>>(`/api/v1/workforce/tasks/${taskId}`, payload)).data.data,
  deleteTask: async (taskId: string) =>
    await apiClient.delete(`/api/v1/workforce/tasks/${taskId}`),
  listIndependentTasks: async (params?: { assigneeMembershipId?: string; priority?: WorkPriority; status?: ProjectTaskStatus }) => {
    const q = new URLSearchParams();
    if (params?.assigneeMembershipId) q.set('assigneeMembershipId', params.assigneeMembershipId);
    if (params?.priority) q.set('priority', params.priority);
    if (params?.status) q.set('status', params.status);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return (await apiClient.get<ApiResponse<WfProjectTask[]>>(`/api/v1/workforce/independent-tasks${qs}`)).data.data;
  },
  createIndependentTasks: async (
    payload: {
      title: string; description?: string; assigneeMembershipIds?: string[]; startDate?: string; dueDate?: string;
      estimatedHours?: number; priority?: WorkPriority;
    },
    attachment?: File | null
  ) => {
    if (attachment) {
      const fd = new FormData();
      fd.append('data', JSON.stringify(payload));
      fd.append('attachment', attachment);
      return (
        await apiClient.post<ApiResponse<WfProjectTask[]>>('/api/v1/workforce/independent-tasks', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      ).data.data;
    }
    return (await apiClient.post<ApiResponse<WfProjectTask[]>>('/api/v1/workforce/independent-tasks', payload)).data.data;
  },
  downloadTaskAttachment: async (taskId: string) =>
    (await apiClient.get<Blob>(`/api/v1/workforce/tasks/${taskId}/attachment`, { responseType: 'blob' })).data,
  getTaskOverview: async () =>
    (await apiClient.get<ApiResponse<WfTaskOverview>>('/api/v1/workforce/tasks/overview')).data.data,
  listTaskReports: async (taskId: string) =>
    (await apiClient.get<ApiResponse<WfWorkReportEntry[]>>(`/api/v1/workforce/tasks/${taskId}/reports`)).data.data,
  listProjectDocuments: async (projectId: string) =>
    (await apiClient.get<ApiResponse<WfProjectDocument[]>>(`/api/v1/workforce/projects/${projectId}/documents`)).data.data,
  uploadProjectDocument: async (projectId: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return (
      await apiClient.post<ApiResponse<WfProjectDocument>>(`/api/v1/workforce/projects/${projectId}/documents`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data.data;
  },
  downloadProjectDocument: async (docId: string) =>
    (await apiClient.get<Blob>(`/api/v1/workforce/project-documents/${docId}/download`, { responseType: 'blob' })).data,
  deleteProjectDocument: async (docId: string) =>
    await apiClient.delete(`/api/v1/workforce/project-documents/${docId}`),
  listProjectActivities: async (projectId: string) =>
    (await apiClient.get<ApiResponse<WfProjectActivity[]>>(`/api/v1/workforce/projects/${projectId}/activities`)).data.data,
  createMilestone: async (projectId: string, payload: {
    title: string; description?: string; membershipId?: string; membershipIds?: string[]; amount: number; dueDate?: string; deliverableNotes?: string;
  }) => (await apiClient.post(`/api/v1/workforce/projects/${projectId}/milestones`, payload)).data.data,
  updateMilestone: async (milestoneId: string, payload: {
    title?: string; description?: string; membershipId?: string; membershipIds?: string[]; amount?: number; dueDate?: string; deliverableNotes?: string;
  }) => (await apiClient.put(`/api/v1/workforce/milestones/${milestoneId}`, payload)).data.data,
  updateMilestoneStatus: async (milestoneId: string, status: MilestoneStatus) =>
    (await apiClient.patch(`/api/v1/workforce/milestones/${milestoneId}/status?status=${status}`)).data.data,

  // Work Reports
  listReports: async (filters?: {
    from?: string;
    to?: string;
    membershipId?: string;
    projectId?: string;
    status?: string;
    durationType?: string;
  }) => {
    const q = new URLSearchParams();
    if (filters?.from) q.set('from', filters.from);
    if (filters?.to) q.set('to', filters.to);
    if (filters?.membershipId) q.set('membershipId', filters.membershipId);
    if (filters?.projectId) q.set('projectId', filters.projectId);
    if (filters?.status) q.set('status', filters.status);
    if (filters?.durationType) q.set('durationType', filters.durationType);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return (await apiClient.get<ApiResponse<WfWorkReport[]>>(`/api/v1/workforce/reports${qs}`)).data.data;
  },
  reviewEntry: async (entryId: string, status: WorkEntryStatus, feedback?: string, markTaskCompleted = false) =>
    (
      await apiClient.post<ApiResponse<WfWorkReport>>(`/api/v1/workforce/reports/entries/${entryId}/review`, {
        status,
        feedback,
        markTaskCompleted,
      })
    ).data.data,
  amendReport: async (reportId: string, newApprovedMinutes: number, reason: string) =>
    (await apiClient.post<ApiResponse<WfWorkReport>>(`/api/v1/workforce/reports/${reportId}/amend`, { newApprovedMinutes, reason })).data.data,

  // Attendance
  getPolicy: async () =>
    (await apiClient.get<ApiResponse<WfAttendancePolicy>>('/api/v1/workforce/attendance/policy')).data.data,
  updatePolicy: async (payload: Partial<WfAttendancePolicy>) =>
    (await apiClient.put<ApiResponse<WfAttendancePolicy>>('/api/v1/workforce/attendance/policy', payload)).data.data,
  listHolidays: async (year?: number) => {
    const qs = year ? `?year=${year}` : '';
    return (await apiClient.get<ApiResponse<WfHoliday[]>>(`/api/v1/workforce/attendance/holidays${qs}`)).data.data;
  },
  saveHoliday: async (payload: {
    id?: string;
    holidayDate: string;
    name: string;
    optional?: boolean;
    description?: string;
    holidayType?: string;
    status?: string;
    applicableDepartmentIds?: string[];
    recurrenceType?: string;
    applyToFutureOccurrences?: boolean;
  }) => (await apiClient.post<ApiResponse<WfHoliday>>('/api/v1/workforce/attendance/holidays', payload)).data.data,
  cancelHoliday: async (id: string) =>
    (await apiClient.post<ApiResponse<WfHoliday>>(`/api/v1/workforce/attendance/holidays/${id}/cancel`)).data.data,
  deleteHoliday: async (id: string) =>
    await apiClient.delete(`/api/v1/workforce/attendance/holidays/${id}`),
  listLeavePolicies: async () =>
    (await apiClient.get<ApiResponse<import('../types/workforce').WfLeavePolicy[]>>('/api/v1/workforce/attendance/leave-policies')).data.data,
  saveLeavePolicies: async (policies: import('../types/workforce').WfLeavePolicy[]) =>
    (await apiClient.put<ApiResponse<import('../types/workforce').WfLeavePolicy[]>>('/api/v1/workforce/attendance/leave-policies', { policies })).data.data,
  syncLeaveCredits: async (asOfDate?: string) => {
    const qs = asOfDate ? `?asOfDate=${asOfDate}` : '';
    return (await apiClient.post<ApiResponse<{ creditsCreated: number }>>(`/api/v1/workforce/attendance/leave-policies/sync-credits${qs}`)).data.data;
  },
  cancelLeaveByHr: async (leaveId: string) =>
    (await apiClient.post<ApiResponse<WfLeave>>(`/api/v1/workforce/attendance/leaves/${leaveId}/hr-cancel`)).data.data,
  listLeaves: async () =>
    (await apiClient.get<ApiResponse<WfLeave[]>>('/api/v1/workforce/attendance/leaves')).data.data,
  listMyLeaves: async () =>
    (await apiClient.get<ApiResponse<WfLeave[]>>('/api/v1/workforce/attendance/leaves/me')).data.data,
  getMyLeaveBalances: async (year?: number) => {
    const qs = year ? `?year=${year}` : '';
    return (await apiClient.get<ApiResponse<WfLeaveBalance[]>>(`/api/v1/workforce/attendance/leaves/balances${qs}`)).data.data;
  },
  applyLeave: async (payload: { startDate: string; endDate: string; leaveType: string; reason: string }) =>
    (await apiClient.post<ApiResponse<WfLeave>>('/api/v1/workforce/attendance/leaves/apply', payload)).data.data,
  cancelMyLeave: async (leaveId: string) =>
    (await apiClient.post<ApiResponse<WfLeave>>(`/api/v1/workforce/attendance/leaves/${leaveId}/cancel`)).data.data,
  reviewLeave: async (leaveId: string, status: 'APPROVED' | 'REJECTED', rejectionReason?: string) =>
    (await apiClient.post<ApiResponse<WfLeave>>(`/api/v1/workforce/attendance/leaves/${leaveId}/review`, { status, rejectionReason })).data.data,
  saveLeave: async (payload: { membershipId: string; startDate: string; endDate: string; leaveType?: string; reason?: string }) =>
    (await apiClient.post<ApiResponse<WfLeave>>('/api/v1/workforce/attendance/leaves', payload)).data.data,
  listAttendance: async (from: string, to: string, membershipId?: string) => {
    const qs = membershipId ? `&membershipId=${membershipId}` : '';
    return (await apiClient.get<ApiResponse<WfAttendanceRecord[]>>(`/api/v1/workforce/attendance?from=${from}&to=${to}${qs}`)).data.data;
  },
  searchAttendance: async (params: {
    from?: string;
    to?: string;
    date?: string;
    membershipIds?: string[];
    statuses?: AttendanceStatus[];
    source?: string;
    minHours?: string;
    maxHours?: string;
    payableDay?: string;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
    page?: number;
    size?: number;
  }) => {
    const q = new URLSearchParams();
    if (params.from) q.set('from', params.from);
    if (params.to) q.set('to', params.to);
    if (params.date) q.set('date', params.date);
    params.membershipIds?.forEach((id) => q.append('membershipIds', id));
    params.statuses?.forEach((s) => q.append('statuses', s));
    if (params.source) q.set('source', params.source);
    if (params.minHours) q.set('minHours', params.minHours);
    if (params.maxHours) q.set('maxHours', params.maxHours);
    if (params.payableDay) q.set('payableDay', params.payableDay);
    if (params.sortBy) q.set('sortBy', params.sortBy);
    if (params.sortDir) q.set('sortDir', params.sortDir);
    q.set('page', String(params.page ?? 0));
    q.set('size', String(params.size ?? 20));
    return (
      await apiClient.get<
        ApiResponse<{
          content: WfAttendanceRecord[];
          page: number;
          size: number;
          totalElements: number;
          totalPages: number;
          last: boolean;
        }>
      >(`/api/v1/workforce/attendance/search?${q.toString()}`)
    ).data.data;
  },
  summarizeAttendance: async (from: string, to: string, membershipId?: string) => {
    const qs = membershipId ? `&membershipId=${membershipId}` : '';
    return (await apiClient.get<ApiResponse<WfAttendanceSummary>>(`/api/v1/workforce/attendance/summary?from=${from}&to=${to}${qs}`)).data.data;
  },
  correctAttendance: async (attendanceId: string, status: AttendanceStatus, approvedMinutes: number, reason: string) =>
    (await apiClient.post<ApiResponse<WfAttendanceRecord>>(`/api/v1/workforce/attendance/${attendanceId}/correct`, { status, approvedMinutes, reason })).data.data,
  listAttendanceCorrections: async (attendanceId: string) =>
    (await apiClient.get<ApiResponse<WfAttendanceCorrection[]>>(`/api/v1/workforce/attendance/${attendanceId}/corrections`)).data.data,
  exportAttendanceCsv: async (from: string, to: string) =>
    (await apiClient.get<Blob>(`/api/v1/workforce/attendance/export?from=${from}&to=${to}`, { responseType: 'blob' })).data,

  // Payroll
  listFormulaVariables: async () =>
    (await apiClient.get<ApiResponse<string[]>>('/api/v1/workforce/payroll/variables')).data.data,
  previewFormula: async (formulaExpression: string, sampleVariables: Record<string, number>, roundingRule: RoundingRule = 'ROUND_HALF_UP_2') =>
    (await apiClient.post<ApiResponse<{ valid: boolean; result?: number; message: string }>>('/api/v1/workforce/payroll/formula/preview', { formulaExpression, sampleVariables, roundingRule })).data.data,
  listStructures: async () =>
    (await apiClient.get<ApiResponse<WfSalaryStructure[]>>('/api/v1/workforce/payroll/structures')).data.data,
  createStructure: async (payload: {
    name: string; description?: string; compensationModel: CompensationModel; formulaExpression: string; roundingRule?: RoundingRule; notes?: string;
  }) => (await apiClient.post<ApiResponse<WfSalaryStructure>>('/api/v1/workforce/payroll/structures', payload)).data.data,
  listCompensations: async () =>
    (await apiClient.get<ApiResponse<WfCompensation[]>>('/api/v1/workforce/payroll/compensations')).data.data,
  saveCompensation: async (payload: {
    membershipId: string; salaryStructureId?: string; compensationModel: CompensationModel;
    monthlySalary?: number; dailyRate?: number; hourlyRate?: number;
    annualCtc?: number; monthlyCtc?: number; monthlyGrossSalary?: number;
    basicSalary?: number; hra?: number; specialAllowances?: number; otherAllowances?: number;
    allowances?: number; providentFund?: number; professionalTax?: number; otherDeductions?: number;
    revisionReason?: string;
    projectId?: string; milestonePaymentType?: string; projectAmount?: number; completionCriteria?: string; notes?: string;
    defaultIncentives?: number; defaultBonus?: number; defaultDeductions?: number; payrollFrequency?: string; effectiveFrom: string;
  }) => (await apiClient.post<ApiResponse<WfCompensation>>('/api/v1/workforce/payroll/compensations', payload)).data.data,
  getEmployeeCompensationProfile: async (membershipId: string) =>
    (await apiClient.get<ApiResponse<WfEmployeeCompensationProfile>>(`/api/v1/workforce/payroll/compensations/${membershipId}/profile`)).data.data,
  previewWorkingDays: async (startDate: string, endDate: string) =>
    (
      await apiClient.get<ApiResponse<WfWorkingDaysPreview>>('/api/v1/workforce/payroll/working-days-preview', {
        params: { startDate, endDate },
      })
    ).data.data,
  listPeriods: async () =>
    (await apiClient.get<ApiResponse<WfPayrollPeriod[]>>('/api/v1/workforce/payroll/periods')).data.data,
  createPeriod: async (payload: { name: string; startDate: string; endDate: string; scheduledWorkingDays?: number }) =>
    (await apiClient.post<ApiResponse<WfPayrollPeriod>>('/api/v1/workforce/payroll/periods', payload)).data.data,
  processPeriod: async (periodId: string) =>
    (await apiClient.post<ApiResponse<WfPayrollRecord[]>>(`/api/v1/workforce/payroll/periods/${periodId}/process`)).data.data,
  listPeriodRecords: async (periodId: string) =>
    (await apiClient.get<ApiResponse<WfPayrollRecord[]>>(`/api/v1/workforce/payroll/periods/${periodId}/records`)).data.data,
  finalizePeriod: async (periodId: string) =>
    (await apiClient.post(`/api/v1/workforce/payroll/periods/${periodId}/finalize`)).data.data,
  finalizeRecord: async (recordId: string) =>
    (await apiClient.post(`/api/v1/workforce/payroll/records/${recordId}/finalize`)).data.data,
  approveRecord: async (recordId: string) =>
    (await apiClient.post<ApiResponse<WfPayrollRecord>>(`/api/v1/workforce/payroll/records/${recordId}/approve`)).data.data,
  markRecordPaid: async (recordId: string, paymentReference?: string) =>
    (await apiClient.post<ApiResponse<WfPayrollRecord>>(`/api/v1/workforce/payroll/records/${recordId}/pay`, { paymentReference })).data.data,
  holdRecord: async (recordId: string) =>
    (await apiClient.post<ApiResponse<WfPayrollRecord>>(`/api/v1/workforce/payroll/records/${recordId}/hold`)).data.data,
  addAdjustment: async (recordId: string, adjustmentType: AdjustmentType, amount: number, reason: string) =>
    (await apiClient.post(`/api/v1/workforce/payroll/records/${recordId}/adjustments`, { adjustmentType, amount, reason })).data.data,
  downloadPayslip: async (recordId: string) =>
    (await apiClient.get<Blob>(`/api/v1/workforce/payroll/records/${recordId}/payslip`, { responseType: 'blob' })).data,

  // Employee Self-Service
  myDashboard: async () =>
    (await apiClient.get<ApiResponse<WfEmployeeSelfDashboard>>('/api/v1/workforce/me/dashboard')).data.data,
  myProjects: async () =>
    (await apiClient.get<ApiResponse<WfProject[]>>('/api/v1/workforce/me/projects')).data.data,
  myTasks: async () =>
    (await apiClient.get<ApiResponse<WfProjectTask[]>>('/api/v1/workforce/me/tasks')).data.data,
  myReports: async () =>
    (await apiClient.get<ApiResponse<WfWorkReport[]>>('/api/v1/workforce/me/reports')).data.data,
  saveMyReport: async (payload: {
    workDate: string;
    submit: boolean;
    entries: Array<{
      projectId?: string; taskId?: string; activityType: ActivityType;
      description: string; durationMinutes: number; hours?: number; minutes?: number; progressPercent?: number;
      deliverableNotes?: string; attachmentUrl?: string; remarks?: string;
    }>;
  }) => (await apiClient.post<ApiResponse<WfWorkReport>>('/api/v1/workforce/me/reports', payload)).data.data,
  myAttendance: async (from: string, to: string) =>
    (await apiClient.get<ApiResponse<WfAttendanceRecord[]>>(`/api/v1/workforce/me/attendance?from=${from}&to=${to}`)).data.data,
  myPayroll: async () =>
    (await apiClient.get<ApiResponse<WfPayrollRecord[]>>('/api/v1/workforce/me/payroll')).data.data,
};
