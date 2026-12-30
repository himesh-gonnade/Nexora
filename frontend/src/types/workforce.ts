export type ProjectStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
export type WorkPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type ProjectTaskStatus =
  | 'PENDING'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'REPORT_SUBMITTED'
  | 'UNDER_REVIEW'
  | 'SUBMITTED_FOR_REVIEW'
  | 'REVISION_REQUIRED'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'OVERDUE';
export type MilestoneStatus = 'PENDING' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID';
export type ActivityType = 'PROJECT' | 'TEAM_MEETING' | 'TRAINING' | 'DOCUMENTATION' | 'ADMIN' | 'OTHER_INTERNAL';
export type WorkReportStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUESTED' | 'FINALIZED';
export type WorkEntryStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUESTED';
export type AttendanceStatus =
  | 'PRESENT'
  | 'HALF_DAY'
  | 'BELOW_THRESHOLD'
  | 'PENDING_VERIFICATION'
  | 'ABSENT'
  | 'LEAVE'
  | 'HOLIDAY'
  | 'WEEKLY_OFF';
export type CompensationModel = 'MONTHLY_FIXED' | 'DAILY_WAGE' | 'HOURLY' | 'PROJECT_BASED';
export type RoundingRule = 'NONE' | 'NEAREST_INTEGER' | 'ROUND_HALF_UP_2';
export type AdjustmentType = 'BONUS' | 'INCENTIVE' | 'DEDUCTION' | 'CORRECTION';

export interface WfEmployeeOption {
  membershipId: string;
  userId: string;
  employeeId?: string;
  fullName: string;
  email: string;
  designation?: string;
  departmentName?: string;
  employmentStatus?: string;
  membershipStatus?: string;
}

export interface WfProjectMember {
  id: string;
  membershipId: string;
  userId: string;
  employeeId?: string;
  fullName: string;
  designation?: string;
  roleOnProject: string;
  responsibilities?: string;
  active: boolean;
}

export interface WfAssigneeSummary {
  membershipId: string;
  userId: string;
  employeeId?: string;
  fullName: string;
  designation?: string;
  email?: string;
}

export interface WfProjectTask {
  id: string;
  projectId?: string;
  projectName?: string;
  parentTaskId?: string;
  title: string;
  description?: string;
  assigneeMembershipId?: string;
  assigneeName?: string;
  assigneeMembershipIds?: string[];
  assignees?: WfAssigneeSummary[];
  startDate?: string;
  dueDate?: string;
  estimatedHours: number;
  priority: WorkPriority;
  status: ProjectTaskStatus;
  progressPercent: number;
  reportedProgressPercent?: number;
  lastProgressAt?: string;
  feedback?: string;
  attachmentName?: string;
  hasAttachment?: boolean;
  createdByName?: string;
  createdAt?: string;
  overdue?: boolean;
  reviewedByName?: string;
  reviewedAt?: string;
  completedAt?: string;
  reportCount?: number;
}

export interface WfTaskOverview {
  totalTasks: number;
  assignedCount: number;
  inProgressCount: number;
  pendingReviewCount: number;
  revisionRequiredCount: number;
  completedCount: number;
  overdueCount: number;
}

export interface WfProjectDocument {
  id: string;
  projectId: string;
  fileName: string;
  contentType?: string;
  fileSizeBytes?: number;
  uploadedByName?: string;
  createdAt: string;
}

export interface WfProjectActivity {
  id: string;
  projectId: string;
  action: string;
  details?: string;
  actorName?: string;
  createdAt: string;
}

export interface WfProjectMilestone {
  id: string;
  projectId: string;
  projectName?: string;
  membershipId?: string;
  employeeName?: string;
  membershipIds?: string[];
  assignees?: WfAssigneeSummary[];
  title: string;
  description?: string;
  amount: number;
  dueDate?: string;
  status: MilestoneStatus;
  deliverableNotes?: string;
  approvedByName?: string;
}

