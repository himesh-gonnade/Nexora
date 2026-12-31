export type CompanyStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
export type MembershipStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'INVITED';
export type JobStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP';
export type ApplicationStage = 'APPLIED' | 'SCREENING' | 'INTERVIEW' | 'SELECTED' | 'OFFERED' | 'HIRED' | 'REJECTED';
export type InterviewType = 'SCREENING' | 'TECHNICAL' | 'HR' | 'FINAL';
export type InterviewMode = 'ONLINE' | 'OFFLINE';
export type InterviewStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'RESCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type InterviewOutcome = 'PASSED' | 'FAILED';
export type OfferStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'REJECTED';
export type OnboardingTaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'BLOCKED';
export type OnboardingStatus = 'PENDING' | 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'ON_HOLD' | 'CANCELLED';
export type OnboardingLifecycleStage =
  | 'OFFER_ACCEPTED'
  | 'PRE_JOINING'
  | 'DOCUMENT_VERIFICATION'
  | 'AGREEMENTS'
  | 'DEPARTMENTAL_TASKS'
  | 'JOINING_CONFIRMED'
  | 'ORIENTATION'
  | 'ACTIVATED';
export type EmployeeActivationStatus = 'NOT_ACTIVATED' | 'READY_FOR_ACTIVATION' | 'ACTIVATED';
export type OnboardingDepartment = 'HR' | 'IT' | 'FINANCE' | 'REPORTING_MANAGER' | 'EMPLOYEE' | 'OTHER';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type OnboardingDocumentStatus =
  | 'PENDING_UPLOAD'
  | 'UPLOADED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'REUPLOAD_REQUESTED';
export type AgreementType =
  | 'EMPLOYMENT_AGREEMENT'
  | 'NDA'
  | 'EMPLOYEE_HANDBOOK'
  | 'CODE_OF_CONDUCT'
  | 'COMPANY_POLICY'
  | 'CUSTOM';
export type AgreementSignatureStatus = 'PENDING' | 'SENT_FOR_SIGNATURE' | 'VIEWED' | 'SIGNED' | 'DECLINED' | 'EXPIRED';
export type AssetAllocationStatus = 'REQUESTED' | 'RESERVED' | 'ALLOCATED' | 'ACKNOWLEDGED' | 'RETURNED';
export type PayrollSetupStatus =
  | 'PENDING'
  | 'SUBMITTED'
  | 'VERIFIED'
  | 'APPROVED'
  | 'REJECTED'
  | 'CORRECTION_REQUIRED'
  | 'AWAITING_REVERIFICATION';
export type OrientationSessionType =
  | 'DAY_1_ORIENTATION'
  | 'COMPANY_INTRO'
  | 'POLICY_INTRO'
  | 'DEPARTMENT_INTRO'
  | 'MANAGER_INTRO'
  | 'TRAINING'
  | 'FOLLOWUP_DAY_7'
  | 'FOLLOWUP_DAY_30'
  | 'FOLLOWUP_DAY_90';
export type OrientationSessionStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type AttendanceStatus = 'PENDING' | 'ATTENDED' | 'ABSENT';

export interface Company {
  id: string;
  name: string;
  slug: string;
  domain?: string;
  status: CompanyStatus;
  industry?: string;
  size?: string;
  createdAt: string;
  updatedAt?: string;
  memberCount?: number;
  adminCount?: number;
  enabledModuleCount?: number;
}

export interface PlatformStats {
  totalCompanies: number;
  activeCompanies: number;
  suspendedCompanies: number;
  totalUsers: number;
}

export interface CompanyAdminInfo {
  membershipId: string;
  userId: string;
  companyId: string;
  companyName: string;
  fullName: string;
  email: string;
  phone?: string;
  status: MembershipStatus;
  joinedAt?: string;
}

export interface PlatformModule {
  id: string;
  code: string;
  name: string;
  description?: string;
  activeByDefault: boolean;
}

export interface CompanyModule {
  id: string;
  moduleId: string;
  moduleCode: string;
  moduleName: string;
  description?: string;
  enabled: boolean;
  assignedAt: string;
}

export interface Permission {
  id: string;
  code: string;
  name: string;
  category: string;
  description?: string;
}

export interface Role {
  id: string;
  name: string;
  code: string;
  system: boolean;
  description?: string;
  permissions: Permission[];
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description?: string;
  active: boolean;
}

export interface CompanyUser {
  membershipId: string;
  userId: string;
  email: string;
  fullName: string;
  phone?: string;
  status: MembershipStatus;
  departmentId?: string;
  departmentName?: string;
  roles: string[];
  roleIds: string[];
  joinedAt?: string;
  employeeId?: string;
  designation?: string;
  employmentType?: string;
  workLocation?: string;
  joiningDate?: string;
  personalEmail?: string;
  address?: string;
  reportingManagerId?: string;
  reportingManagerName?: string;
  accountActivationStatus?: string;
  employmentStatus?: string;
  sourceOfferId?: string;
}

