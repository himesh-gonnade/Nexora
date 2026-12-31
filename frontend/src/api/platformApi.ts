import { apiClient } from './client';
import type { ApiResponse } from '../types/auth';
import type {
  ApplicationFilterParams,
  ApplicationFormField,
  ApplicationStage,
  AuditLog,
  BankChangeRequest,
  BankVerificationHistoryItem,
  CandidateNotification,
  CandidateProfile,
  Company,
  CompanyAdminInfo,
  CompanyModule,
  CompanyStatus,
  CompanyUser,
  Department,
  EmploymentType,
  Interview,
  InterviewAvailability,
  InterviewStatus,
  InterviewType,
  JobApplication,
  JobOpening,
  JobStatus,
  MembershipStatus,
  OfferLetter,
  OnboardingActivityLog,
  OnboardingDashboard,
  OnboardingDepartment,
  OnboardingDocument,
  OnboardingDocumentConfig,
  OnboardingDocumentStatus,
  OnboardingLifecycleStage,
  OnboardingRecord,
  OnboardingReports,
  OnboardingSettings,
  OnboardingStatus,
  OnboardingTask,
  OnboardingTaskStatus,
  OnboardingTemplate,
  OnboardingWorkspace,
  OrientationSession,
  OrientationSessionStatus,
  OrientationSessionType,
  OrientationTemplate,
  PageResponse,
  PayrollOnboarding,
  PayrollSetupStatus,
  Permission,
  PipelineStageConfig,
  PlatformModule,
  PlatformStats,
  Role,
  SelfServiceOnboarding,
  TaskPriority,
  TrainingAssignment,
  Agreement,
  AgreementSignature,
  AgreementType,
  AssetAllocation,
  AssetAllocationStatus,
  AttendanceStatus,
  DocumentVerificationLog,
  EmployeeOnboardingProfile,
  ITProvisioning,
  CandidateMatch,
  JobMatchingOverview,
  MatchingRun,
  MatchingRunResults,
  MatchingWeights,
  CandidateRecord,
  CandidateDetail,
  TalentPool,
  TalentPoolMatchResult,
  ImportUploadResponse,
  ImportPreviewResponse,
  ImportSummaryResponse,
  ImportJob,
} from '../types/platform';

