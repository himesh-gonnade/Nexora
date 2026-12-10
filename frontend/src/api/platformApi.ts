import { apiClient } from './client';
import type { ApiResponse } from '../types/auth';
import type {
  ApplicationFilterParams,
  ApplicationFormField,
  ApplicationStage,
  AuditLog,
  CandidateProfile,
  Company,
  CompanyAdminInfo,
  CompanyModule,
  CompanyStatus,
  CompanyUser,
  Department,
  EmploymentType,
  Interview,
  InterviewStatus,
  InterviewType,
  JobApplication,
  JobOpening,
  JobStatus,
  MembershipStatus,
  OfferLetter,
  OnboardingRecord,
  OnboardingTask,
  OnboardingTaskStatus,
  PageResponse,
  Permission,
  PipelineStageConfig,
  PlatformModule,
  PlatformStats,
  Role,
} from '../types/platform';

export const platformApi = {
  // Super Admin
  getPlatformStats: async () =>
    (await apiClient.get<ApiResponse<PlatformStats>>('/api/v1/companies/stats')).data.data,
  listCompanies: async () =>
    (await apiClient.get<ApiResponse<Company[]>>('/api/v1/companies')).data.data,
  createCompany: async (payload: { name: string; domain?: string; industry?: string; size?: string }) =>
    (await apiClient.post<ApiResponse<Company>>('/api/v1/companies', payload)).data.data,
  updateCompanyStatus: async (id: string, status: CompanyStatus) =>
    (await apiClient.put<ApiResponse<Company>>(`/api/v1/companies/${id}/status`, { status })).data.data,
  createCompanyAdmin: async (
    companyId: string,
    payload: { fullName: string; email: string; password: string; phone?: string }
  ) => (await apiClient.post(`/api/v1/companies/${companyId}/admins`, payload)).data,
  listCompanyAdmins: async (companyId: string) =>
    (await apiClient.get<ApiResponse<CompanyAdminInfo[]>>(`/api/v1/companies/${companyId}/admins`)).data.data,
  deleteCompanyAdmin: async (companyId: string, membershipId: string) => {
    await apiClient.delete(`/api/v1/companies/${companyId}/admins/${membershipId}`);
  },
  listAllModules: async () =>
    (await apiClient.get<ApiResponse<PlatformModule[]>>('/api/v1/modules')).data.data,
  createCustomModule: async (payload: {
    code: string;
    name: string;
    description?: string;
    activeByDefault?: boolean;
  }) => (await apiClient.post<ApiResponse<PlatformModule>>('/api/v1/modules', payload)).data.data,
  listModulesForCompany: async (companyId: string) =>
    (await apiClient.get<ApiResponse<CompanyModule[]>>(`/api/v1/companies/${companyId}/modules`)).data.data,
  assignModulesToCompany: async (companyId: string, moduleIds: string[]) =>
    (await apiClient.post<ApiResponse<CompanyModule[]>>(`/api/v1/companies/${companyId}/modules`, { moduleIds })).data
      .data,
  removeModuleFromCompany: async (companyId: string, companyModuleId: string) => {
    await apiClient.delete(`/api/v1/companies/${companyId}/modules/${companyModuleId}`);
  },
  getPlatformAuditLogs: async () =>
    (await apiClient.get<ApiResponse<{ content: AuditLog[] }>>('/api/v1/audit/platform')).data.data.content,

  // Company Admin
  getCompanyProfile: async () =>
    (await apiClient.get<ApiResponse<Company>>('/api/v1/company/profile')).data.data,
  updateCompanyProfile: async (payload: { name: string; domain?: string; industry?: string; size?: string }) =>
    (await apiClient.put<ApiResponse<Company>>('/api/v1/company/profile', payload)).data.data,
  listCompanyUsers: async () =>
    (await apiClient.get<ApiResponse<CompanyUser[]>>('/api/v1/company/users')).data.data,
  inviteCompanyUser: async (payload: {
    fullName: string;
    email: string;
    password: string;
    departmentId?: string;
    roleIds?: string[];
  }) => (await apiClient.post<ApiResponse<CompanyUser>>('/api/v1/company/users/invite', payload)).data.data,
  updateCompanyUserStatus: async (membershipId: string, status: MembershipStatus) =>
    (await apiClient.put<ApiResponse<CompanyUser>>(`/api/v1/company/users/${membershipId}/status`, { status })).data
      .data,
  listDepartments: async () =>
    (await apiClient.get<ApiResponse<Department[]>>('/api/v1/company/departments')).data.data,
  createDepartment: async (payload: { name: string; code: string; description?: string }) =>
    (await apiClient.post<ApiResponse<Department>>('/api/v1/company/departments', payload)).data.data,
  listCompanyRoles: async () =>
    (await apiClient.get<ApiResponse<Role[]>>('/api/v1/company/roles')).data.data,
  createRole: async (payload: { name: string; description?: string; permissionIds?: string[] }) =>
    (await apiClient.post<ApiResponse<Role>>('/api/v1/company/roles', payload)).data.data,
  deleteRole: async (roleId: string) => {
    await apiClient.delete(`/api/v1/company/roles/${roleId}`);
  },
  listCompanyPermissions: async () =>
    (await apiClient.get<ApiResponse<Permission[]>>('/api/v1/company/permissions')).data.data,
  updateRolePermissions: async (roleId: string, permissionIds: string[]) =>
    (await apiClient.put<ApiResponse<Role>>(`/api/v1/company/roles/${roleId}/permissions`, { permissionIds })).data
      .data,
  listOwnCompanyModules: async () =>
    (await apiClient.get<ApiResponse<CompanyModule[]>>('/api/v1/company/modules')).data.data,
  updateOwnCompanyModuleStatus: async (companyModuleId: string, enabled: boolean) =>
    (await apiClient.put<ApiResponse<CompanyModule>>(`/api/v1/company/modules/${companyModuleId}/status`, { enabled }))
      .data.data,
  getCompanyAuditLogs: async () =>
    (await apiClient.get<ApiResponse<{ content: AuditLog[] }>>('/api/v1/company/audit')).data.data.content,

  // HR Hiring
  listCompanyJobs: async () =>
    (await apiClient.get<ApiResponse<JobOpening[]>>('/api/v1/hiring/jobs')).data.data,
  getCompanyJob: async (jobId: string) =>
    (await apiClient.get<ApiResponse<JobOpening>>(`/api/v1/hiring/jobs/${jobId}`)).data.data,
  createJob: async (payload: {
    title: string;
    description: string;
    requirements?: string;
    responsibilities?: string;
    requiredSkills?: string;
    educationalQualifications?: string;
    experienceRequirements?: string;
    applicationDeadline?: string;
    vacancies?: number;
    location?: string;
    employmentType: EmploymentType;
    salaryRange?: string;
    departmentId?: string;
    status?: JobStatus;
    applicationFormFields?: ApplicationFormField[];
    pipelineStages?: PipelineStageConfig[];
  }) => (await apiClient.post<ApiResponse<JobOpening>>('/api/v1/hiring/jobs', payload)).data.data,
  updateJob: async (
    jobId: string,
    payload: {
      title: string;
      description: string;
      requirements?: string;
      responsibilities?: string;
      requiredSkills?: string;
      educationalQualifications?: string;
      experienceRequirements?: string;
      applicationDeadline?: string;
      vacancies?: number;
      location?: string;
      employmentType: EmploymentType;
      salaryRange?: string;
      departmentId?: string;
      applicationFormFields?: ApplicationFormField[];
      pipelineStages?: PipelineStageConfig[];
    }
  ) => (await apiClient.put<ApiResponse<JobOpening>>(`/api/v1/hiring/jobs/${jobId}`, payload)).data.data,
  updateJobPipeline: async (jobId: string, pipelineStages: PipelineStageConfig[]) =>
    (await apiClient.put<ApiResponse<JobOpening>>(`/api/v1/hiring/jobs/${jobId}/pipeline`, { pipelineStages })).data.data,
  updateJobStatus: async (jobId: string, status: JobStatus) =>
    (await apiClient.put<ApiResponse<JobOpening>>(`/api/v1/hiring/jobs/${jobId}/status`, { status })).data.data,
  deleteJob: async (jobId: string) => {
    await apiClient.delete(`/api/v1/hiring/jobs/${jobId}`);
  },
  listCompanyApplications: async () =>
    (await apiClient.get<ApiResponse<JobApplication[]>>('/api/v1/hiring/applications')).data.data,
  searchCompanyApplications: async (params: ApplicationFilterParams) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      if (key === 'customFields' && typeof value === 'object' && !Array.isArray(value)) {
        const cleaned = Object.fromEntries(
          Object.entries(value as Record<string, string>).filter(([, v]) => v !== undefined && v !== null && v.trim() !== '')
        );
        if (Object.keys(cleaned).length > 0) {
          query.set('customFieldsJson', JSON.stringify(cleaned));
        }
      } else if (Array.isArray(value)) {
        if (value.length > 0) {
          value.forEach((v) => query.append(key, String(v)));
        }
      } else {
        query.set(key, String(value));
      }
    });
    return (
      await apiClient.get<ApiResponse<PageResponse<JobApplication>>>(
        `/api/v1/hiring/applications/search?${query.toString()}`
      )
    ).data.data;
  },
  getCompanyApplication: async (appId: string) =>
    (await apiClient.get<ApiResponse<JobApplication>>(`/api/v1/hiring/applications/${appId}`)).data.data,
  updateApplicationStage: async (
    appId: string,
    stage: ApplicationStage,
    hrNotes?: string,
    stageKey?: string
  ) =>
    (
      await apiClient.put<ApiResponse<JobApplication>>(`/api/v1/hiring/applications/${appId}/stage`, {
        stage,
        hrNotes,
        stageKey,
      })
    ).data.data,
  deleteApplication: async (appId: string) => {
    await apiClient.delete(`/api/v1/hiring/applications/${appId}`);
  },
  downloadApplicationResume: async (appId: string) =>
    (await apiClient.get<Blob>(`/api/v1/hiring/applications/${appId}/resume`, { responseType: 'blob' })).data,
  listCompanyInterviews: async () =>
    (await apiClient.get<ApiResponse<Interview[]>>('/api/v1/hiring/interviews')).data.data,
  getCompanyInterview: async (id: string) =>
    (await apiClient.get<ApiResponse<Interview>>(`/api/v1/hiring/interviews/${id}`)).data.data,
  scheduleInterview: async (payload: {
    applicationId: string;
    title: string;
    interviewType: InterviewType;
    interviewMode?: 'ONLINE' | 'OFFLINE';
    scheduledAt: string;
    durationMinutes?: number;
    meetingLink?: string;
    location?: string;
    interviewerName?: string;
    interviewerEmail?: string;
    instructions?: string;
    stageKey?: string;
  }) => (await apiClient.post<ApiResponse<Interview>>('/api/v1/hiring/interviews', payload)).data.data,
  rescheduleInterview: async (
    id: string,
    payload: {
      scheduledAt: string;
      durationMinutes?: number;
      interviewMode?: 'ONLINE' | 'OFFLINE';
      meetingLink?: string;
      location?: string;
      interviewerName?: string;
      interviewerEmail?: string;
      instructions?: string;
    }
  ) => (await apiClient.put<ApiResponse<Interview>>(`/api/v1/hiring/interviews/${id}/reschedule`, payload)).data.data,
  cancelInterview: async (id: string, reason?: string) =>
    (await apiClient.put<ApiResponse<Interview>>(`/api/v1/hiring/interviews/${id}/cancel`, { reason })).data.data,
  deleteInterview: async (id: string) => {
    await apiClient.delete(`/api/v1/hiring/interviews/${id}`);
  },
  recordInterviewFeedback: async (
    id: string,
    status: InterviewStatus,
    feedback: string,
    rating?: number,
    outcome?: 'PASSED' | 'FAILED'
  ) =>
    (
      await apiClient.put<ApiResponse<Interview>>(`/api/v1/hiring/interviews/${id}/feedback`, {
        status,
        feedback,
        rating,
        outcome,
      })
    ).data.data,
  listCompanyOffers: async () =>
    (await apiClient.get<ApiResponse<OfferLetter[]>>('/api/v1/hiring/offers')).data.data,
  sendOffer: async (payload: {
    applicationId: string;
    positionTitle: string;
    salaryOffered: string;
    startDate: string;
    terms?: string;
  }) => (await apiClient.post<ApiResponse<OfferLetter>>('/api/v1/hiring/offers', payload)).data.data,

  // Onboarding
  listOnboardings: async () =>
    (await apiClient.get<ApiResponse<OnboardingRecord[]>>('/api/v1/company/onboarding')).data.data,
  updateOnboardingTaskStatus: async (taskId: string, status: OnboardingTaskStatus) =>
    (await apiClient.put<ApiResponse<OnboardingTask>>(`/api/v1/company/onboarding/tasks/${taskId}/status`, { status }))
      .data.data,

  // Candidate
  getCandidateProfile: async () =>
    (await apiClient.get<ApiResponse<CandidateProfile>>('/api/v1/candidate/profile')).data.data,
  updateCandidateProfile: async (payload: Partial<CandidateProfile>) =>
    (await apiClient.put<ApiResponse<CandidateProfile>>('/api/v1/candidate/profile', payload)).data.data,
  uploadCandidateResume: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return (
      await apiClient.post<ApiResponse<CandidateProfile>>('/api/v1/candidate/profile/resume', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data.data;
  },
  downloadOwnResume: async () =>
    (await apiClient.get<Blob>('/api/v1/candidate/profile/resume', { responseType: 'blob' })).data,
  deleteCandidateResume: async () =>
    (await apiClient.delete<ApiResponse<CandidateProfile>>('/api/v1/candidate/profile/resume')).data.data,
  browsePublishedJobs: async () =>
    (await apiClient.get<ApiResponse<JobOpening[]>>('/api/v1/candidate/jobs')).data.data,
  applyForJob: async (jobId: string, coverLetter?: string, formResponses?: Record<string, string>) =>
    (
      await apiClient.post<ApiResponse<JobApplication>>(`/api/v1/candidate/jobs/${jobId}/apply`, {
        coverLetter,
        formResponses,
      })
    ).data.data,
  listCandidateApplications: async () =>
    (await apiClient.get<ApiResponse<JobApplication[]>>('/api/v1/candidate/applications')).data.data,
  listCandidateInterviews: async () =>
    (await apiClient.get<ApiResponse<Interview[]>>('/api/v1/candidate/interviews')).data.data,
  listCandidateOffers: async () =>
    (await apiClient.get<ApiResponse<OfferLetter[]>>('/api/v1/candidate/offers')).data.data,
  downloadOfferLetter: async (offerId: string) =>
    (await apiClient.get<Blob>(`/api/v1/candidate/offers/${offerId}/download`, { responseType: 'blob' })).data,
  acceptOffer: async (offerId: string) =>
    (await apiClient.post<ApiResponse<OfferLetter>>(`/api/v1/candidate/offers/${offerId}/accept`)).data.data,
  rejectOffer: async (offerId: string, rejectionReason: string) =>
    (await apiClient.post<ApiResponse<OfferLetter>>(`/api/v1/candidate/offers/${offerId}/reject`, { rejectionReason }))
      .data.data,
  declineOffer: async (offerId: string, rejectionReason: string) =>
    (await apiClient.post<ApiResponse<OfferLetter>>(`/api/v1/candidate/offers/${offerId}/decline`, { rejectionReason }))
      .data.data,
};
