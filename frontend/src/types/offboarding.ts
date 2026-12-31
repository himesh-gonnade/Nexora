import type { AssetCondition, AssetStatus } from './assets';

export type ExitType = 'RESIGNATION' | 'TERMINATION' | 'RETIREMENT' | 'OTHER';
export type OffboardingStatus = 'INITIATED' | 'NOTICE_PERIOD' | 'IN_PROGRESS' | 'PENDING_FINAL_APPROVAL' | 'COMPLETED' | 'CANCELLED';
export type ResignationStatus =
  | 'PENDING_HR_REVIEW'
  | 'UNDER_REVIEW'
  | 'CLARIFICATION_REQUESTED'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'WITHDRAWAL_REQUESTED'
  | 'WITHDRAWN';
export type ManagerRecommendation = 'RECOMMEND_ACCEPTANCE' | 'REQUEST_DISCUSSION' | 'RETENTION_RECOMMENDED';
export type DepartmentClearanceStatus = 'PENDING' | 'IN_PROGRESS' | 'CLEARED' | 'ON_HOLD';
export type FinalSettlementStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'PAID';
export type ExitInterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'SKIPPED';
export type ExitDocumentType =
  | 'RESIGNATION_ACKNOWLEDGEMENT'
  | 'RESIGNATION_ACCEPTANCE'
  | 'EXIT_CLEARANCE_CERTIFICATE'
  | 'FINAL_SETTLEMENT_STATEMENT'
  | 'RELIEVING_LETTER'
  | 'EXPERIENCE_LETTER'
  | 'CUSTOM_UPLOAD';
export type OffboardingCategory =
  | 'ASSET_RETURN'
  | 'DOCUMENT_PROPERTY'
  | 'DEPARTMENT_CLEARANCE'
  | 'IT_SECURITY'
  | 'HR_ADMIN'
  | 'FINANCE_PAYROLL';
export type OffboardingDepartment =
  | 'HR'
  | 'IT'
  | 'FINANCE'
  | 'ASSET_MANAGER'
  | 'REPORTING_MANAGER'
  | 'EMPLOYEE'
  | 'DEPARTMENT';
export type OffboardingTaskStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'SKIPPED';
export type AssetReturnStatus = 'PENDING' | 'AWAITING_INSPECTION' | 'RETURNED' | 'DAMAGED' | 'LOST';
export type AssetInspectionStatus = 'PENDING' | 'PASSED' | 'DAMAGED' | 'MISSING';
export type AssetClearanceStatus = 'PENDING' | 'IN_PROGRESS' | 'CLEARED';
export type RecoveryReason = 'DAMAGED' | 'MISSING';
export type RecoveryMethod = 'SALARY_DEDUCTION' | 'DIRECT_PAYMENT' | 'HR_ADJUSTMENT';
export type RecoveryChargeStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'SETTLED' | 'WAIVED_ADJUSTED';
export type RecoveryPaymentStatus = 'PENDING' | 'DEDUCTION_AUTHORIZED' | 'PAID' | 'ADJUSTED' | 'SETTLED';

export interface OffboardingEmployeePrefill {
  membershipId: string;
  userId: string;
  employeeId?: string;
  fullName: string;
  email?: string;
  departmentName?: string;
  designation?: string;
  reportingManagerId?: string;
  reportingManagerName?: string;
  employmentStatus: string;
  hasActiveOffboarding: boolean;
}

export interface OffboardingTask {
  id: string;
  offboardingCaseId: string;
  employeeName?: string;
  employeeIdCode?: string;
  departmentName?: string;
  designation?: string;
  proposedLastWorkingDay?: string;
  category: OffboardingCategory;
  title: string;
  description?: string;
  mandatory: boolean;
  approvalRequired: boolean;
  assignedDepartment: OffboardingDepartment;
  assignedToUserId?: string;
  assignedToName?: string;
  assignedToMembershipId?: string;
  dueDate?: string;
  status: OffboardingTaskStatus;
  remarks?: string;
  supportingDocumentName?: string;
  supportingDocumentUrl?: string;
  completedByName?: string;
  completedAt?: string;
  approvedByName?: string;
  approvedAt?: string;
  approvalNotes?: string;
  rejectedReason?: string;
  sortOrder: number;
}

export interface OffboardingAssetReturn {
  id: string;
  offboardingCaseId: string;
  allocationId: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  category: string;
  serialNumber?: string;
  allocationDate?: string;
  conditionAtAllocation?: AssetCondition;
  currentAssetStatus?: AssetStatus;
  estimatedAssetValue?: number;
  returnStatus: AssetReturnStatus;
  returnDate?: string;
  remarks?: string;
  confirmedByName?: string;
  confirmedAt?: string;
  inspectionStatus: AssetInspectionStatus;
  inspectedCondition?: AssetCondition;
  inspectionNotes?: string;
  damageDescription?: string;
  estimatedRepairCost?: number;
  applicableRecoveryAmount?: number;
  employeeHandoverNotes?: string;
  employeeSubmittedAt?: string;
  inspectedByName?: string;
  inspectedAt?: string;
  evidenceFilename?: string;
  hasEvidence?: boolean;
}

