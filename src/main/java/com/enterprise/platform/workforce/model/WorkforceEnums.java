package com.enterprise.platform.workforce.model;

public final class WorkforceEnums {
    private WorkforceEnums() {}

    public enum ProjectStatus { NOT_STARTED, IN_PROGRESS, ON_HOLD, COMPLETED, CANCELLED }
    public enum WorkPriority { LOW, MEDIUM, HIGH, CRITICAL }
    public enum ProjectTaskStatus { PENDING, ASSIGNED, IN_PROGRESS, REPORT_SUBMITTED, UNDER_REVIEW, SUBMITTED_FOR_REVIEW, REVISION_REQUIRED, APPROVED, REJECTED, COMPLETED, OVERDUE }
    public enum MilestoneStatus { PENDING, SUBMITTED, APPROVED, REJECTED, PAID }
    public enum ActivityType { PROJECT, TEAM_MEETING, TRAINING, DOCUMENTATION, ADMIN, OTHER_INTERNAL }
    public enum WorkReportStatus { DRAFT, SUBMITTED, APPROVED, REJECTED, CORRECTION_REQUESTED, FINALIZED }
    public enum WorkEntryStatus { PENDING, APPROVED, REJECTED, CORRECTION_REQUESTED }
    public enum AttendanceStatus { PRESENT, HALF_DAY, BELOW_THRESHOLD, PENDING_VERIFICATION, ABSENT, LEAVE, HOLIDAY, WEEKLY_OFF }
    public enum AttendanceSource { AUTO_WORK_REPORT, LEAVE, HOLIDAY, WEEKLY_OFF, MANUAL_CORRECTION }
    public enum LeaveStatus { PENDING, APPROVED, REJECTED, CANCELLED }
    public enum CompensationModel { MONTHLY_FIXED, DAILY_WAGE, HOURLY, PROJECT_BASED }
    public enum RoundingRule { NONE, NEAREST_INTEGER, ROUND_HALF_UP_2 }
    public enum PayrollPeriodStatus { DRAFT, PROCESSING, APPROVED, FINALIZED }
    public enum PayrollRecordStatus { ESTIMATED, DRAFT, PENDING_REVIEW, PENDING_APPROVAL, APPROVED, PAID, ON_HOLD, FINALIZED }
    public enum AdjustmentType { BONUS, INCENTIVE, DEDUCTION, CORRECTION }
}
