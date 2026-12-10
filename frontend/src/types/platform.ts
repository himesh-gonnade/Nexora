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
export type OnboardingTaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';

export interface Company {
  id: string;
  name: string;
  slug: string;
  domain?: string;
  status: CompanyStatus;
  industry?: string;
  size?: string;
  createdAt: string;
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
  status: JobStatus;
  publishedAt?: string;
  createdAt: string;
  applicationCount?: number;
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
  customFields?: Record<string, string>;
}

export interface CandidateProfile {
  userId: string;
  fullName: string;
  email: string;
  phone?: string;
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
  resumeSizeBytes?: number;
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
  startDate: string;
  terms?: string;
  status: OfferStatus;
  sentAt: string;
  respondedAt?: string;
  rejectionReason?: string;
}

export interface OnboardingTask {
  id: string;
  title: string;
  description?: string;
  status: OnboardingTaskStatus;
  dueDate?: string;
  completedAt?: string;
}

export interface OnboardingRecord {
  id: string;
  candidateUserId: string;
  candidateName: string;
  candidateEmail: string;
  positionTitle: string;
  startDate: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
  tasks: OnboardingTask[];
  createdAt: string;
}