export const platformApi = {
  // Super Admin
  getPlatformStats: async () =>
    (await apiClient.get<ApiResponse<PlatformStats>>('/api/v1/companies/stats')).data.data,
  listCompanies: async () =>
    (await apiClient.get<ApiResponse<Company[]>>('/api/v1/companies')).data.data,
  getCompany: async (id: string) =>
    (await apiClient.get<ApiResponse<Company>>(`/api/v1/companies/${id}`)).data.data,
  createCompany: async (payload: { name: string; domain?: string; industry?: string; size?: string }) =>
    (await apiClient.post<ApiResponse<Company>>('/api/v1/companies', payload)).data.data,
  updateCompany: async (id: string, payload: { name: string; domain?: string; industry?: string; size?: string }) =>
    (await apiClient.put<ApiResponse<Company>>(`/api/v1/companies/${id}`, payload)).data.data,
  deleteCompany: async (id: string) =>
    (await apiClient.delete<ApiResponse<Company>>(`/api/v1/companies/${id}`)).data,
  updateCompanyStatus: async (id: string, status: CompanyStatus) =>
    (await apiClient.put<ApiResponse<Company>>(`/api/v1/companies/${id}/status`, { status })).data.data,
  createCompanyAdmin: async (
    companyId: string,
    payload: { fullName: string; email: string; password: string; phone?: string }
  ) => (await apiClient.post(`/api/v1/companies/${companyId}/admins`, payload)).data,
  listCompanyAdmins: async (companyId: string) =>
    (await apiClient.get<ApiResponse<CompanyAdminInfo[]>>(`/api/v1/companies/${companyId}/admins`)).data.data,
  updateCompanyAdmin: async (
    companyId: string,
    membershipId: string,
    payload: { fullName: string; email: string; phone?: string; status?: 'ACTIVE' | 'INVITED' | 'SUSPENDED' }
  ) =>
    (await apiClient.put<ApiResponse<CompanyAdminInfo>>(`/api/v1/companies/${companyId}/admins/${membershipId}`, payload))
      .data.data,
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
  updateCompanyUser: async (
    membershipId: string,
    payload: {
      departmentId?: string;
      roleIds?: string[];
      reportingManagerId?: string;
      designation?: string;
      employmentType?: string;
      workLocation?: string;
    }
  ) =>
    (await apiClient.put<ApiResponse<CompanyUser>>(`/api/v1/company/users/${membershipId}`, payload)).data.data,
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
    salaryMin?: number;
    salaryMax?: number;
    salaryCurrency?: string;
    salaryFrequency?: 'HOURLY' | 'DAILY' | 'MONTHLY' | 'YEARLY';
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
      salaryMin?: number;
      salaryMax?: number;
      salaryCurrency?: string;
      salaryFrequency?: 'HOURLY' | 'DAILY' | 'MONTHLY' | 'YEARLY';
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
  checkInterviewAvailability: async (params: {
    scheduledAt: string;
    durationMinutes?: number;
    interviewerName?: string;
    interviewerEmail?: string;
    excludeInterviewId?: string;
  }) =>
    (
      await apiClient.get<ApiResponse<InterviewAvailability>>('/api/v1/hiring/interviews/availability', {
        params,
      })
    ).data.data,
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
    salaryAmount?: number;
    salaryCurrency?: string;
    salaryFrequency?: 'HOURLY' | 'DAILY' | 'MONTHLY' | 'YEARLY';
    startDate: string;
    terms?: string;
  }) => (await apiClient.post<ApiResponse<OfferLetter>>('/api/v1/hiring/offers', payload)).data.data,
  uploadOfferLetter: async (payload: {
    applicationId: string;
    file: File;
    positionTitle?: string;
    salaryOffered?: string;
    startDate?: string;
    notes?: string;
  }) => {
    const formData = new FormData();
    formData.append('applicationId', payload.applicationId);
    formData.append('file', payload.file);
    if (payload.positionTitle) formData.append('positionTitle', payload.positionTitle);
    if (payload.salaryOffered) formData.append('salaryOffered', payload.salaryOffered);
    if (payload.startDate) formData.append('startDate', payload.startDate);
    if (payload.notes) formData.append('notes', payload.notes);
    return (
      await apiClient.post<ApiResponse<OfferLetter>>('/api/v1/hiring/offers/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data.data;
  },
  replaceOfferLetter: async (offerId: string, file: File, reason?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    if (reason) formData.append('reason', reason);
    return (
      await apiClient.put<ApiResponse<OfferLetter>>(`/api/v1/hiring/offers/${offerId}/replace`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data.data;
  },
  resendOfferNotification: async (offerId: string) =>
    (await apiClient.post<ApiResponse<OfferLetter>>(`/api/v1/hiring/offers/${offerId}/resend`)).data.data,
  downloadCompanyOfferLetter: async (offerId: string, inline = false) =>
    (
      await apiClient.get<Blob>(`/api/v1/hiring/offers/${offerId}/download`, {
        params: inline ? { inline: true } : undefined,
        responseType: 'blob',
      })
    ).data,

  // Onboarding
  getOnboardingDashboard: async (params?: {
    departmentId?: string;
    designation?: string;
    status?: OnboardingStatus;
    fromDate?: string;
    toDate?: string;
  }) => (await apiClient.get<ApiResponse<OnboardingDashboard>>('/api/v1/company/onboarding/dashboard', { params })).data.data,
  getOnboardingReports: async (params?: { fromDate?: string; toDate?: string; departmentId?: string }) =>
    (await apiClient.get<ApiResponse<OnboardingReports>>('/api/v1/company/onboarding/reports', { params })).data.data,
  exportOnboardingReportCsv: async (params?: { fromDate?: string; toDate?: string; departmentId?: string }) =>
    (await apiClient.get<Blob>('/api/v1/company/onboarding/reports/export', { params, responseType: 'blob' })).data,
  listOnboardings: async () =>
    (await apiClient.get<ApiResponse<OnboardingRecord[]>>('/api/v1/company/onboarding')).data.data,
  getOnboarding: async (onboardingId: string) =>
    (await apiClient.get<ApiResponse<OnboardingRecord>>(`/api/v1/company/onboarding/${onboardingId}`)).data.data,
  getOnboardingWorkspace: async (onboardingId: string) =>
    (await apiClient.get<ApiResponse<OnboardingWorkspace>>(`/api/v1/company/onboarding/${onboardingId}/workspace`)).data.data,
  listAcceptedOffersPendingOnboarding: async () =>
    (await apiClient.get<ApiResponse<Array<{
      offerId: string;
      applicationId: string;
      candidateName: string;
      candidateEmail: string;
      positionTitle: string;
      salaryOffered: string;
      startDate: string;
    }>>>('/api/v1/company/onboarding/accepted-offers-pending')).data.data,
  importOnboardingFromOffer: async (payload: {
    offerId: string;
    templateId?: string;
    coordinatorUserId?: string;
    reportingManagerId?: string;
  }) => (await apiClient.post<ApiResponse<OnboardingRecord>>('/api/v1/company/onboarding/import-offer', payload)).data.data,
  updateOnboardingHire: async (
    onboardingId: string,
    payload: {
      startDate?: string;
      departmentId?: string;
      templateId?: string;
      coordinatorUserId?: string;
      reportingManagerId?: string;
      status?: OnboardingStatus;
      lifecycleStage?: OnboardingLifecycleStage;
      reason?: string;
      joiningConfirmed?: boolean;
    }
  ) => (await apiClient.put<ApiResponse<OnboardingRecord>>(`/api/v1/company/onboarding/${onboardingId}`, payload)).data.data,
  activateEmployee: async (onboardingId: string) =>
    (await apiClient.post<ApiResponse<OnboardingRecord>>(`/api/v1/company/onboarding/${onboardingId}/activate`)).data.data,
  deleteOnboarding: async (onboardingId: string) =>
    (await apiClient.delete<ApiResponse<void>>(`/api/v1/company/onboarding/${onboardingId}`)).data,
  getOnboardingHistory: async (onboardingId: string) =>
    (await apiClient.get<ApiResponse<OnboardingActivityLog[]>>(`/api/v1/company/onboarding/${onboardingId}/history`)).data.data,

  // Onboarding Tasks
  listOnboardingTasks: async (params?: {
    onboardingId?: string;
    department?: OnboardingDepartment;
    status?: OnboardingTaskStatus;
  }) => (await apiClient.get<ApiResponse<OnboardingTask[]>>('/api/v1/company/onboarding/tasks', { params })).data.data,
  addOnboardingTask: async (
    onboardingId: string,
    payload: {
      title: string;
      description?: string;
      dueDate?: string;
      assignedDepartment?: OnboardingDepartment;
      assignedToUserId?: string;
      priority?: TaskPriority;
      stage?: OnboardingLifecycleStage;
      stageId?: string;
      assignedToType?: string;
      approvalRequired?: boolean;
      dependsOnTaskId?: string;
      comments?: string;
    }
  ) => (await apiClient.post<ApiResponse<OnboardingTask>>(`/api/v1/company/onboarding/${onboardingId}/tasks`, payload)).data.data,
  updateOnboardingTask: async (
    taskId: string,
    payload: {
      title?: string;
      description?: string;
      dueDate?: string;
      assignedDepartment?: OnboardingDepartment;
      assignedToUserId?: string;
      priority?: TaskPriority;
      stage?: OnboardingLifecycleStage;
      status?: OnboardingTaskStatus;
      approvalRequired?: boolean;
      comments?: string;
    }
  ) => (await apiClient.put<ApiResponse<OnboardingTask>>(`/api/v1/company/onboarding/tasks/${taskId}`, payload)).data.data,
  updateOnboardingTaskStatus: async (taskId: string, status: OnboardingTaskStatus) =>
    (await apiClient.put<ApiResponse<OnboardingTask>>(`/api/v1/company/onboarding/tasks/${taskId}/status`, { status }))
      .data.data,
  approveOnboardingTask: async (taskId: string) =>
    (await apiClient.post<ApiResponse<OnboardingTask>>(`/api/v1/company/onboarding/tasks/${taskId}/approve`)).data.data,
  deleteOnboardingTask: async (taskId: string) =>
    (await apiClient.delete<ApiResponse<void>>(`/api/v1/company/onboarding/tasks/${taskId}`)).data,

  // Onboarding Documents
  listDocumentConfigs: async (templateId?: string) =>
    (await apiClient.get<ApiResponse<OnboardingDocumentConfig[]>>('/api/v1/company/onboarding/documents/configs', { params: { templateId } })).data.data,
  createDocumentConfig: async (payload: {
    category: string;
    documentName: string;
    description?: string;
    mandatory?: boolean;
    verificationRequired?: boolean;
    stageId?: string;
    uploadedByRole?: string;
    templateId?: string;
  }) => (await apiClient.post<ApiResponse<OnboardingDocumentConfig>>('/api/v1/company/onboarding/documents/configs', payload)).data.data,
  deleteDocumentConfig: async (configId: string) =>
    (await apiClient.delete<ApiResponse<void>>(`/api/v1/company/onboarding/documents/configs/${configId}`)).data,
  listOnboardingDocuments: async (onboardingId?: string) =>
    (await apiClient.get<ApiResponse<OnboardingDocument[]>>('/api/v1/company/onboarding/documents', { params: { onboardingId } })).data.data,
  uploadOnboardingDocument: async (
    onboardingId: string,
    file: File,
    opts?: { documentId?: string; category?: string; documentName?: string }
  ) => {
    const formData = new FormData();
    formData.append('file', file);
    if (opts?.documentId) formData.append('documentId', opts.documentId);
    if (opts?.category) formData.append('category', opts.category);
    if (opts?.documentName) formData.append('documentName', opts.documentName);
    return (
      await apiClient.post<ApiResponse<OnboardingDocument>>(
        `/api/v1/company/onboarding/${onboardingId}/documents/upload`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      )
    ).data.data;
  },
  reviewOnboardingDocument: async (documentId: string, status: OnboardingDocumentStatus, remarks?: string) =>
    (await apiClient.post<ApiResponse<OnboardingDocument>>(`/api/v1/company/onboarding/documents/${documentId}/review`, { status, remarks })).data.data,
  requestOnboardingDocument: async (
    onboardingId: string,
    payload: { category: string; documentName: string; stageId?: string; description?: string }
  ) => (await apiClient.post<ApiResponse<OnboardingDocument>>(`/api/v1/company/onboarding/${onboardingId}/documents/request`, payload)).data.data,
  getDocumentHistory: async (documentId: string) =>
    (await apiClient.get<ApiResponse<DocumentVerificationLog[]>>(`/api/v1/company/onboarding/documents/${documentId}/history`)).data.data,
  downloadOnboardingDocument: async (documentId: string) =>
    (await apiClient.get<Blob>(`/api/v1/company/onboarding/documents/${documentId}/download`, { responseType: 'blob' })).data,

  // Agreements & E-Signatures
  listAgreements: async () =>
    (await apiClient.get<ApiResponse<Agreement[]>>('/api/v1/company/onboarding/agreements')).data.data,
  createAgreement: async (payload: {
    title: string;
    agreementType: AgreementType;
    version?: string;
    contentText?: string;
    mandatory?: boolean;
    expiryDays?: number;
  }) => (await apiClient.post<ApiResponse<Agreement>>('/api/v1/company/onboarding/agreements/json', payload)).data.data,
  deleteAgreement: async (agreementId: string) =>
    (await apiClient.delete<ApiResponse<void>>(`/api/v1/company/onboarding/agreements/${agreementId}`)).data,
  listAgreementSignatures: async (onboardingId?: string) =>
    (await apiClient.get<ApiResponse<AgreementSignature[]>>('/api/v1/company/onboarding/agreements/signatures', { params: { onboardingId } })).data.data,
  assignAgreement: async (onboardingId: string, agreementId: string, providerName?: string) =>
    (await apiClient.post<ApiResponse<AgreementSignature>>(`/api/v1/company/onboarding/${onboardingId}/agreements/assign`, { agreementId, providerName })).data.data,
  downloadSignedAgreement: async (signatureId: string) =>
    (await apiClient.get<Blob>(`/api/v1/company/onboarding/agreements/signatures/${signatureId}/download`, { responseType: 'blob' })).data,

  // IT & Asset Allocation
  listITProvisionings: async (onboardingId?: string) =>
    (await apiClient.get<ApiResponse<ITProvisioning[]>>('/api/v1/company/onboarding/it', {
      params: onboardingId ? { onboardingId } : undefined,
    })).data.data,
  updateITProvisioning: async (onboardingId: string, payload: Partial<ITProvisioning>) =>
    (await apiClient.put<ApiResponse<ITProvisioning>>(`/api/v1/company/onboarding/${onboardingId}/it`, payload)).data.data,
  listAssetAllocations: async (onboardingId?: string) =>
    (await apiClient.get<ApiResponse<AssetAllocation[]>>('/api/v1/company/onboarding/assets', { params: { onboardingId } })).data.data,
  createAssetAllocation: async (
    onboardingId: string,
    payload: {
      assetId: string;
      reserve?: boolean;
      allocationDate?: string;
      expectedReturnDate?: string;
      notes?: string;
    }
  ) => (await apiClient.post<ApiResponse<AssetAllocation>>(`/api/v1/company/onboarding/${onboardingId}/assets`, payload)).data.data,
  updateAssetStatus: async (
    assetId: string,
    payload: {
      status: AssetAllocationStatus;
      assetTag?: string;
      serialNumber?: string;
      conditionAtReturn?: 'NEW' | 'GOOD' | 'FAIR' | 'DAMAGED';
      requiresMaintenance?: boolean;
      returnDate?: string;
      notes?: string;
    }
  ) => (await apiClient.put<ApiResponse<AssetAllocation>>(`/api/v1/company/onboarding/assets/${assetId}`, payload)).data.data,

  // Payroll & Bank Setup
  listPayrollDetails: async (onboardingId?: string) =>
    (await apiClient.get<ApiResponse<PayrollOnboarding[]>>('/api/v1/company/onboarding/payroll', {
      params: onboardingId ? { onboardingId } : undefined,
    })).data.data,
  updatePayrollDetails: async (
    onboardingId: string,
    payload: {
      bankName?: string;
      accountHolderName?: string;
      accountNumber?: string;
      ifscOrRoutingCode?: string;
      panNumber?: string;
      pfUanNumber?: string;
      taxRegime?: string;
      taxDeclarations?: string;
      salaryStructureConfirmed?: boolean;
    }
  ) => (await apiClient.put<ApiResponse<PayrollOnboarding>>(`/api/v1/company/onboarding/${onboardingId}/payroll`, payload)).data.data,
  reviewPayrollDetails: async (onboardingId: string, status: PayrollSetupStatus, rejectionReason?: string) =>
    (await apiClient.post<ApiResponse<PayrollOnboarding>>(`/api/v1/company/onboarding/${onboardingId}/payroll/review`, { status, rejectionReason })).data.data,
  getBankHistory: async (onboardingId: string) =>
    (await apiClient.get<ApiResponse<{ changeRequests: BankChangeRequest[]; verificationHistory: BankVerificationHistoryItem[] }>>(`/api/v1/company/onboarding/${onboardingId}/bank-history`)).data.data,
  reviewBankChangeRequest: async (onboardingId: string, requestId: string, status: 'APPROVED' | 'REJECTED', remarks?: string) =>
    (await apiClient.post<ApiResponse<BankChangeRequest>>(`/api/v1/company/onboarding/${onboardingId}/bank-change-request/${requestId}/review`, { status, remarks })).data.data,

  // Orientation & Training
  listOrientationTemplates: async () =>
    (await apiClient.get<ApiResponse<OrientationTemplate[]>>('/api/v1/company/onboarding/orientation/templates')).data.data,
  createOrientationTemplate: async (payload: {
    name: string;
    description?: string;
    defaultDurationMinutes?: number;
    agenda?: string;
    materialsInfo?: string;
  }) => (await apiClient.post<ApiResponse<OrientationTemplate>>('/api/v1/company/onboarding/orientation/templates', payload)).data.data,
  deleteOrientationTemplate: async (id: string) =>
    (await apiClient.delete<ApiResponse<void>>(`/api/v1/company/onboarding/orientation/templates/${id}`)).data,
  listOrientationSessions: async (onboardingId?: string) =>
    (await apiClient.get<ApiResponse<OrientationSession[]>>('/api/v1/company/onboarding/orientation/sessions', { params: { onboardingId } })).data.data,
  createOrientationSession: async (payload: {
    onboardingId: string;
    templateId?: string;
    sessionType: OrientationSessionType;
    title: string;
    description?: string;
    coordinatorUserId?: string;
    scheduledAt?: string;
    durationMinutes?: number;
    meetingLink?: string;
    location?: string;
    materialsUrl?: string;
  }) => (await apiClient.post<ApiResponse<OrientationSession>>('/api/v1/company/onboarding/orientation/sessions', payload)).data.data,
  updateOrientationSession: async (
    sessionId: string,
    payload: {
      status?: OrientationSessionStatus;
      attendanceStatus?: AttendanceStatus;
      scheduledAt?: string;
      meetingLink?: string;
      location?: string;
    }
  ) => (await apiClient.put<ApiResponse<OrientationSession>>(`/api/v1/company/onboarding/orientation/sessions/${sessionId}`, payload)).data.data,
  listTrainings: async (onboardingId?: string) =>
    (await apiClient.get<ApiResponse<TrainingAssignment[]>>('/api/v1/company/onboarding/training', { params: { onboardingId } })).data.data,
  createTraining: async (payload: {
    onboardingId: string;
    title: string;
    description?: string;
    materialUrl?: string;
    dueDate?: string;
  }) => (await apiClient.post<ApiResponse<TrainingAssignment>>('/api/v1/company/onboarding/training', payload)).data.data,
  completeTraining: async (trainingId: string) =>
    (await apiClient.put<ApiResponse<TrainingAssignment>>(`/api/v1/company/onboarding/training/${trainingId}/complete`)).data.data,

  // Templates & Settings
  listOnboardingTemplates: async () =>
    (await apiClient.get<ApiResponse<OnboardingTemplate[]>>('/api/v1/company/onboarding/templates')).data.data,
  createOnboardingTemplate: async (payload: {
    name: string;
    description?: string;
    departmentId?: string;
    designation?: string;
    employmentType?: EmploymentType;
    defaultTemplate?: boolean;
    tasks?: Array<{
      title: string;
      description?: string;
      assignedDepartment: OnboardingDepartment;
      priority: TaskPriority;
      dueDaysOffset: number;
      approvalRequired: boolean;
      stage: OnboardingLifecycleStage;
      sortOrder: number;
    }>;
  }) => (await apiClient.post<ApiResponse<OnboardingTemplate>>('/api/v1/company/onboarding/templates', payload)).data.data,
  duplicateOnboardingTemplate: async (templateId: string) =>
    (await apiClient.post<ApiResponse<OnboardingTemplate>>(`/api/v1/company/onboarding/templates/${templateId}/duplicate`)).data.data,
  deleteOnboardingTemplate: async (templateId: string) =>
    (await apiClient.delete<ApiResponse<void>>(`/api/v1/company/onboarding/templates/${templateId}`)).data,
  getOnboardingSettings: async () =>
    (await apiClient.get<ApiResponse<OnboardingSettings>>('/api/v1/company/onboarding/settings')).data.data,
  updateOnboardingSettings: async (payload: Partial<OnboardingSettings>) =>
    (await apiClient.put<ApiResponse<OnboardingSettings>>('/api/v1/company/onboarding/settings', payload)).data.data,

  // Self-Service Onboarding (Candidate / New Hire)
  getMyOnboardings: async () =>
    (await apiClient.get<ApiResponse<SelfServiceOnboarding[]>>('/api/v1/candidate/onboarding')).data.data,
  updateMyOnboardingProfile: async (onboardingId: string, payload: Partial<EmployeeOnboardingProfile>) =>
    (await apiClient.put<ApiResponse<EmployeeOnboardingProfile>>(`/api/v1/candidate/onboarding/${onboardingId}/profile`, payload)).data.data,
  uploadMyOnboardingDocument: async (
    onboardingId: string,
    file: File,
    opts?: { documentId?: string; category?: string; documentName?: string }
  ) => {
    const formData = new FormData();
    formData.append('file', file);
    if (opts?.documentId) formData.append('documentId', opts.documentId);
    if (opts?.category) formData.append('category', opts.category);
    if (opts?.documentName) formData.append('documentName', opts.documentName);
    return (
      await apiClient.post<ApiResponse<OnboardingDocument>>(
        `/api/v1/candidate/onboarding/${onboardingId}/documents/upload`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      )
    ).data.data;
  },
  downloadMyOnboardingDocument: async (documentId: string) =>
    (await apiClient.get<Blob>(`/api/v1/candidate/onboarding/documents/${documentId}/download`, { responseType: 'blob' })).data,
  signMyAgreement: async (signatureId: string, signatureMetadata?: string) =>
    (await apiClient.post<ApiResponse<AgreementSignature>>(`/api/v1/candidate/onboarding/agreements/${signatureId}/sign`, { signatureMetadata })).data.data,
  downloadMyAgreement: async (signatureId: string) =>
    (await apiClient.get<Blob>(`/api/v1/candidate/onboarding/agreements/${signatureId}/download`, { responseType: 'blob' })).data,
  updateMyPayroll: async (
    onboardingId: string,
    payload: {
      bankName?: string;
      accountHolderName?: string;
      accountNumber?: string;
      confirmAccountNumber?: string;
      ifscOrRoutingCode?: string;
      branchName?: string;
      panNumber?: string;
      pfUanNumber?: string;
      taxRegime?: string;
      taxDeclarations?: string;
    }
  ) => (await apiClient.put<ApiResponse<PayrollOnboarding>>(`/api/v1/candidate/onboarding/${onboardingId}/payroll`, payload)).data.data,
  requestBankChange: async (onboardingId: string, reason: string) =>
    (await apiClient.post<ApiResponse<BankChangeRequest>>(`/api/v1/candidate/onboarding/${onboardingId}/bank-change-request`, { reason })).data.data,
  getMyBankHistory: async (onboardingId: string) =>
    (await apiClient.get<ApiResponse<{ changeRequests: BankChangeRequest[]; verificationHistory: BankVerificationHistoryItem[] }>>(`/api/v1/candidate/onboarding/${onboardingId}/bank-history`)).data.data,
  acknowledgeMyAsset: async (assetId: string) =>
    (await apiClient.post<ApiResponse<AssetAllocation>>(`/api/v1/candidate/onboarding/assets/${assetId}/acknowledge`)).data.data,
  updateMyOnboardingTaskStatus: async (taskId: string, status: OnboardingTaskStatus) =>
    (await apiClient.put<ApiResponse<OnboardingTask>>(`/api/v1/candidate/onboarding/tasks/${taskId}/status`, { status })).data.data,
  submitMyOrientationFeedback: async (sessionId: string, feedback: string, rating: number) =>
    (await apiClient.post<ApiResponse<OrientationSession>>(`/api/v1/candidate/onboarding/orientation/${sessionId}/feedback`, { feedback, rating })).data.data,
  completeMyTraining: async (trainingId: string) =>
    (await apiClient.post<ApiResponse<TrainingAssignment>>(`/api/v1/candidate/onboarding/training/${trainingId}/complete`)).data.data,
  markOnboardingNotificationRead: async (notificationId: string) =>
    (await apiClient.post<ApiResponse<void>>(`/api/v1/candidate/onboarding/notifications/${notificationId}/read`)).data,

  // AI Candidate Matching
  listJobsForMatching: async () =>
    (await apiClient.get<ApiResponse<JobMatchingOverview[]>>('/api/v1/hiring/matching/jobs')).data.data,
  analyzeJobCandidates: async (
    jobId: string,
    payload?: { weights?: MatchingWeights; forceReanalyze?: boolean; customCriteria?: string[] }
  ) => (await apiClient.post<ApiResponse<MatchingRunResults>>(`/api/v1/hiring/matching/jobs/${jobId}/analyze`, payload || {})).data.data,
  getLatestMatchingResults: async (jobId: string) =>
    (await apiClient.get<ApiResponse<MatchingRunResults>>(`/api/v1/hiring/matching/jobs/${jobId}/results`)).data.data,
  listMatchingHistory: async (jobId: string) =>
    (await apiClient.get<ApiResponse<MatchingRun[]>>(`/api/v1/hiring/matching/jobs/${jobId}/history`)).data.data,
  getMatchingRunResults: async (runId: string) =>
    (await apiClient.get<ApiResponse<MatchingRunResults>>(`/api/v1/hiring/matching/runs/${runId}/results`)).data.data,
  getMatchDetail: async (matchId: string) =>
    (await apiClient.get<ApiResponse<CandidateMatch>>(`/api/v1/hiring/matching/matches/${matchId}`)).data.data,
  compareMatchedCandidates: async (matchIds: string[]) =>
    (await apiClient.post<ApiResponse<CandidateMatch[]>>('/api/v1/hiring/matching/compare', { matchIds })).data.data,
  performMatchingHrAction: async (
    matchId: string,
    payload: { targetStage?: ApplicationStage; assignedRecruiterId?: string; internalNotes?: string }
  ) => (await apiClient.put<ApiResponse<CandidateMatch>>(`/api/v1/hiring/matching/matches/${matchId}/actions`, payload)).data.data,
  overrideMatchingRecommendation: async (
    matchId: string,
    payload: { overrideDecision: string; overrideReason: string }
  ) => (await apiClient.post<ApiResponse<CandidateMatch>>(`/api/v1/hiring/matching/matches/${matchId}/override`, payload)).data.data,

  // Centralized Candidates & Talent Pools
  searchCandidates: async (params: Record<string, string | number | undefined>) =>
    (await apiClient.get<ApiResponse<PageResponse<CandidateRecord>>>('/api/v1/hiring/candidates', { params })).data.data,
  exportCandidatesCsv: async (params?: Record<string, string | number | undefined>) =>
    (await apiClient.get<Blob>('/api/v1/hiring/candidates/export', { params, responseType: 'blob' })).data,
  createCandidateRecord: async (payload: Partial<CandidateRecord> & { stagedResumeToken?: string; tags?: string[]; projects?: import('../types/platform').CandidateProjectItem[] }) =>
    (await apiClient.post<ApiResponse<CandidateRecord>>('/api/v1/hiring/candidates', payload)).data.data,
  getCandidateDetail: async (candidateId: string) =>
    (await apiClient.get<ApiResponse<CandidateDetail>>(`/api/v1/hiring/candidates/${candidateId}`)).data.data,
  updateCandidateRecord: async (candidateId: string, payload: Partial<CandidateRecord> & { projects?: import('../types/platform').CandidateProjectItem[] }) =>
    (await apiClient.put<ApiResponse<CandidateRecord>>(`/api/v1/hiring/candidates/${candidateId}`, payload)).data.data,
  archiveCandidateRecord: async (candidateId: string) =>
    (await apiClient.post<ApiResponse<CandidateRecord>>(`/api/v1/hiring/candidates/${candidateId}/archive`)).data.data,
  deleteCandidateRecord: async (candidateId: string) =>
    (await apiClient.delete<ApiResponse<CandidateRecord>>(`/api/v1/hiring/candidates/${candidateId}`)).data.data,
  updateCandidateStatus: async (candidateId: string, recruitmentStatus: string) =>
    (await apiClient.patch<ApiResponse<CandidateRecord>>(`/api/v1/hiring/candidates/${candidateId}/status`, { recruitmentStatus })).data.data,
  listCandidateFieldDefinitions: async () =>
    (await apiClient.get<ApiResponse<import('../types/platform').CandidateFieldDefinition[]>>('/api/v1/hiring/candidates/field-definitions')).data.data,
  createCandidateFieldDefinition: async (payload: {
    fieldName?: string;
    displayLabel: string;
    fieldType: string;
    required?: boolean;
    defaultValue?: string;
    options?: string[];
    visible?: boolean;
    displayOrder?: number;
  }) =>
    (await apiClient.post<ApiResponse<import('../types/platform').CandidateFieldDefinition>>('/api/v1/hiring/candidates/field-definitions', payload)).data.data,
  updateCandidateFieldDefinition: async (fieldId: string, payload: {
    displayLabel: string;
    fieldType?: string;
    required?: boolean;
    defaultValue?: string;
    options?: string[];
    visible?: boolean;
    displayOrder?: number;
  }) =>
    (await apiClient.put<ApiResponse<import('../types/platform').CandidateFieldDefinition>>(`/api/v1/hiring/candidates/field-definitions/${fieldId}`, payload)).data.data,
  deleteCandidateFieldDefinition: async (fieldId: string) =>
    (await apiClient.delete<ApiResponse<void>>(`/api/v1/hiring/candidates/field-definitions/${fieldId}`)).data,
  getCandidateTableConfig: async () =>
    (await apiClient.get<ApiResponse<import('../types/platform').CandidateTableColumnConfig[]>>('/api/v1/hiring/candidates/table-config')).data.data,
  saveCandidateTableConfig: async (columns: import('../types/platform').CandidateTableColumnConfig[]) =>
    (await apiClient.put<ApiResponse<import('../types/platform').CandidateTableColumnConfig[]>>('/api/v1/hiring/candidates/table-config', { columns })).data.data,
  bulkAssignRecruiter: async (candidateIds: string[], recruiterId: string) =>
    (await apiClient.post<ApiResponse<void>>('/api/v1/hiring/candidates/bulk-assign', { candidateIds, recruiterId })).data,
  uploadCandidateRecordResume: async (candidateId: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return (await apiClient.post<ApiResponse<{ id: string; fileName: string }>>(`/api/v1/hiring/candidates/${candidateId}/resumes`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })).data.data;
  },
  downloadCandidateRecordResume: async (resumeId: string) =>
    (await apiClient.get<Blob>(`/api/v1/hiring/candidates/resumes/${resumeId}/download`, { responseType: 'blob' })).data,
  viewCandidateRecordResume: async (resumeId: string) =>
    (await apiClient.get<Blob>(`/api/v1/hiring/candidates/resumes/${resumeId}/view`, { responseType: 'blob' })).data,
  addCandidateNote: async (candidateId: string, noteText: string) =>
    (await apiClient.post<ApiResponse<{ id: string }>>(`/api/v1/hiring/candidates/${candidateId}/notes`, { noteText })).data.data,
  addCandidateTag: async (candidateId: string, tagName: string) =>
    (await apiClient.post<ApiResponse<string[]>>(`/api/v1/hiring/candidates/${candidateId}/tags`, { tagName })).data.data,
  associateCandidateWithJob: async (candidateId: string, jobId: string, coverLetter?: string) =>
    (await apiClient.post<ApiResponse<{ applicationId: string }>>(`/api/v1/hiring/candidates/${candidateId}/associate-job`, { jobId, coverLetter })).data.data,

  // Talent Pools
  listTalentPools: async () =>
    (await apiClient.get<ApiResponse<TalentPool[]>>('/api/v1/hiring/candidates/talent-pools')).data.data,
  createTalentPool: async (payload: { name: string; description?: string; specialization?: string }) =>
    (await apiClient.post<ApiResponse<TalentPool>>('/api/v1/hiring/candidates/talent-pools', payload)).data.data,
  addCandidateToPool: async (poolId: string, candidateId: string) =>
    (await apiClient.post<ApiResponse<void>>(`/api/v1/hiring/candidates/talent-pools/${poolId}/candidates/${candidateId}`)).data,
  removeCandidateFromPool: async (poolId: string, candidateId: string) =>
    (await apiClient.delete<ApiResponse<void>>(`/api/v1/hiring/candidates/talent-pools/${poolId}/candidates/${candidateId}`)).data,
  analyzeTalentPoolForJob: async (jobId: string, talentPoolId?: string) =>
    (await apiClient.post<ApiResponse<TalentPoolMatchResult[]>>('/api/v1/hiring/candidates/talent-pool-match', null, {
      params: { jobId, talentPoolId },
    })).data.data,

  // Bulk Import
  downloadImportTemplate: async (format: 'csv' | 'xlsx') =>
    (await apiClient.get<Blob>('/api/v1/hiring/candidates/import/template', { params: { format }, responseType: 'blob' })).data,
  uploadImportFile: async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return (await apiClient.post<ApiResponse<ImportUploadResponse>>('/api/v1/hiring/candidates/import/upload', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })).data.data;
  },
  validateImportMapping: async (importJobId: string, columnMapping: Record<string, string>) =>
    (await apiClient.post<ApiResponse<ImportPreviewResponse>>(`/api/v1/hiring/candidates/import/${importJobId}/validate`, { columnMapping })).data.data,
  updateImportRow: async (importJobId: string, rowId: string, mappedData: Record<string, string>) =>
    (await apiClient.put<ApiResponse<ImportPreviewResponse>>(`/api/v1/hiring/candidates/import/${importJobId}/rows/${rowId}`, { mappedData })).data.data,
  executeImport: async (importJobId: string) =>
    (await apiClient.post<ApiResponse<ImportSummaryResponse>>(`/api/v1/hiring/candidates/import/${importJobId}/execute`)).data.data,
  downloadImportErrors: async (importJobId: string) =>
    (await apiClient.get<Blob>(`/api/v1/hiring/candidates/import/${importJobId}/errors`, { responseType: 'blob' })).data,
  listImportHistory: async () =>
    (await apiClient.get<ApiResponse<ImportJob[]>>('/api/v1/hiring/candidates/import/history')).data.data,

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
  downloadOwnResume: async (inline = false) =>
    (await apiClient.get<Blob>(`/api/v1/candidate/profile/resume${inline ? '?inline=true' : ''}`, { responseType: 'blob' })).data,
  deleteCandidateResume: async () =>
    (await apiClient.delete<ApiResponse<CandidateProfile>>('/api/v1/candidate/profile/resume')).data.data,
  browsePublishedJobs: async () =>
    (await apiClient.get<ApiResponse<JobOpening[]>>('/api/v1/candidate/jobs')).data.data,
  listCandidateNotifications: async () =>
    (await apiClient.get<ApiResponse<CandidateNotification[]>>('/api/v1/candidate/notifications')).data.data,
  getCandidateUnreadNotificationCount: async () =>
    (await apiClient.get<ApiResponse<number>>('/api/v1/candidate/notifications/unread-count')).data.data,
  markCandidateNotificationRead: async (id: string) =>
    (await apiClient.put<ApiResponse<CandidateNotification>>(`/api/v1/candidate/notifications/${id}/read`)).data.data,
  markAllCandidateNotificationsRead: async () => {
    await apiClient.put('/api/v1/candidate/notifications/read-all');
  },
  applyForJob: async (
    jobId: string,
    coverLetter?: string,
    formResponses?: Record<string, string>,
    resumeFile?: File | null
  ) => {
    if (resumeFile) {
      const formData = new FormData();
      formData.append('data', JSON.stringify({ coverLetter, formResponses }));
      formData.append('resume', resumeFile);
      return (
        await apiClient.post<ApiResponse<JobApplication>>(`/api/v1/candidate/jobs/${jobId}/apply`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      ).data.data;
    }
    return (
      await apiClient.post<ApiResponse<JobApplication>>(`/api/v1/candidate/jobs/${jobId}/apply`, {
        coverLetter,
        formResponses,
      })
    ).data.data;
  },
  listCandidateApplications: async () =>
    (await apiClient.get<ApiResponse<JobApplication[]>>('/api/v1/candidate/applications')).data.data,
  downloadCandidateApplicationResume: async (applicationId: string, inline = false) =>
    (await apiClient.get<Blob>(`/api/v1/candidate/applications/${applicationId}/resume`, {
      params: inline ? { inline: true } : undefined,
      responseType: 'blob',
    })).data,
  listCandidateInterviews: async () =>
    (await apiClient.get<ApiResponse<Interview[]>>('/api/v1/candidate/interviews')).data.data,
  listCandidateOffers: async () =>
    (await apiClient.get<ApiResponse<OfferLetter[]>>('/api/v1/candidate/offers')).data.data,
  downloadOfferLetter: async (offerId: string, inline = false) =>
    (
      await apiClient.get<Blob>(`/api/v1/candidate/offers/${offerId}/download`, {
        params: inline ? { inline: true } : undefined,
        responseType: 'blob',
      })
    ).data,
  acceptOffer: async (offerId: string) =>
    (await apiClient.post<ApiResponse<OfferLetter>>(`/api/v1/candidate/offers/${offerId}/accept`)).data.data,
  rejectOffer: async (offerId: string, rejectionReason: string) =>
    (await apiClient.post<ApiResponse<OfferLetter>>(`/api/v1/candidate/offers/${offerId}/reject`, { rejectionReason }))
      .data.data,
  declineOffer: async (offerId: string, rejectionReason: string) =>
    (await apiClient.post<ApiResponse<OfferLetter>>(`/api/v1/candidate/offers/${offerId}/decline`, { rejectionReason }))
      .data.data,

  // Employee Conversion (HR)
  getConversionOptions: async () =>
    (
      await apiClient.get<
        ApiResponse<{
          departments: import('../types/platform').Department[];
          roles: import('../types/platform').Role[];
          permissions: import('../types/platform').Permission[];
          managers: import('../types/platform').CompanyUser[];
        }>
      >('/api/v1/hiring/conversions/options')
    ).data.data,
  listConversionCandidates: async () =>
    (await apiClient.get<ApiResponse<import('../types/platform').ConversionCandidateSummary[]>>('/api/v1/hiring/conversions')).data.data,
  listEligibleCandidatesForConversion: async () =>
    (await apiClient.get<ApiResponse<import('../types/platform').EligibleCandidateForConversion[]>>('/api/v1/hiring/conversions/eligible-candidates')).data.data,
  getConversionCandidate: async (offerId: string) =>
    (await apiClient.get<ApiResponse<import('../types/platform').ConversionCandidateSummary>>(`/api/v1/hiring/conversions/${offerId}`)).data.data,
  convertCandidateToEmployee: async (offerId: string, payload: import('../types/platform').ConvertCandidatePayload) =>
    (await apiClient.post<ApiResponse<import('../types/platform').ConvertCandidateResult>>(`/api/v1/hiring/conversions/${offerId}/convert`, payload)).data.data,
  convertDirectCandidate: async (candidateId: string, payload: import('../types/platform').ConvertCandidatePayload) =>
    (await apiClient.post<ApiResponse<import('../types/platform').ConvertCandidateResult>>(`/api/v1/hiring/conversions/from-candidate/${candidateId}/convert`, payload)).data.data,
  resendEmployeeActivation: async (offerId: string) =>
    (await apiClient.post<ApiResponse<import('../types/platform').ConvertCandidateResult>>(`/api/v1/hiring/conversions/${offerId}/resend-activation`)).data.data,

  // Reporting Manager Team & Approvals
  getManagerTeam: async () =>
    (await apiClient.get<ApiResponse<import('../types/platform').ManagerTeamMember[]>>('/api/v1/company/onboarding/manager/team')).data.data,
  getManagerApprovals: async () =>
    (await apiClient.get<ApiResponse<import('../types/platform').OnboardingTask[]>>('/api/v1/company/onboarding/manager/approvals')).data.data,
  decideManagerApproval: async (taskId: string, approved: boolean, notes?: string) =>
    (await apiClient.post<ApiResponse<import('../types/platform').OnboardingTask>>(`/api/v1/company/onboarding/manager/approvals/${taskId}`, { approved, notes })).data.data,

  // Configurable Onboarding Dashboard, Stages, Stage Tasks, Document Rules & Form Fields
  getCentralizedOnboardingDashboard: async (params?: Record<string, string | undefined>) =>
    (await apiClient.get<ApiResponse<import('../types/platform').CentralizedOnboardingSummary>>('/api/v1/company/onboarding/config/centralized-dashboard', { params })).data.data,
  listOnboardingStages: async (activeOnly = false, templateId?: string) =>
    (await apiClient.get<ApiResponse<import('../types/platform').OnboardingStageConfig[]>>('/api/v1/company/onboarding/config/stages', { params: { activeOnly, templateId } })).data.data,
  createOnboardingStage: async (payload: { name: string; code?: string; description?: string; sortOrder?: number; active?: boolean; templateId?: string }) =>
    (await apiClient.post<ApiResponse<import('../types/platform').OnboardingStageConfig>>('/api/v1/company/onboarding/config/stages', payload)).data.data,
  updateOnboardingStage: async (stageId: string, payload: { name: string; description?: string; sortOrder?: number; active?: boolean }) =>
    (await apiClient.put<ApiResponse<import('../types/platform').OnboardingStageConfig>>(`/api/v1/company/onboarding/config/stages/${stageId}`, payload)).data.data,
  reorderOnboardingStages: async (orderedIds: string[]) =>
    (await apiClient.put<ApiResponse<import('../types/platform').OnboardingStageConfig[]>>('/api/v1/company/onboarding/config/stages/reorder', { orderedIds })).data.data,
  deleteOnboardingStage: async (stageId: string) => {
    await apiClient.delete(`/api/v1/company/onboarding/config/stages/${stageId}`);
  },
  listStageTaskConfigs: async (stageId?: string, templateId?: string) =>
    (await apiClient.get<ApiResponse<import('../types/platform').StageTaskConfig[]>>('/api/v1/company/onboarding/config/stage-tasks', { params: { stageId, templateId } })).data.data,
  createStageTaskConfig: async (payload: {
    stageId: string;
    title: string;
    description?: string;
    assignedToType?: string;
    assignedUserId?: string;
    dueDaysOffset?: number;
    mandatory?: boolean;
    requiresApproval?: boolean;
    active?: boolean;
    templateId?: string;
    executionMode?: string;
    prerequisiteTaskId?: string;
    dueDateRule?: string;
    customDueDate?: string;
  }) => (await apiClient.post<ApiResponse<import('../types/platform').StageTaskConfig>>('/api/v1/company/onboarding/config/stage-tasks', payload)).data.data,
  updateStageTaskConfig: async (taskId: string, payload: Partial<import('../types/platform').StageTaskConfig>) =>
    (await apiClient.put<ApiResponse<import('../types/platform').StageTaskConfig>>(`/api/v1/company/onboarding/config/stage-tasks/${taskId}`, payload)).data.data,
  reorderStageTaskConfigs: async (orderedIds: string[], stageId?: string) =>
    (await apiClient.put<ApiResponse<import('../types/platform').StageTaskConfig[]>>('/api/v1/company/onboarding/config/stage-tasks/reorder', { orderedIds }, { params: { stageId } })).data.data,
  deleteStageTaskConfig: async (taskId: string) => {
    await apiClient.delete(`/api/v1/company/onboarding/config/stage-tasks/${taskId}`);
  },
  updateDocumentConfig: async (configId: string, payload: {
    category: string;
    documentName: string;
    description?: string;
    mandatory: boolean;
    verificationRequired: boolean;
    active?: boolean;
    stageId?: string;
    uploadedByRole?: string;
  }) => (await apiClient.put<ApiResponse<import('../types/platform').OnboardingDocumentConfig>>(`/api/v1/company/onboarding/documents/configs/${configId}`, payload)).data.data,
  listOnboardingFormFields: async (activeOnly = false, templateId?: string) =>
    (await apiClient.get<ApiResponse<import('../types/platform').OnboardingFormFieldConfig[]>>('/api/v1/company/onboarding/config/form-fields', { params: { activeOnly, templateId } })).data.data,
  createOnboardingFormField: async (payload: {
    sectionName: string;
    fieldLabel: string;
    fieldType: string;
    options?: string[];
    placeholder?: string;
    mandatory: boolean;
    active?: boolean;
    stageId?: string;
    templateId?: string;
  }) => (await apiClient.post<ApiResponse<import('../types/platform').OnboardingFormFieldConfig>>('/api/v1/company/onboarding/config/form-fields', payload)).data.data,
  updateOnboardingFormField: async (fieldId: string, payload: Partial<import('../types/platform').OnboardingFormFieldConfig>) =>
    (await apiClient.put<ApiResponse<import('../types/platform').OnboardingFormFieldConfig>>(`/api/v1/company/onboarding/config/form-fields/${fieldId}`, payload)).data.data,
  deleteOnboardingFormField: async (fieldId: string) => {
    await apiClient.delete(`/api/v1/company/onboarding/config/form-fields/${fieldId}`);
  },
  getOnboardingFormResponses: async (onboardingId: string) =>
    (await apiClient.get<ApiResponse<import('../types/platform').OnboardingFormFieldResponse[]>>(`/api/v1/company/onboarding/config/form-responses/${onboardingId}`)).data.data,
  saveOnboardingFormResponses: async (onboardingId: string, responses: Array<{ fieldKey: string; value: string }>) =>
    (await apiClient.put<ApiResponse<import('../types/platform').OnboardingFormFieldResponse[]>>(`/api/v1/company/onboarding/config/form-responses/${onboardingId}`, { responses })).data.data,
  listOnboardingTemplateConfigs: async () =>
    (await apiClient.get<ApiResponse<import('../types/platform').OnboardingTemplateConfig[]>>('/api/v1/company/onboarding/config/templates')).data.data,
  createOnboardingTemplateConfig: async (payload: {
    name: string;
    description?: string;
    employmentType?: string;
    departmentId?: string;
    designation?: string;
    defaultTemplate?: boolean;
    active?: boolean;
  }) => (await apiClient.post<ApiResponse<import('../types/platform').OnboardingTemplateConfig>>('/api/v1/company/onboarding/config/templates', payload)).data.data,
  updateOnboardingTemplateConfig: async (templateId: string, payload: Partial<import('../types/platform').OnboardingTemplateConfig>) =>
    (await apiClient.put<ApiResponse<import('../types/platform').OnboardingTemplateConfig>>(`/api/v1/company/onboarding/config/templates/${templateId}`, payload)).data.data,
  deleteOnboardingTemplateConfig: async (templateId: string) => {
    await apiClient.delete(`/api/v1/company/onboarding/config/templates/${templateId}`);
  },
  getOnboardingStageProgress: async (onboardingId: string) =>
    (await apiClient.get<ApiResponse<import('../types/platform').StageProgressItem[]>>(`/api/v1/company/onboarding/config/records/${onboardingId}/stage-progress`)).data.data,
  reopenOnboardingStage: async (onboardingId: string, stageId: string, reason: string) =>
    (await apiClient.post<ApiResponse<import('../types/platform').StageProgressItem[]>>(`/api/v1/company/onboarding/config/records/${onboardingId}/stages/${stageId}/reopen`, { reason })).data.data,
  updateOnboardingBusinessStatuses: async (onboardingId: string, payload: {
    recruitmentStatus?: string;
    accountStatus?: string;
    onboardingStatus?: string;
    employmentStatus?: string;
    probationStatus?: string;
    readyToStart?: boolean;
    readinessNotes?: string;
  }) => {
    await apiClient.put(`/api/v1/company/onboarding/config/records/${onboardingId}/statuses`, payload);
  },
  runOnboardingReminders: async () =>
    (await apiClient.post<ApiResponse<{ approachingSent: number; overdueSent: number }>>('/api/v1/company/onboarding/config/reminders/run')).data.data,
};
