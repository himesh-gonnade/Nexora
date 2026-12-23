export type ExitType = 'RESIGNATION' | 'TERMINATION' | 'RETIREMENT' | 'OTHER';
export type OffboardingStatus = 'INITIATED' | 'IN_PROGRESS' | 'PENDING_FINAL_APPROVAL' | 'COMPLETED' | 'CANCELLED';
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
export type AssetReturnStatus = 'PENDING' | 'RETURNED' | 'DAMAGED' | 'LOST';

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
  returnStatus: AssetReturnStatus;
  returnDate?: string;
  remarks?: string;
  confirmedByName?: string;
  confirmedAt?: string;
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
  completionPercentage: number;
  totalAssets: number;
  pendingAssets: number;
  readyForCompletion: boolean;
  tasks?: OffboardingTask[];
  assetReturns?: OffboardingAssetReturn[];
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