export interface ConversionCandidateSummary {
  offerId: string;
  applicationId: string;
  jobId: string;
  jobTitle: string;
  candidateUserId: string;
  candidateRecordId?: string;
  fullName: string;
  personalEmail: string;
  phone?: string;
  address?: string;
  skills?: string;
  experienceYears?: number;
  highestEducation?: string;
  linkedinUrl?: string;
  resumeFilename?: string;
  hasResume: boolean;
  offeredDesignation: string;
  offeredCtc: string;
  joiningDate: string;
  offerTerms?: string;
  offerSentAt: string;
  offerAcceptedAt?: string;
  conversionStatus: 'PENDING_ACCOUNT_CREATION' | 'EMPLOYEE_ACCOUNT_CREATED' | 'ACCOUNT_ACTIVATED';
  recruitmentStatus: string;
  accountActivationStatus: string;
  onboardingStatus: string;
  employmentStatus: string;
  membershipId?: string;
  employeeUserId?: string;
  employeeId?: string;
  officialEmail?: string;
  departmentId?: string;
  departmentName?: string;
  reportingManagerId?: string;
  reportingManagerName?: string;
  onboardingId?: string;
  suggestedEmployeeId: string;
}

export interface ConvertCandidatePayload {
  fullName?: string;
  phone?: string;
  address?: string;
  officialEmail: string;
  employeeId?: string;
  departmentId?: string;
  designation: string;
  employmentType?: string;
  joiningDate?: string;
  workLocation?: string;
  roleIds: string[];
  extraPermissionIds?: string[];
  reportingManagerId?: string;
}

export interface ConvertCandidateResult {
  membershipId: string;
  employeeUserId: string;
  employeeId: string;
  officialEmail: string;
  personalEmail: string;
  fullName: string;
  designation: string;
  membershipStatus: MembershipStatus;
  accountActivationStatus: string;
  employmentStatus: string;
  onboardingId?: string;
  reportingManagerName?: string;
  activationLink: string;
  activationExpiresAt: string;
}

export interface EligibleCandidateForConversion {
  candidateId: string;
  fullName: string;
  email: string;
  phone?: string;
  location?: string;
  appliedPosition?: string;
  departmentId?: string;
  departmentName?: string;
  recruitmentStatus?: string;
  offerAccepted: boolean;
  alreadyConverted: boolean;
  skills?: string;
  experienceYears?: number;
  highestEducation?: string;
  linkedinUrl?: string;
  applicationId?: string;
  offerId?: string;
  suggestedEmployeeId?: string;
}

export interface ManagerTeamMember {
  membershipId: string;
  employeeUserId: string;
  employeeId?: string;
  fullName: string;
  officialEmail: string;
  designation?: string;
  departmentName?: string;
  joiningDate?: string;
  accountActivationStatus: string;
  employmentStatus: string;
  onboardingId?: string;
  onboardingStatus?: OnboardingStatus;
  completionPercentage: number;
  pendingTasksCount: number;
  completedTasksCount: number;
  pendingApprovalsCount: number;
}

export interface AuditLog {
  id: string;
  companyId?: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: string;
  createdAt: string;
}

export type ApplicationFormFieldType =
  | 'text'
  | 'textarea'
  | 'email'
  | 'number'
  | 'file'
  | 'select'
  | 'url'
  | 'date';

export interface ApplicationFormField {
  key: string;
  label: string;
  type: ApplicationFormFieldType;
  required: boolean;
  placeholder?: string;
  description?: string;
  options?: string[];
}

export interface PipelineStageConfig {
  key: string;
  label: string;
  mappedStage: ApplicationStage;
}