export interface OffboardingRecoveryTransaction {
  id: string;
  recoveryMethod: RecoveryMethod;
  amount: number;
  transactionReference?: string;
  payrollRecordId?: string;
  payrollAdjustmentId?: string;
  notes?: string;
  recordedByName?: string;
  recordedAt: string;
}

export interface OffboardingAssetRecovery {
  id: string;
  offboardingCaseId: string;
  assetReturnId: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  serialNumber?: string;
  reason: RecoveryReason;
  description?: string;
  originalAssetValue: number;
  estimatedRepairCost: number;
  recoveryAmount: number;
  recoveryMethod?: RecoveryMethod;
  chargeStatus: RecoveryChargeStatus;
  paymentStatus: RecoveryPaymentStatus;
  amountApprovedByName?: string;
  amountApprovedAt?: string;
  approvalRemarks?: string;
  settledByName?: string;
  settledAt?: string;
  recoveryDate?: string;
  settlementReference?: string;
  payrollRecordId?: string;
  payrollAdjustmentId?: string;
  transactions?: OffboardingRecoveryTransaction[];
}

export interface AssetClearanceItem {
  assetReturnId: string;
  offboardingCaseId: string;
  employeeName: string;
  employeeIdCode?: string;
  departmentName?: string;
  caseStatus: OffboardingStatus;
  caseClearanceStatus: AssetClearanceStatus;
  assetId: string;
  assetCode: string;
  assetName: string;
  category: string;
  serialNumber?: string;
  allocationDate?: string;
  conditionAtAllocation?: AssetCondition;
  currentAssetStatus: AssetStatus;
  returnStatus: AssetReturnStatus;
  inspectionStatus: AssetInspectionStatus;
  estimatedAssetValue?: number;
  recoveryAmount: number;
  recoveryChargeStatus?: RecoveryChargeStatus;
}

export interface AssetClearanceDashboard {
  totalAllocatedAssets: number;
  returnedAssets: number;
  pendingReturns: number;
  awaitingInspectionAssets: number;
  damagedAssets: number;
  missingAssets: number;
  pendingRecoveryCharges: number;
  settledRecoveryCharges: number;
  overallStatus: AssetClearanceStatus;
  items: AssetClearanceItem[];
}

export interface PayrollRecordOption {
  id: string;
  periodLabel: string;
  status: string;
  netSalary: number;
}

export interface OffboardingNotificationItem {
  id: string;
  offboardingCaseId?: string;
  title: string;
  message: string;
  notificationType: string;
  read: boolean;
  readAt?: string;
  createdAt: string;
}

export interface OffboardingCase {
  id: string;
  membershipId: string;
  employeeUserId: string;
  employeeIdCode?: string;
  employeeName: string;
  employeeEmail?: string;
  departmentName?: string;
  designation?: string;
  reportingManagerId?: string;
  reportingManagerName?: string;
  exitType: ExitType;
  exitReason?: string;
  resignationDate?: string;
  proposedLastWorkingDay?: string;
  actualLastWorkingDay?: string;
  noticePeriodDays?: number;
  noticePeriodNotes?: string;
  hrRemarks?: string;
  status: OffboardingStatus;
  initiatedByName?: string;
  initiatedAt: string;
  completedByName?: string;
  completedAt?: string;
  totalTasks: number;
  completedTasks: number;
  mandatoryTasks: number;
  completedMandatoryTasks: number;
  completedRequirements?: number;
  totalRequirements?: number;
  completionPercentage: number;
  totalAssets: number;
  pendingAssets: number;
  returnedAssets?: number;
  awaitingInspectionAssets?: number;
  damagedAssets?: number;
  missingAssets?: number;
  pendingRecoveryCharges?: number;
  settledRecoveryCharges?: number;
  assetClearanceStatus?: AssetClearanceStatus;
  assetClearanceApprovedByName?: string;
  assetClearanceApprovedAt?: string;
  assetClearanceRemarks?: string;
  readyForCompletion: boolean;
  blockingReasons?: string[];
  resignationRequestId?: string;
  resignationAcceptedAt?: string;
  noticePeriodStartDate?: string;
  approvedLastWorkingDay?: string;
  remainingNoticeDays?: number;
  noticePeriodCompleted?: boolean;
  earlyReleaseRequested?: boolean;
  earlyReleaseApproved?: boolean;
  noticeWaived?: boolean;
  noticeWaiverReason?: string;
  noticeBuyoutAmount?: number;
  hrOwnerName?: string;
  nonResignationExit?: boolean;
  exceptionAuthorizationReason?: string;
  cancellationReason?: string;
  departmentClearances?: DepartmentClearanceSummary[];
  exitInterview?: ExitInterview;
  finalSettlement?: FinalSettlement;
  documents?: OffboardingDocumentItem[];
  timeline?: ResignationTimelineStep[];
  tasks?: OffboardingTask[];
  assetReturns?: OffboardingAssetReturn[];
  assetRecoveries?: OffboardingAssetRecovery[];
}

