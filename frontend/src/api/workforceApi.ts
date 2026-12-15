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
  WfPayrollPeriod,
  WfPayrollRecord,
  WfProject,
  WfSalaryStructure,
  WfWorkReport,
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
  createProject: async (payload: {
    name: string; description?: string; objectives?: string; startDate?: string; deadline?: string;
    priority?: WorkPriority; status?: ProjectStatus; managerUserId?: string; budgetAmount?: number;
  }) => (await apiClient.post<ApiResponse<WfProject>>('/api/v1/workforce/projects', payload)).data.data,
  updateProject: async (id: string, payload: Record<string, unknown>) =>
    (await apiClient.put<ApiResponse<WfProject>>(`/api/v1/workforce/projects/${id}`, payload)).data.data,
  assignMember: async (projectId: string, membershipId: string, roleOnProject = 'MEMBER') =>
    (await apiClient.post(`/api/v1/workforce/projects/${projectId}/members`, { membershipId, roleOnProject })).data.data,
  removeMember: async (projectId: string, membershipId: string) =>
    await apiClient.delete(`/api/v1/workforce/projects/${projectId}/members/${membershipId}`),
  createTask: async (projectId: string, payload: {
    title: string; description?: string; assigneeMembershipId?: string; dueDate?: string;
    estimatedHours?: number; priority?: WorkPriority; parentTaskId?: string;
  }) => (await apiClient.post(`/api/v1/workforce/projects/${projectId}/tasks`, payload)).data.data,
  updateTask: async (taskId: string, payload: {
    status?: ProjectTaskStatus; progressPercent?: number; feedback?: string; assigneeMembershipId?: string;
  }) => (await apiClient.put(`/api/v1/workforce/tasks/${taskId}`, payload)).data.data,
  createMilestone: async (projectId: string, payload: {
    title: string; membershipId?: string; amount: number; dueDate?: string; deliverableNotes?: string;
  }) => (await apiClient.post(`/api/v1/workforce/projects/${projectId}/milestones`, payload)).data.data,
  updateMilestoneStatus: async (milestoneId: string, status: MilestoneStatus) =>
    (await apiClient.patch(`/api/v1/workforce/milestones/${milestoneId}/status?status=${status}`)).data.data,

  // Work Reports
  listReports: async (from?: string, to?: string) => {
    const qs = from && to ? `?from=${from}&to=${to}` : '';
    return (await apiClient.get<ApiResponse<WfWorkReport[]>>(`/api/v1/workforce/reports${qs}`)).data.data;
  },
  reviewEntry: async (entryId: string, status: WorkEntryStatus, feedback?: string) =>
    (await apiClient.post<ApiResponse<WfWorkReport>>(`/api/v1/workforce/reports/entries/${entryId}/review`, { status, feedback })).data.data,
  amendReport: async (reportId: string, newApprovedMinutes: number, reason: string) =>
    (await apiClient.post<ApiResponse<WfWorkReport>>(`/api/v1/workforce/reports/${reportId}/amend`, { newApprovedMinutes, reason })).data.data,

  // Attendance
  getPolicy: async () =>
    (await apiClient.get<ApiResponse<WfAttendancePolicy>>('/api/v1/workforce/attendance/policy')).data.data,
  updatePolicy: async (payload: Partial<WfAttendancePolicy>) =>
    (await apiClient.put<ApiResponse<WfAttendancePolicy>>('/api/v1/workforce/attendance/policy', payload)).data.data,
  listHolidays: async () =>
    (await apiClient.get<ApiResponse<WfHoliday[]>>('/api/v1/workforce/attendance/holidays')).data.data,
  saveHoliday: async (payload: { holidayDate: string; name: string; optional?: boolean }) =>
    (await apiClient.post<ApiResponse<WfHoliday>>('/api/v1/workforce/attendance/holidays', payload)).data.data,
  deleteHoliday: async (id: string) =>
    await apiClient.delete(`/api/v1/workforce/attendance/holidays/${id}`),
  listLeaves: async () =>
    (await apiClient.get<ApiResponse<WfLeave[]>>('/api/v1/workforce/attendance/leaves')).data.data,
  saveLeave: async (payload: { membershipId: string; startDate: string; endDate: string; leaveType?: string; reason?: string }) =>
    (await apiClient.post<ApiResponse<WfLeave>>('/api/v1/workforce/attendance/leaves', payload)).data.data,
  listAttendance: async (from: string, to: string, membershipId?: string) => {
    const qs = membershipId ? `&membershipId=${membershipId}` : '';
    return (await apiClient.get<ApiResponse<WfAttendanceRecord[]>>(`/api/v1/workforce/attendance?from=${from}&to=${to}${qs}`)).data.data;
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
    annualCtc?: number; allowances?: number;
    projectId?: string; milestonePaymentType?: string; projectAmount?: number; completionCriteria?: string; notes?: string;
    defaultIncentives?: number; defaultBonus?: number; defaultDeductions?: number; payrollFrequency?: string; effectiveFrom: string;
  }) => (await apiClient.post<ApiResponse<WfCompensation>>('/api/v1/workforce/payroll/compensations', payload)).data.data,
  getEmployeeCompensationProfile: async (membershipId: string) =>
    (await apiClient.get<ApiResponse<WfEmployeeCompensationProfile>>(`/api/v1/workforce/payroll/compensations/${membershipId}/profile`)).data.data,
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