export interface JobOpening {
  id: string;
  companyId: string;
  companyName: string;
  companyIndustry?: string;
  companySize?: string;
  companyDomain?: string;
  departmentId?: string;
  departmentName?: string;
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
  status: JobStatus;
  publishedAt?: string;
  createdAt: string;
  applicationCount?: number;
  newApplications?: number;
  newApplicationsToday?: number;
  stageCounts?: Partial<Record<ApplicationStage, number>>;
  applicationFormFields?: ApplicationFormField[];
  pipelineStages?: PipelineStageConfig[];
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface ApplicationFilterParams {
  page?: number;
  size?: number;
  search?: string;
  designations?: string[];
  preferredRole?: string;
  currentCompany?: string;
  minExperience?: number;
  maxExperience?: number;
  minRelevantExperience?: number;
  maxRelevantExperience?: number;
  employmentTypePreference?: EmploymentType;
  minCurrentCtc?: number;
  maxCurrentCtc?: number;
  minExpectedCtc?: number;
  maxExpectedCtc?: number;
  ctcNegotiable?: boolean;
  noticePeriods?: string[];
  earliestJoiningBefore?: string;
  servingNoticePeriod?: boolean;
  skills?: string[];
  primarySkills?: string[];
  educationalQualification?: string;
  specialization?: string;
  certifications?: string;
  jobId?: string;
  jobCode?: string;
  jobTitle?: string;
  stages?: ApplicationStage[];
  pipelineStageKey?: string;
  appliedFrom?: string;
  appliedTo?: string;
  appliedDate?: string;
  today?: boolean;
  customFields?: Record<string, string>;
}

export interface CandidateProfile {
  userId: string;
  fullName: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  headline?: string;
  summary?: string;
  skills?: string;
  primarySkills?: string;
  experienceYears?: number;
  relevantExperienceYears?: number;
  currentDesignation?: string;
  preferredRole?: string;
  currentCompany?: string;
  employmentTypePreference?: EmploymentType;
  currentCtc?: number;
  expectedCtc?: number;
  ctcNegotiable?: boolean;
  noticePeriod?: string;
  noticePeriodDays?: number;
  earliestJoiningDate?: string;
  servingNoticePeriod?: boolean;
  educationalQualification?: string;
  specialization?: string;
  certifications?: string;
  location?: string;
  resumeFilename?: string;
  resumeUrl?: string;
  resumeContentType?: string;
  resumeSizeBytes?: number;
  resumeUploadedAt?: string;
  hasUploadedResume?: boolean;
  linkedinUrl?: string;
  portfolioUrl?: string;
  graduationYear?: number;
  profileCompletionPercent?: number;
  profileComplete?: boolean;
  completedSections?: string[];
  incompleteSections?: string[];
  missingMandatoryFields?: string[];
}

export interface InterviewAvailability {
  available: boolean;
  conflictMessage?: string;
  conflictingInterviewTitle?: string;
  conflictingStart?: string;
  conflictingEnd?: string;
  suggestedSlots?: string[];
}

export interface CandidateNotification {
  id: string;
  companyId: string;
  companyName?: string;
  interviewId?: string;
  applicationId?: string;
  notificationType: string;
  title: string;
  message: string;
  jobTitle?: string;
  scheduledAt?: string;
  durationMinutes?: number;
  interviewMode?: string;
  interviewType?: string;
  meetingLink?: string;
  location?: string;
  interviewerName?: string;
  instructions?: string;
  contactInfo?: string;
  read: boolean;
  readAt?: string;
  createdAt: string;
}

export interface JobApplication {
  id: string;
  companyId: string;
  companyName: string;
  jobId: string;
  jobTitle: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone?: string;
  candidateHeadline?: string;
  candidateSummary?: string;
  candidateSkills?: string;
  candidatePrimarySkills?: string;
  candidateExperienceYears?: number;
  candidateRelevantExperienceYears?: number;
  candidateCurrentDesignation?: string;
  candidatePreferredRole?: string;
  candidateCurrentCompany?: string;
  candidateEmploymentTypePreference?: EmploymentType;
  candidateCurrentCtc?: number;
  candidateExpectedCtc?: number;
  candidateCtcNegotiable?: boolean;
  candidateNoticePeriod?: string;
  candidateNoticePeriodDays?: number;
  candidateEarliestJoiningDate?: string;
  candidateServingNoticePeriod?: boolean;
  candidateEducationalQualification?: string;
  candidateSpecialization?: string;
  candidateCertifications?: string;
  candidateLocation?: string;
  candidateLinkedinUrl?: string;
  stage: ApplicationStage;
  currentStageKey?: string;
  coverLetter?: string;
  resumeSnapshotUrl?: string;
  resumeFilename?: string;
  resumeContentType?: string;
  resumeSizeBytes?: number;
  resumeUploadedAt?: string;
  hasUploadedResume?: boolean;
  hrNotes?: string;
  appliedAt: string;
  interviews?: Interview[];
  offerStatus?: OfferStatus;
  offer?: OfferLetter;
  formResponses?: Record<string, string>;
  applicationFormFields?: ApplicationFormField[];
  pipelineStages?: PipelineStageConfig[];
}

export interface Interview {
  id: string;
  applicationId: string;
  jobId?: string;
  jobTitle: string;
  companyName: string;
  candidateName: string;
  candidateEmail?: string;
  applicationStage?: ApplicationStage;
  stageKey?: string;
  title: string;
  interviewType: InterviewType;
  interviewMode?: InterviewMode;
  scheduledAt: string;
  durationMinutes: number;
  meetingLink?: string;
  location?: string;
  interviewerName?: string;
  interviewerEmail?: string;
  instructions?: string;
  status: InterviewStatus;
  feedback?: string;
  rating?: number;
  outcome?: InterviewOutcome;
}

export interface OfferLetter {
  id: string;
  applicationId: string;
  companyId?: string;
  jobId?: string;
  jobTitle?: string;
  candidateId?: string;
  companyName: string;
  candidateName: string;
  candidateEmail: string;
  positionTitle: string;
  salaryOffered: string;
  salaryAmount?: number;
  salaryCurrency?: string;
  salaryFrequency?: 'HOURLY' | 'DAILY' | 'MONTHLY' | 'YEARLY';
  startDate: string;
  terms?: string;
  status: OfferStatus;
  sentAt: string;
  respondedAt?: string;
  rejectionReason?: string;
  offerType?: 'GENERATED' | 'UPLOADED' | string;
  fileName?: string;
  fileContentType?: string;
  fileSizeBytes?: number;
  uploadedAt?: string;
  hasUploadedFile?: boolean;
  versionNumber?: number;
  viewedAt?: string;
  activeAcceptedOffer?: boolean;
  blockedByOtherActiveOffer?: boolean;
  activeOfferCompanyName?: string;
}

export interface OnboardingTask {
  id: string;
  onboardingId: string;
  candidateName?: string;
  title: string;
  description?: string;
  status: OnboardingTaskStatus;
  dueDate?: string;
  completedAt?: string;
  assignedDepartment: OnboardingDepartment;
  assignedToUserId?: string;
  assignedToName?: string;
  priority: TaskPriority;
  stage: OnboardingLifecycleStage;
  approvalRequired: boolean;
  approvedBy?: string;
  approvedByName?: string;
  approvedAt?: string;
  dependsOnTaskId?: string;
  dependsOnTaskTitle?: string;
  attachmentName?: string;
  comments?: string;
  overdue: boolean;
  requiresManagerApproval?: boolean;
  managerApproved?: boolean;
  managerApprovedAt?: string;
  managerApprovalNotes?: string;
  stageId?: string;
  stageCode?: string;
  stageName?: string;
  assignedToType?: string;
  mandatory?: boolean;
  sortOrder?: number;
  remarks?: string;
  executionMode?: 'PARALLEL' | 'SEQUENTIAL' | string;
  dueDateRule?: 'BEFORE_JOINING' | 'ON_JOINING' | 'AFTER_JOINING' | 'CUSTOM' | string;
  blockedByPrerequisite?: boolean;
}

export interface OnboardingRecord {
  id: string;
  companyId: string;
  candidateUserId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone?: string;
  applicationId: string;
  offerId: string;
  positionTitle: string;
  departmentId?: string;
  departmentName?: string;
  templateId?: string;
  templateName?: string;
  coordinatorUserId?: string;
  coordinatorName?: string;
  reportingManagerId?: string;
  reportingManagerName?: string;
  offeredCtc?: string;
  recruitmentSource?: string;
  startDate: string;
  status: OnboardingStatus;
  lifecycleStage: OnboardingLifecycleStage;
  activationStatus: EmployeeActivationStatus;
  activatedAt?: string;
  activatedMembershipId?: string;
  employeeUserId?: string;
  employeeId?: string;
  officialEmail?: string;
  recruitmentStatus?: string;
  accountStatus?: string;
  employmentStatus?: string;
  probationStatus?: string;
  readyToStart?: boolean;
  readinessUpdatedAt?: string;
  readinessNotes?: string;
  joiningConfirmed: boolean;
  joiningConfirmedAt?: string;
  holdReason?: string;
  cancellationReason?: string;
  progressPercent: number;
  completedTaskCount: number;
  totalTaskCount: number;
  completedRequirementCount?: number;
  totalRequirementCount?: number;
  pendingRequirements?: string[];
  currentStageId?: string;
  currentStageCode?: string;
  currentStageName?: string;
  stageProgress?: StageProgressItem[];
  tasks: OnboardingTask[];
  createdAt: string;
  completedAt?: string;
}

export interface OnboardingDashboard {
  totalInOnboarding: number;
  notStarted: number;
  inProgress: number;
  completed: number;
  onHold: number;
  cancelled: number;
  delayedOnboarding: number;
  upcomingJoiningDates: number;
  pendingHrApprovals: number;
  pendingDocuments: number;
  overdueTasks: number;
  totalTasks: number;
  completedTasks: number;
  upcomingJoinings: Array<{
    onboardingId: string;
    candidateName: string;
    positionTitle: string;
    departmentName: string;
    startDate: string;
    status: OnboardingStatus;
    joiningConfirmed: boolean;
  }>;
  departmentProgress: Array<{
    departmentName: string;
    totalHires: number;
    completedHires: number;
    inProgressHires: number;
    averageProgressPercent: number;
  }>;
  recentActivities: OnboardingActivityLog[];
}

export interface OnboardingActivityLog {
  id: string;
  onboardingId?: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: string;
  createdAt: string;
}

export interface OnboardingDocumentConfig {
  id: string;
  category: string;
  documentName: string;
  description?: string;
  mandatory: boolean;
  verificationRequired: boolean;
  active: boolean;
  stageId?: string;
  stageCode?: string;
  stageName?: string;
  uploadedByRole?: string;
  sortOrder?: number;
}

export interface OnboardingStageConfig {
  id: string;
  code: string;
  name: string;
  description?: string;
  sortOrder: number;
  active: boolean;
  taskCount: number;
  templateId?: string;
}

export interface StageTaskConfig {
  id: string;
  stageId: string;
  stageName: string;
  stageCode: string;
  title: string;
  description?: string;
  assignedToType: string;
  assignedUserId?: string;
  assignedUserName?: string;
  dueDaysOffset: number;
  mandatory: boolean;
  requiresApproval: boolean;
  active: boolean;
  sortOrder: number;
  templateId?: string;
  executionMode?: 'PARALLEL' | 'SEQUENTIAL' | string;
  prerequisiteTaskId?: string;
  prerequisiteTaskTitle?: string;
  dueDateRule?: 'BEFORE_JOINING' | 'ON_JOINING' | 'AFTER_JOINING' | 'CUSTOM' | string;
  customDueDate?: string;
}

export interface OnboardingFormFieldConfig {
  id: string;
  sectionName: string;
  fieldKey: string;
  fieldLabel: string;
  fieldType: string;
  options: string[];
  placeholder?: string;
  mandatory: boolean;
  active: boolean;
  stageId?: string;
  stageName?: string;
  stageCode?: string;
  sortOrder: number;
  templateId?: string;
}

export interface OnboardingFormFieldResponse {
  fieldId: string;
  sectionName: string;
  fieldKey: string;
  fieldLabel: string;
  fieldType: string;
  options: string[];
  placeholder?: string;
  mandatory: boolean;
  stageId?: string;
  stageCode?: string;
  value: string;
  updatedAt?: string;
}

export interface CentralizedOnboardingRow {
  onboardingId: string;
  fullName: string;
  email: string;
  employeeId?: string;
  designation: string;
  departmentId?: string;
  departmentName?: string;
  joiningDate: string;
  currentStageId?: string;
  currentStageName: string;
  currentStageCode: string;
  completionPercentage: number;
  pendingTasksCount: number;
  completedTasksCount: number;
  completedRequirementsCount?: number;
  totalRequirementsCount?: number;
  pendingRequirements?: string[];
  responsiblePerson: string;
  status: string;
  activationStatus: string;
  reportingManagerId?: string;
  reportingManagerName?: string;
  recruitmentStatus?: string;
  accountStatus?: string;
  employmentStatus?: string;
  probationStatus?: string;
  readyToStart?: boolean;
  templateId?: string;
  templateName?: string;
}

export interface StageProgressItem {
  stageId: string;
  stageCode: string;
  stageName: string;
  sortOrder: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'REOPENED' | string;
  startedAt?: string;
  completedAt?: string;
  reopenedAt?: string;
  reopenedByName?: string;
  reopenReason?: string;
  totalTasks: number;
  completedTasks: number;
  mandatoryPendingTasks: number;
  pendingMandatoryDocs: number;
}

export interface OnboardingTemplateConfig {
  id: string;
  name: string;
  description?: string;
  employmentType?: string;
  departmentId?: string;
  departmentName?: string;
  designation?: string;
  defaultTemplate: boolean;
  active: boolean;
  stageCount: number;
  taskCount: number;
}

export interface CentralizedOnboardingSummary {
  totalOnboarding: number;
  notStarted: number;
  inProgress: number;
  pendingEmployeeAction: number;
  pendingHrAction: number;
  completed: number;
  records: CentralizedOnboardingRow[];
}

export interface OnboardingDocument {
  id: string;
  onboardingId: string;
  candidateName?: string;
  configId?: string;
  category: string;
  documentName: string;
  fileName?: string;
  contentType?: string;
  fileSizeBytes?: number;
  hasFile: boolean;
  status: OnboardingDocumentStatus;
  rejectionReason?: string;
  uploadedByName?: string;
  uploadedAt?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  versionNumber: number;
  stageId?: string;
  stageCode?: string;
  stageName?: string;
  remarks?: string;
}

export interface DocumentVerificationLog {
  id: string;
  documentId: string;
  action: string;
  remarks?: string;
  actedByName?: string;
  actedAt: string;
}

export interface Agreement {
  id: string;
  title: string;
  agreementType: AgreementType;
  version: string;
  contentText?: string;
  fileName?: string;
  hasFile: boolean;
  mandatory: boolean;
  active: boolean;
  expiryDays?: number;
  createdAt: string;
}

export interface AgreementSignature {
  id: string;
  onboardingId: string;
  candidateName?: string;
  agreementId: string;
  agreementTitle: string;
  agreementType: AgreementType;
  agreementVersion: string;
  agreementContentText?: string;
  status: AgreementSignatureStatus;
  providerName: string;
  externalEnvelopeId?: string;
  providerStatus?: string;
  signedByName?: string;
  signedAt?: string;
  expiresAt?: string;
  signedFileName?: string;
  hasSignedFile: boolean;
  versionNumber: number;
}

export interface ITProvisioning {
  id: string;
  onboardingId: string;
  candidateName?: string;
  corporateEmail?: string;
  emailStatus: string;
  ssoAccountId?: string;
  ssoStatus: string;
  applicationAccess?: string;
  idCardNumber?: string;
  idCardStatus: string;
  softwareLicenses?: string;
  notes?: string;
  provisionedByName?: string;
  provisionedAt?: string;
}

export interface AssetAllocation {
  id: string;
  onboardingId: string;
  candidateName?: string;
  employeeIdCode?: string;
  departmentName?: string;
  assetType: string;
  assetTag?: string;
  assetName: string;
  assetBrand?: string;
  assetModel?: string;
  externalAssetId?: string;
  assetAllocationId?: string;
  serialNumber?: string;
  status: AssetAllocationStatus;
  assetInventoryStatus?: string;
  allocatedByName?: string;
  allocatedAt?: string;
  allocationDate?: string;
  expectedReturnDate?: string;
  returnDate?: string;
  acknowledgedAt?: string;
  notes?: string;
}

export interface PayrollOnboarding {
  id: string;
  onboardingId: string;
  candidateName?: string;
  offeredCtc?: string;
  bankName?: string;
  accountHolderName?: string;
  accountNumberMasked?: string;
  ifscOrRoutingCode?: string;
  branchName?: string;
  changeRequestStatus?: string;
  lockedForEmployee?: boolean;
  canEmployeeEdit?: boolean;
  panNumber?: string;
  pfUanNumber?: string;
  taxRegime?: string;
  taxDeclarations?: string;
  salaryStructureConfirmed: boolean;
  status: PayrollSetupStatus;
  rejectionReason?: string;
  verifiedByName?: string;
  verifiedAt?: string;
}

export interface BankChangeRequest {
  id: string;
  onboardingId: string;
  requestedByName?: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED';
  reviewedByName?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  createdAt: string;
}

export interface BankVerificationHistoryItem {
  id: string;
  onboardingId: string;
  action: string;
  status: string;
  bankName?: string;
  accountHolderName?: string;
  accountNumberMasked?: string;
  ifscOrRoutingCode?: string;
  branchName?: string;
  actorName?: string;
  remarks?: string;
  createdAt: string;
}

export interface OrientationTemplate {
  id: string;
  name: string;
  description?: string;
  defaultDurationMinutes: number;
  agenda?: string;
  materialsInfo?: string;
  active: boolean;
}

export interface OrientationSession {
  id: string;
  onboardingId: string;
  candidateName?: string;
  templateId?: string;
  sessionType: OrientationSessionType;
  title: string;
  description?: string;
  coordinatorUserId?: string;
  coordinatorName?: string;
  scheduledAt?: string;
  durationMinutes: number;
  meetingLink?: string;
  location?: string;
  materialsUrl?: string;
  status: OrientationSessionStatus;
  attendanceStatus: AttendanceStatus;
  feedback?: string;
  feedbackRating?: number;
}

export interface TrainingAssignment {
  id: string;
  onboardingId: string;
  candidateName?: string;
  title: string;
  description?: string;
  materialUrl?: string;
  dueDate?: string;
  status: string;
  completedAt?: string;
}

export interface OnboardingTemplateTask {
  id?: string;
  title: string;
  description?: string;
  assignedDepartment: OnboardingDepartment;
  defaultOwnerRole?: string;
  priority: TaskPriority;
  dueDaysOffset: number;
  approvalRequired: boolean;
  dependencyOrder?: number;
  stage: OnboardingLifecycleStage;
  conditionExpression?: string;
  sortOrder: number;
}

export interface OnboardingTemplate {
  id: string;
  name: string;
  description?: string;
  departmentId?: string;
  departmentName?: string;
  designation?: string;
  employmentType?: EmploymentType;
  defaultTemplate: boolean;
  active: boolean;
  tasks: OnboardingTemplateTask[];
  createdAt: string;
}

export interface OnboardingSettings {
  id: string;
  autoStartOnOfferAccept: boolean;
  allowActivationWithNonCriticalTasks: boolean;
  defaultDueDaysOffset: number;
  emailNotificationsEnabled: boolean;
  inAppNotificationsEnabled: boolean;
  taskAssignmentAlerts: boolean;
  dueDateReminders: boolean;
  overdueNotifications: boolean;
  reminderDaysBeforeDue: number;
  defaultHrOwnerId?: string;
  defaultItOwnerId?: string;
  defaultFinanceOwnerId?: string;
  eSignatureProvider: string;
}

export interface OnboardingReports {
  totalOnboardings: number;
  completedOnboardings: number;
  activatedEmployees: number;
  averageCompletionDays: number;
  statusBreakdown: Record<string, number>;
  documentStatusBreakdown: Record<string, number>;
  taskStatusBreakdown: Record<string, number>;
  overdueTaskCount: number;
  itProvisionedCount: number;
  itPendingCount: number;
  departmentReports: Array<{
    departmentName: string;
    totalHires: number;
    completedHires: number;
    inProgressHires: number;
    averageProgressPercent: number;
  }>;
  employeeReports: OnboardingRecord[];
}

export interface EmployeeOnboardingProfile {
  id: string;
  onboardingId: string;
  phone?: string;
  personalEmail?: string;
  dateOfBirth?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  bloodGroup?: string;
}

export interface OnboardingNotification {
  id: string;
  onboardingId?: string;
  title: string;
  message: string;
  notificationType: string;
  read: boolean;
  createdAt: string;
}

export interface SelfServiceOnboarding {
  record: OnboardingRecord;
  profile?: EmployeeOnboardingProfile;
  tasks: OnboardingTask[];
  documents: OnboardingDocument[];
  agreements: AgreementSignature[];
  itProvisioning?: ITProvisioning;
  assets: AssetAllocation[];
  payroll?: PayrollOnboarding;
  orientationSessions: OrientationSession[];
  trainings: TrainingAssignment[];
  notifications: OnboardingNotification[];
}

// AI Candidate Matching
export interface MatchingWeights {
  technicalSkills: number;
  relevantExperience: number;
  education: number;
  projects: number;
  responsibilities: number;
  preferredSkills: number;
  noticePeriod: number;
}

export interface JobMatchingOverview {
  jobId: string;
  jobTitle: string;
  departmentName: string;
  jobStatus: string;
  applicantCount: number;
  analyzedCount: number;
  lastAnalysisDate?: string;
  analysisStatus: 'NOT_ANALYZED' | 'ANALYZED' | 'OUTDATED';
  latestRunId?: string;
  latestRunVersion?: number;
}

export interface MatchingRun {
  id: string;
  jobId: string;
  jobTitle: string;
  runVersion: number;
  engineVersion: string;
  weights: MatchingWeights;
  status: string;
  totalApplicants: number;
  analyzedCount: number;
  triggeredByName?: string;
  createdAt: string;
}

export interface EvidenceItem {
  source: string;
  criterion: string;
  snippet: string;
}

export interface CandidateMatch {
  id: string;
  runId: string;
  jobId: string;
  applicationId: string;
  candidateUserId: string;
  candidateName: string;
  candidateEmail: string;
  designation?: string;
  experienceYears?: number;
  relevantExperienceYears?: number;
  expectedCtc?: number;
  noticePeriod?: string;
  currentAtsStage: ApplicationStage;
  hasUploadedResume: boolean;
  overallScore: number;
  matchCategory: 'STRONG_MATCH' | 'GOOD_MATCH' | 'PARTIAL_MATCH' | 'LOW_MATCH';
  technicalSkillsScore: number;
  experienceScore: number;
  educationScore: number;
  projectsScore: number;
  responsibilitiesScore: number;
  preferredSkillsScore: number;
  noticePeriodScore: number;
  salaryCompatibility: 'COMPATIBLE' | 'NEGOTIABLE' | 'ABOVE_BUDGET' | 'UNSPECIFIED';
  noticePeriodCompatibility: 'IMMEDIATE_OR_SHORT' | 'MODERATE' | 'LONG' | 'UNSPECIFIED';
  matchedSkills: string[];
  missingMandatorySkills: string[];
  partiallyMatchedSkills: string[];
  relevantProjects: string[];
  experienceAlignment?: string;
  educationAlignment?: string;
  responsibilityAlignment?: string;
  resumeEvidence: EvidenceItem[];
  aiExplanation?: string;
  suggestedNextAction?: string;
  previousScore?: number;
  scoreDelta?: number;
  overrideDecision?: string;
  overrideReason?: string;
  overriddenByName?: string;
  overriddenAt?: string;
  assignedRecruiterId?: string;
  assignedRecruiterName?: string;
  internalNotes?: string;
  createdAt: string;
}

export interface MatchingRunResults {
  run: MatchingRun;
  matches: CandidateMatch[];
}

// Centralized Candidates & Talent Pools
export interface CandidateRecord {
  id: string;
  userId?: string;
  fullName: string;
  email: string;
  phone?: string;
  currentCompany?: string;
  currentDesignation?: string;
  totalExperienceYears?: number;
  relevantExperienceYears?: number;
  skillsSummary?: string;
  currentCtc?: number;
  expectedCtc?: number;
  ctcNegotiable?: boolean;
  noticePeriod?: string;
  noticePeriodDays?: number;
  highestEducation?: string;
  specialization?: string;
  location?: string;
  nativeLocation?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  resumeUrl?: string;
  previousCompany?: string;
  employmentType?: string;
  source: string;
  status: string;
  recruitmentStatus?: string;
  assignedRecruiterId?: string;
  assignedRecruiterName?: string;
  summary?: string;
  screeningRemarks?: string;
  applicationDate?: string;
  customFields?: Record<string, string>;
  hasResume: boolean;
  primaryResumeId?: string;
  primaryResumeFileName?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
  talentPoolIds: string[];
  applicationCount: number;
}

export type CandidateFieldType =
  | 'TEXT'
  | 'NUMBER'
  | 'EMAIL'
  | 'PHONE'
  | 'DATE'
  | 'DROPDOWN'
  | 'MULTI_SELECT'
  | 'CHECKBOX'
  | 'TEXTAREA';

export interface CandidateFieldDefinition {
  id: string;
  fieldName: string;
  displayLabel: string;
  fieldType: CandidateFieldType;
  required: boolean;
  defaultValue?: string;
  options: string[];
  visible: boolean;
  displayOrder: number;
  createdAt?: string;
}

export interface CandidateTableColumnConfig {
  key: string;
  label: string;
  visible: boolean;
  order: number;
  custom: boolean;
  fieldType?: string;
}

export interface CandidateProjectItem {
  id?: string;
  title: string;
  role?: string;
  techStack?: string;
  duration?: string;
  projectUrl?: string;
  description?: string;
}

export interface CandidateDetail {
  candidate: CandidateRecord;
  experiences: Array<{
    id: string;
    companyName: string;
    designation: string;
    startDate?: string;
    endDate?: string;
    current: boolean;
    description?: string;
  }>;
  educations: Array<{
    id: string;
    degree: string;
    institution?: string;
    specialization?: string;
    graduationYear?: number;
    grade?: string;
  }>;
  projects: CandidateProjectItem[];
  skills: Array<{
    id: string;
    skillName: string;
    proficiency?: string;
    yearsOfExperience?: number;
    primary: boolean;
  }>;
  resumes: Array<{
    id: string;
    fileName: string;
    contentType?: string;
    fileSizeBytes?: number;
    primary: boolean;
    uploadedByName?: string;
    uploadedAt: string;
  }>;
  notes: Array<{ id: string; noteText: string; createdByName?: string; createdAt: string }>;
  activityLogs: Array<{ id: string; actorEmail?: string; action: string; details?: string; createdAt: string }>;
  applications: Array<{
    applicationId: string;
    jobId: string;
    jobTitle: string;
    stage: ApplicationStage;
    currentStageKey?: string;
    appliedAt: string;
  }>;
  talentPools: TalentPool[];
}

export interface ParsedResume {
  stagedResumeToken: string;
  fileName: string;
  fullName?: string;
  email?: string;
  phone?: string;
  currentCompany?: string;
  currentDesignation?: string;
  totalExperienceYears?: number;
  skillsSummary?: string;
  currentCtc?: number;
  expectedCtc?: number;
  noticePeriod?: string;
  noticePeriodDays?: number;
  highestEducation?: string;
  location?: string;
  nativeLocation?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  summary?: string;
  projects?: CandidateProjectItem[];
  extractedTextPreview?: string;
}

export interface TalentPool {
  id: string;
  name: string;
  description?: string;
  specialization?: string;
  candidateCount: number;
  createdAt: string;
}

export interface TalentPoolMatchResult {
  candidateId: string;
  fullName: string;
  email: string;
  currentDesignation?: string;
  totalExperienceYears?: number;
  skillsSummary?: string;
  expectedCtc?: number;
  noticePeriod?: string;
  overallScore: number;
  matchCategory: string;
  salaryCompatibility: string;
  noticePeriodCompatibility: string;
  matchedSkills: string[];
  missingMandatorySkills: string[];
  evidence: EvidenceItem[];
  aiExplanation?: string;
  alreadyAppliedToJob: boolean;
}

export interface ImportUploadResponse {
  importJobId: string;
  fileName: string;
  fileType: string;
  totalRows: number;
  detectedHeaders: string[];
  suggestedMapping: Record<string, string>;
}

export interface ImportPreviewResponse {
  importJobId: string;
  fileName: string;
  status: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  rows: Array<{
    rowId: string;
    rowNumber: number;
    rowStatus: 'VALID' | 'INVALID' | 'DUPLICATE' | 'IMPORTED';
    errorMessage?: string;
    mappedData: Record<string, string>;
  }>;
}

export interface ImportSummaryResponse {
  importJobId: string;
  fileName: string;
  status: string;
  totalRows: number;
  importedRows: number;
  invalidRows: number;
  duplicateRows: number;
  createdAt: string;
}

export interface ImportJob {
  id: string;
  fileName: string;
  fileType: string;
  status: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  importedRows: number;
  createdByName?: string;
  createdAt: string;
}

export interface OnboardingWorkspace {
  record: OnboardingRecord;
  enabledModules: CompanyModule[];
  stages: OnboardingStageConfig[];
  documents: OnboardingDocument[];
  agreements: Agreement[];
  signatures: AgreementSignature[];
  itProvisioning?: ITProvisioning | null;
  assets: AssetAllocation[];
  payroll?: PayrollOnboarding | null;
  bankChangeRequests: BankChangeRequest[];
  bankVerificationHistory: BankVerificationHistoryItem[];
  orientationSessions: OrientationSession[];
  trainings: TrainingAssignment[];
  history: OnboardingActivityLog[];
  departments: Department[];
  companyUsers: CompanyUser[];
  templates: OnboardingTemplate[];
}