export interface DepartmentClearanceSummary {
  department: OffboardingDepartment;
  status: DepartmentClearanceStatus;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
}

export interface ResignationTimelineStep {
  stepNumber: number;
  key: string;
  label: string;
  status: 'COMPLETED' | 'CURRENT' | 'PENDING' | 'SKIPPED';
  timestamp?: string;
  details?: string;
}

export interface ResignationHistoryItem {
  id: string;
  actionType: string;
  previousStatus?: ResignationStatus;
  newStatus?: ResignationStatus;
  actorName?: string;
  actorRole?: string;
  remarks?: string;
  attachmentFilename?: string;
  hasAttachment?: boolean;
  createdAt: string;
}

export interface ResignationRequestItem {
  id: string;
  requestCode: string;
  membershipId: string;
  employeeUserId: string;
  employeeIdCode?: string;
  employeeName: string;
  employeeEmail?: string;
  departmentName?: string;
  designation?: string;
  reportingManagerId?: string;
  reportingManagerName?: string;
  submissionDate: string;
  proposedLastWorkingDay: string;
  approvedLastWorkingDay?: string;
  contractualNoticeDays: number;
  reason: string;
  detailedExplanation: string;
  letterFilename: string;
  hasSupportDoc: boolean;
  supportDocFilename?: string;
  status: ResignationStatus;
  hrReviewerName?: string;
  hrReviewedAt?: string;
  hrDecisionRemarks?: string;
  lwdChangeReason?: string;
  managerRecommendation?: ManagerRecommendation;
  managerComments?: string;
  managerReviewedByName?: string;
  managerReviewedAt?: string;
  withdrawalReason?: string;
  withdrawalRequestedAt?: string;
  withdrawalReviewedByName?: string;
  withdrawalReviewedAt?: string;
  withdrawalDecisionRemarks?: string;
  offboardingCaseId?: string;
  createdAt: string;
  history?: ResignationHistoryItem[];
  previousResignations?: ResignationRequestItem[];
  timeline?: ResignationTimelineStep[];
  documents?: OffboardingDocumentItem[];
}

export interface ResignationDashboard {
  totalRequests: number;
  pendingHrReview: number;
  underReview: number;
  clarificationRequested: number;
  accepted: number;
  declined: number;
  withdrawalRequested: number;
  withdrawn: number;
  upcomingLastWorkingDays: ResignationRequestItem[];
}

export interface ExitInterview {
  id: string;
  offboardingCaseId: string;
  scheduledAt?: string;
  conductedAt?: string;
  interviewerUserId?: string;
  interviewerName?: string;
  reasonForLeaving?: string;
  satisfactionRating?: number;
  wouldRecommend?: boolean;
  employeeFeedback?: string;
  confidentialHrComments?: string;
  status: ExitInterviewStatus;
}

export interface SettlementRecoveryItem {
  recoveryId: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  condition?: string;
  reason: string;
  originalAssetValue: number;
  recoveryAmount: number;
  chargeStatus: string;
  paymentStatus: string;
  recoveryMethod?: string;
  includedInSettlement: boolean;
  statusNote?: string;
}

export interface FinalSettlement {
  id: string;
  offboardingCaseId: string;
  payrollRecordId?: string;
  outstandingSalary: number;
  unpaidSalary: number;
  leaveEncashment: number;
  approvedReimbursements: number;
  noticePeriodRecovery: number;
  assetRecoveryCharges: number;
  otherRecoveries: number;
  applicableDeductions: number;
  pendingUnverifiedCharges: number;
  netFinalSettlement: number;
  status: FinalSettlementStatus;
  remarks?: string;
  approvedByName?: string;
  approvedAt?: string;
  paidByName?: string;
  paymentDate?: string;
  transactionReference?: string;
  assetRecoveryBreakdown?: SettlementRecoveryItem[];
}

export interface OffboardingDocumentItem {
  id: string;
  offboardingCaseId?: string;
  resignationRequestId?: string;
  documentType: ExitDocumentType;
  title: string;
  description?: string;
  category?: string;
  uploadDate?: string;
  filename: string;
  contentType: string;
  fileSize?: number;
  uploaded?: boolean;
  generatedByName?: string;
  generatedAt: string;
  replacedAt?: string;
}

export interface OffboardingDashboard {
  totalUndergoing: number;
  pendingCases: number;
  completedCases: number;
  pendingAssetReturns: number;
  pendingDepartmentClearances: number;
  pendingFinanceClearances: number;
  approachingLastWorkingDay: OffboardingCase[];
}

export interface OffboardingChecklistTemplateItem {
  id: string;
  category: OffboardingCategory;
  title: string;
  description?: string;
  mandatory: boolean;
  approvalRequired: boolean;
  assignedDepartment: OffboardingDepartment;
  defaultAssigneeUserId?: string;
  defaultAssigneeName?: string;
  dueDaysBeforeLwd: number;
  sortOrder: number;
  enabled: boolean;
}
