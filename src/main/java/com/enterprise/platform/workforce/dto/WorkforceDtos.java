package com.enterprise.platform.workforce.dto;

import com.enterprise.platform.workforce.model.WorkforceEnums.*;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class WorkforceDtos {
    private WorkforceDtos() {}

    // --- Employee Lookup ---
    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class EmployeeOptionDto {
        private UUID membershipId;
        private UUID userId;
        private String employeeId;
        private String fullName;
        private String email;
        private String designation;
        private String departmentName;
        private String employmentStatus;
        private String membershipStatus;
    }

    // --- Projects ---
    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveProjectRequest {
        @NotBlank private String name;
        private String description;
        private String objectives;
        private LocalDate startDate;
        private LocalDate deadline;
        private WorkPriority priority;
        private ProjectStatus status;
        private UUID managerUserId;
        private BigDecimal budgetAmount;
        private Boolean archived;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ProjectMemberDto {
        private UUID id;
        private UUID membershipId;
        private UUID userId;
        private String employeeId;
        private String fullName;
        private String designation;
        private String roleOnProject;
        private String responsibilities;
        private boolean active;
        private Instant assignedAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class AssignMemberRequest {
        @NotNull private UUID membershipId;
        private String roleOnProject;
        private String responsibilities;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AssigneeSummaryDto {
        private UUID membershipId;
        private UUID userId;
        private String employeeId;
        private String fullName;
        private String designation;
        private String email;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ProjectTaskDto {
        private UUID id;
        private UUID projectId;
        private String projectName;
        private UUID parentTaskId;
        private String title;
        private String description;
        private UUID assigneeMembershipId;
        private String assigneeName;
        private List<UUID> assigneeMembershipIds;
        private List<AssigneeSummaryDto> assignees;
        private LocalDate startDate;
        private LocalDate dueDate;
        private BigDecimal estimatedHours;
        private WorkPriority priority;
        private ProjectTaskStatus status;
        private int progressPercent;
        private Integer reportedProgressPercent;
        private Instant lastProgressAt;
        private String feedback;
        private String attachmentName;
        private boolean hasAttachment;
        private String createdByName;
        private Instant createdAt;
        private boolean overdue;
        private String reviewedByName;
        private Instant reviewedAt;
        private Instant completedAt;
        private long reportCount;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class TaskOverviewDto {
        private long totalTasks;
        private long assignedCount;
        private long inProgressCount;
        private long pendingReviewCount;
        private long revisionRequiredCount;
        private long completedCount;
        private long overdueCount;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveProjectTaskRequest {
        private UUID parentTaskId;
        @NotBlank private String title;
        private String description;
        private UUID assigneeMembershipId;
        private List<UUID> assigneeMembershipIds;
        private LocalDate startDate;
        private LocalDate dueDate;
        private BigDecimal estimatedHours;
        private WorkPriority priority;
        private ProjectTaskStatus status;
        private Integer progressPercent;
        private String feedback;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class MilestoneDto {
        private UUID id;
        private UUID projectId;
        private String projectName;
        private UUID membershipId;
        private String employeeName;
        private List<UUID> membershipIds;
        private List<AssigneeSummaryDto> assignees;
        private String title;
        private String description;
        private BigDecimal amount;
        private LocalDate dueDate;
        private MilestoneStatus status;
        private String deliverableNotes;
        private String approvedByName;
        private Instant approvedAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveMilestoneRequest {
        private UUID membershipId;
        private List<UUID> membershipIds;
        @NotBlank private String title;
        private String description;
        @NotNull private BigDecimal amount;
        private LocalDate dueDate;
        private MilestoneStatus status;
        private String deliverableNotes;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ProjectDto {
        private UUID id;
        private String name;
        private String description;
        private String objectives;
        private LocalDate startDate;
        private LocalDate deadline;
        private WorkPriority priority;
        private ProjectStatus status;
        private UUID managerUserId;
        private String managerName;
        private BigDecimal budgetAmount;
        private boolean archived;
        private int memberCount;
        private int taskCount;
        private int completedTaskCount;
        private int progressPercent;
        private List<ProjectMemberDto> members;
        private List<ProjectTaskDto> tasks;
        private List<MilestoneDto> milestones;
        private Instant createdAt;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ProjectDocumentDto {
        private UUID id;
        private UUID projectId;
        private String fileName;
        private String contentType;
        private Long fileSizeBytes;
        private String uploadedByName;
        private Instant createdAt;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ProjectActivityDto {
        private UUID id;
        private UUID projectId;
        private String action;
        private String details;
        private String actorName;
        private Instant createdAt;
    }

    // --- Daily Work Reports ---
    @Data @NoArgsConstructor @AllArgsConstructor
    public static class WorkReportEntryInput {
        private UUID projectId;
        private UUID taskId;
        private ActivityType activityType;
        @NotBlank private String description;
        @Min(0) private int durationMinutes;
        @Min(0) private Integer hours;
        @Min(0) private Integer minutes;
        private Integer progressPercent;
        private String deliverableNotes;
        private String attachmentUrl;
        private String remarks;
        private String pendingWork;
        private String challenges;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveWorkReportRequest {
        @NotNull private LocalDate workDate;
        private boolean submit;
        @NotNull private List<WorkReportEntryInput> entries;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ReviewEntryRequest {
        @NotNull private WorkEntryStatus status;
        private String feedback;
        private boolean markTaskCompleted;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class AmendReportRequest {
        @NotNull @Min(0) private Integer newApprovedMinutes;
        @NotBlank private String reason;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class WorkReportEntryDto {
        private UUID id;
        private UUID projectId;
        private String projectName;
        private UUID taskId;
        private String taskTitle;
        private ActivityType activityType;
        private String description;
        private int durationMinutes;
        private Integer progressPercent;
        private String deliverableNotes;
        private String attachmentUrl;
        private String remarks;
        private String pendingWork;
        private String challenges;
        private LocalDate workDate;
        private String employeeName;
        private UUID approverUserId;
        private String approverName;
        private WorkEntryStatus status;
        private String feedback;
        private String reviewedByName;
        private Instant reviewedAt;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class WorkReportDto {
        private UUID id;
        private UUID membershipId;
        private String employeeName;
        private String employeeId;
        private LocalDate workDate;
        private WorkReportStatus status;
        private int totalMinutes;
        private int approvedMinutes;
        private Instant submittedAt;
        private String reviewedByName;
        private Instant reviewedAt;
        private String managerFeedback;
        private int amendmentCount;
        private List<WorkReportEntryDto> entries;
    }

    // --- Attendance ---
    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AttendancePolicyDto {
        private UUID id;
        private BigDecimal fullDayHours;
        private BigDecimal halfDayHours;
        private BigDecimal dailyWorkingHours;
        private String weeklyOffDays;
        private boolean minReportRequired;
        private int reviewDeadlineDays;
        private UUID defaultInternalApproverId;
        private String defaultInternalApproverName;
        private String timezone;
        private String belowThresholdPolicy;
        private BigDecimal maxDailyReportHours;
        private Integer annualPaidLeaves;
        private Integer annualSickLeaves;
        private Integer annualCasualLeaves;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AttendanceCorrectionDto {
        private UUID id;
        private AttendanceStatus previousStatus;
        private AttendanceStatus newStatus;
        private int previousMinutes;
        private int newMinutes;
        private String reason;
        private String correctedByName;
        private Instant correctedAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveHolidayRequest {
        private UUID id;
        @NotNull(message = "Holiday date is required")
        private LocalDate holidayDate;
        @NotBlank(message = "Holiday name is required")
        @jakarta.validation.constraints.Size(max = 150, message = "Holiday name must be 150 characters or less")
        private String name;
        private boolean optional;
        private String description;
        private String holidayType;
        private String status;
        private List<UUID> applicableDepartmentIds;
        private String recurrenceType;
        private boolean applyToFutureOccurrences;

        public SaveHolidayRequest(LocalDate holidayDate, String name, boolean optional) {
            this.holidayDate = holidayDate;
            this.name = name;
            this.optional = optional;
        }
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class HolidayDto {
        private UUID id;
        private LocalDate holidayDate;
        private String name;
        private boolean optional;
        private String description;
        private String holidayType;
        private String status;
        private List<UUID> applicableDepartmentIds;
        private String recurrenceType;
        private UUID parentHolidayId;
        private boolean override;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveLeaveRequest {
        @NotNull private UUID membershipId;
        @NotNull private LocalDate startDate;
        @NotNull private LocalDate endDate;
        private String leaveType;
        private LeaveStatus status;
        private String reason;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ApplyLeaveRequest {
        @NotNull private LocalDate startDate;
        @NotNull private LocalDate endDate;
        @NotBlank private String leaveType;
        @NotBlank private String reason;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ReviewLeaveRequest {
        @NotNull private LeaveStatus status;
        private String rejectionReason;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class LeaveBalanceDto {
        private String leaveType;
        private String displayName;
        private String allocationPeriod;
        private int annualAllowance;
        private long usedDays;
        private long pendingDays;
        private long remainingDays;
        private BigDecimal creditedDays;
        private BigDecimal consumedDays;
        private BigDecimal pendingBalanceDays;
        private BigDecimal availableDays;
        private BigDecimal carriedForwardDays;
        private BigDecimal expiredDays;
        private BigDecimal encashedDays;
        private BigDecimal maxAccumulation;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class LeavePolicyDto {
        private UUID id;
        @NotBlank private String leaveType;
        @NotBlank private String displayName;
        @NotBlank private String allocationPeriod; // ANNUAL, MONTHLY, CUSTOM
        @NotNull @DecimalMin("0.00") private BigDecimal quotaAmount;
        private Integer customPeriodMonths;
        private boolean prorateOnJoinExit;
        private boolean carryForwardEnabled;
        @DecimalMin("0.00") private BigDecimal maxCarryForward;
        private BigDecimal maxAccumulation;
        private Integer expiryMonths;
        private boolean encashmentEnabled;
        @DecimalMin("0.00") private BigDecimal maxEncashmentDays;
        private boolean active;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveLeavePoliciesRequest {
        @NotNull private List<LeavePolicyDto> policies;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class LeaveDto {
        private UUID id;
        private UUID membershipId;
        private String employeeName;
        private UUID departmentId;
        private String departmentName;
        private LocalDate startDate;
        private LocalDate endDate;
        private long daysCount;
        private String leaveType;
        private LeaveStatus status;
        private String reason;
        private String rejectionReason;
        private String approvedByName;
        private Instant reviewedAt;
        private Instant cancelledAt;
        private long conflictCount;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class CorrectAttendanceRequest {
        @NotNull private AttendanceStatus status;
        @NotNull @Min(0) private Integer approvedMinutes;
        @NotBlank private String reason;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AttendanceRecordDto {
        private UUID id;
        private UUID membershipId;
        private String employeeName;
        private String employeeId;
        private LocalDate attendanceDate;
        private AttendanceStatus status;
        private int approvedMinutes;
        private BigDecimal payableDayFraction;
        private AttendanceSource source;
        private boolean manualOverride;
        private String correctionReason;
        private String correctedByName;
        private Instant correctedAt;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AttendanceSummaryDto {
        private long presentDays;
        private long halfDays;
        private long absentDays;
        private long leaveDays;
        private long holidayDays;
        private long pendingVerificationDays;
        private long belowThresholdDays;
        private BigDecimal totalApprovedHours;
        private BigDecimal totalPayableDays;
    }

    // --- Payroll & Formula Builder ---
    @Data @NoArgsConstructor @AllArgsConstructor
    public static class FormulaPreviewRequest {
        @NotBlank private String formulaExpression;
        private RoundingRule roundingRule;
        private Map<String, BigDecimal> sampleVariables;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class FormulaPreviewResponse {
        private boolean valid;
        private BigDecimal result;
        private String message;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveSalaryStructureRequest {
        @NotBlank private String name;
        private String description;
        @NotNull private CompensationModel compensationModel;
        @NotBlank private String formulaExpression;
        private RoundingRule roundingRule;
        private Boolean active;
        private String notes;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class SalaryStructureDto {
        private UUID id;
        private String name;
        private String description;
        private CompensationModel compensationModel;
        private String formulaExpression;
        private RoundingRule roundingRule;
        private int currentVersion;
        private boolean active;
        private Instant updatedAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveCompensationRequest {
        @NotNull private UUID membershipId;
        private UUID salaryStructureId;
        @NotNull private CompensationModel compensationModel;
        private BigDecimal monthlySalary;
        private BigDecimal dailyRate;
        private BigDecimal hourlyRate;
        private BigDecimal annualCtc;
        private BigDecimal monthlyCtc;
        private BigDecimal monthlyGrossSalary;
        private BigDecimal basicSalary;
        private BigDecimal hra;
        private BigDecimal specialAllowances;
        private BigDecimal otherAllowances;
        private BigDecimal allowances;
        private BigDecimal providentFund;
        private BigDecimal professionalTax;
        private BigDecimal otherDeductions;
        private String revisionReason;
        private UUID projectId;
        private String milestonePaymentType;
        private BigDecimal projectAmount;
        private String completionCriteria;
        private String notes;
        private BigDecimal defaultIncentives;
        private BigDecimal defaultBonus;
        private BigDecimal defaultDeductions;
        private String payrollFrequency;
        @NotNull private LocalDate effectiveFrom;
        private LocalDate effectiveTo;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class CompensationDto {
        private UUID id;
        private UUID membershipId;
        private String employeeName;
        private String employeeId;
        private UUID salaryStructureId;
        private String salaryStructureName;
        private CompensationModel compensationModel;
        private BigDecimal monthlySalary;
        private BigDecimal dailyRate;
        private BigDecimal hourlyRate;
        private BigDecimal annualCtc;
        private BigDecimal monthlyCtc;
        private BigDecimal monthlyGrossSalary;
        private BigDecimal basicSalary;
        private BigDecimal hra;
        private BigDecimal specialAllowances;
        private BigDecimal otherAllowances;
        private BigDecimal allowances;
        private BigDecimal providentFund;
        private BigDecimal professionalTax;
        private BigDecimal otherDeductions;
        private String revisionReason;
        private UUID projectId;
        private String projectName;
        private String milestonePaymentType;
        private BigDecimal projectAmount;
        private String completionCriteria;
        private String notes;
        private BigDecimal defaultIncentives;
        private BigDecimal defaultBonus;
        private BigDecimal defaultDeductions;
        private String payrollFrequency;
        private LocalDate effectiveFrom;
        private LocalDate effectiveTo;
        private boolean active;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class WorkingDaysPreviewDto {
        private LocalDate startDate;
        private LocalDate endDate;
        private int totalCalendarDays;
        private int weeklyOffDays;
        private int companyHolidays;
        private int scheduledWorkingDays;
        private String weeklyOffPolicy;
        private List<HolidayDto> holidays;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class CreatePayrollPeriodRequest {
        @NotBlank private String name;
        @NotNull private LocalDate startDate;
        @NotNull private LocalDate endDate;
        @Min(1) private Integer scheduledWorkingDays;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class PayrollPeriodDto {
        private UUID id;
        private String name;
        private LocalDate startDate;
        private LocalDate endDate;
        private int totalCalendarDays;
        private int weeklyOffDays;
        private int companyHolidays;
        private int scheduledWorkingDays;
        private String weeklyOffPolicy;
        private PayrollPeriodStatus status;
        private int employeeCount;
        private BigDecimal totalNetSalary;
        private Instant finalizedAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class AddAdjustmentRequest {
        @NotNull private AdjustmentType adjustmentType;
        @NotNull private BigDecimal amount;
        @NotBlank private String reason;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class PayrollAdjustmentDto {
        private UUID id;
        private AdjustmentType adjustmentType;
        private BigDecimal amount;
        private String reason;
        private String createdByName;
        private Instant createdAt;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class PayrollRecordDto {
        private UUID id;
        private UUID periodId;
        private String periodName;
        private LocalDate periodStart;
        private LocalDate periodEnd;
        private UUID membershipId;
        private String employeeName;
        private String employeeId;
        private String departmentName;
        private CompensationModel compensationModel;
        private PayrollRecordStatus status;
        private BigDecimal scheduledDays;
        private BigDecimal approvedPresentDays;
        private BigDecimal approvedHalfDays;
        private BigDecimal payableDays;
        private BigDecimal approvedHours;
        private BigDecimal basicSalary;
        private BigDecimal projectEarnings;
        private BigDecimal incentives;
        private BigDecimal bonus;
        private BigDecimal deductions;
        private BigDecimal leaveDeductions;
        private BigDecimal adjustmentsTotal;
        private BigDecimal netSalary;
        private BigDecimal annualCtc;
        private BigDecimal monthlyCtc;
        private BigDecimal grossSalary;
        private BigDecimal allowances;
        private LocalDate paymentDate;
        private String paymentReference;
        private String bankAccountMasked;
        private boolean bankVerified;
        private String companyName;
        private String designation;
        private String formulaSnapshot;
        private Integer salaryStructureVersion;
        private String approvedByName;
        private Instant approvedAt;
        private Instant finalizedAt;
        private List<PayrollAdjustmentDto> adjustments;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class EmployeeSelfDashboardDto {
        private EmployeeOptionDto employee;
        private int assignedProjectCount;
        private int activeTaskCount;
        private WorkReportStatus todayReportStatus;
        private int todaySubmittedMinutes;
        private int pendingApprovalCount;
        private AttendanceSummaryDto monthlyAttendance;
        private PayrollRecordDto latestPayroll;
        private BigDecimal estimatedCurrentEarnings;
        private CompensationModel compensationModel;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class EmployeeCompensationProfileDto {
        private EmployeeOptionDto employee;
        private LocalDate joiningDate;
        private String employmentType;
        private String bankAccountMasked;
        private boolean bankVerified;
        private List<String> assignedProjects;
        private CompensationDto currentCompensation;
        private List<CompensationDto> compensationHistory;
        private AttendanceSummaryDto currentMonthAttendance;
        private PayrollRecordDto latestPayroll;
        private List<PayrollRecordDto> payrollHistory;
    }
}