export interface WfProject {
  id: string;
  name: string;
  description?: string;
  objectives?: string;
  startDate?: string;
  deadline?: string;
  priority: WorkPriority;
  status: ProjectStatus;
  managerUserId?: string;
  managerName?: string;
  budgetAmount: number;
  archived: boolean;
  memberCount: number;
  taskCount: number;
  completedTaskCount: number;
  progressPercent: number;
  members: WfProjectMember[];
  tasks: WfProjectTask[];
  milestones: WfProjectMilestone[];
}

export interface WfWorkReportEntry {
  id: string;
  projectId?: string;
  projectName?: string;
  taskId?: string;
  taskTitle?: string;
  activityType: ActivityType;
  description: string;
  durationMinutes: number;
  progressPercent?: number;
  deliverableNotes?: string;
  attachmentUrl?: string;
  remarks?: string;
  pendingWork?: string;
  challenges?: string;
  workDate?: string;
  employeeName?: string;
  approverName?: string;
  status: WorkEntryStatus;
  feedback?: string;
  reviewedByName?: string;
  reviewedAt?: string;
}

export interface WfWorkReport {
  id: string;
  membershipId: string;
  employeeName: string;
  employeeId?: string;
  workDate: string;
  status: WorkReportStatus;
  totalMinutes: number;
  approvedMinutes: number;
  managerFeedback?: string;
  amendmentCount: number;
  entries: WfWorkReportEntry[];
}

export interface WfAttendancePolicy {
  id?: string;
  fullDayHours: number;
  halfDayHours: number;
  dailyWorkingHours: number;
  weeklyOffDays: string;
  minReportRequired: boolean;
  reviewDeadlineDays: number;
  defaultInternalApproverId?: string;
  timezone: string;
  belowThresholdPolicy?: string;
  maxDailyReportHours?: number;
  annualPaidLeaves?: number;
  annualSickLeaves?: number;
  annualCasualLeaves?: number;
}

export interface WfAttendanceCorrection {
  id: string;
  previousStatus?: AttendanceStatus;
  newStatus: AttendanceStatus;
  previousMinutes: number;
  newMinutes: number;
  reason: string;
  correctedByName?: string;
  correctedAt: string;
}

export interface WfHoliday {
  id: string;
  holidayDate: string;
  name: string;
  optional: boolean;
  description?: string;
  holidayType?: string;
  status?: string;
  applicableDepartmentIds?: string[];
  recurrenceType?: 'ONE_TIME' | 'EVERY_YEAR' | string;
  parentHolidayId?: string;
  override?: boolean;
}

export interface WfLeaveBalance {
  leaveType: string;
  displayName?: string;
  allocationPeriod?: string;
  annualAllowance: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number;
  creditedDays?: number;
  consumedDays?: number;
  pendingBalanceDays?: number;
  availableDays?: number;
  carriedForwardDays?: number;
  expiredDays?: number;
  encashedDays?: number;
  maxAccumulation?: number;
}

export interface WfLeavePolicy {
  id?: string;
  leaveType: string;
  displayName: string;
  allocationPeriod: 'ANNUAL' | 'MONTHLY' | 'CUSTOM';
  quotaAmount: number;
  customPeriodMonths?: number | null;
  prorateOnJoinExit: boolean;
  carryForwardEnabled: boolean;
  maxCarryForward: number;
  maxAccumulation?: number | null;
  expiryMonths?: number | null;
  encashmentEnabled: boolean;
  maxEncashmentDays: number;
  active: boolean;
}

export interface WfLeave {
  id: string;
  membershipId: string;
  employeeName: string;
  departmentId?: string;
  departmentName?: string;
  startDate: string;
  endDate: string;
  daysCount?: number;
  leaveType: string;
  status: string;
  reason?: string;
  rejectionReason?: string;
  approvedByName?: string;
  reviewedAt?: string;
  cancelledAt?: string;
  conflictCount?: number;
}

export interface WfAttendanceRecord {
  id: string;
  membershipId: string;
  employeeName: string;
  employeeId?: string;
  attendanceDate: string;
  status: AttendanceStatus;
  approvedMinutes: number;
  payableDayFraction: number;
  source: string;
  manualOverride: boolean;
  correctionReason?: string;
  correctedByName?: string;
}

export interface WfAttendanceSummary {
  presentDays: number;
  halfDays: number;
  absentDays: number;
  leaveDays: number;
  holidayDays: number;
  pendingVerificationDays: number;
  belowThresholdDays: number;
  totalApprovedHours: number;
  totalPayableDays: number;
}

export interface WfSalaryStructure {
  id: string;
  name: string;
  description?: string;
  compensationModel: CompensationModel;
  formulaExpression: string;
  roundingRule: RoundingRule;
  currentVersion: number;
  active: boolean;
}

export interface WfCompensation {
  id: string;
  membershipId: string;
  employeeName: string;
  employeeId?: string;
  salaryStructureId?: string;
  salaryStructureName?: string;
  compensationModel: CompensationModel;
  monthlySalary: number;
  dailyRate: number;
  hourlyRate: number;
  annualCtc?: number;
  monthlyCtc?: number;
  monthlyGrossSalary?: number;
  basicSalary?: number;
  hra?: number;
  specialAllowances?: number;
  otherAllowances?: number;
  allowances?: number;
  providentFund?: number;
  professionalTax?: number;
  otherDeductions?: number;
  revisionReason?: string;
  projectId?: string;
  projectName?: string;
  milestonePaymentType?: string;
  projectAmount?: number;
  completionCriteria?: string;
  notes?: string;
  defaultIncentives: number;
  defaultBonus: number;
  defaultDeductions: number;
  payrollFrequency: string;
  effectiveFrom: string;
  effectiveTo?: string;
  active: boolean;
}

export interface WfWorkingDaysPreview {
  startDate: string;
  endDate: string;
  totalCalendarDays: number;
  weeklyOffDays: number;
  companyHolidays: number;
  scheduledWorkingDays: number;
  weeklyOffPolicy: string;
  holidays: WfHoliday[];
}

export interface WfPayrollPeriod {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  totalCalendarDays: number;
  weeklyOffDays: number;
  companyHolidays: number;
  scheduledWorkingDays: number;
  weeklyOffPolicy?: string;
  status: string;
  employeeCount: number;
  totalNetSalary: number;
}

export interface WfPayrollRecord {
  id: string;
  periodId: string;
  periodName: string;
  periodStart: string;
  periodEnd: string;
  membershipId: string;
  employeeName: string;
  employeeId?: string;
  departmentName?: string;
  compensationModel: CompensationModel;
  status: string;
  scheduledDays: number;
  approvedPresentDays: number;
  approvedHalfDays: number;
  payableDays: number;
  approvedHours: number;
  basicSalary: number;
  projectEarnings: number;
  incentives: number;
  bonus: number;
  deductions: number;
  leaveDeductions: number;
  adjustmentsTotal: number;
  netSalary: number;
  annualCtc?: number;
  monthlyCtc?: number;
  grossSalary?: number;
  allowances?: number;
  paymentDate?: string;
  paymentReference?: string;
  bankAccountMasked?: string;
  bankVerified?: boolean;
  companyName?: string;
  designation?: string;
  formulaSnapshot?: string;
  salaryStructureVersion?: number;
}

export interface WfEmployeeCompensationProfile {
  employee: WfEmployeeOption;
  joiningDate?: string;
  employmentType?: string;
  bankAccountMasked?: string;
  bankVerified: boolean;
  assignedProjects: string[];
  currentCompensation?: WfCompensation;
  compensationHistory: WfCompensation[];
  currentMonthAttendance: WfAttendanceSummary;
  latestPayroll?: WfPayrollRecord;
  payrollHistory: WfPayrollRecord[];
}

export interface WfEmployeeSelfDashboard {
  employee: WfEmployeeOption;
  assignedProjectCount: number;
  activeTaskCount: number;
  todayReportStatus: WorkReportStatus;
  todaySubmittedMinutes: number;
  pendingApprovalCount: number;
  monthlyAttendance: WfAttendanceSummary;
  latestPayroll?: WfPayrollRecord;
  estimatedCurrentEarnings: number;
  compensationModel?: CompensationModel;
}
