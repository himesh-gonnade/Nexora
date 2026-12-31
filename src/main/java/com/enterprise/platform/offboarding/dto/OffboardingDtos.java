package com.enterprise.platform.offboarding.dto;

import com.enterprise.platform.assets.model.AssetEnums.AssetCondition;
import com.enterprise.platform.assets.model.AssetEnums.AssetStatus;
import com.enterprise.platform.offboarding.model.OffboardingEnums.*;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class OffboardingDtos {
    private OffboardingDtos() {}

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class EmployeePrefillDto {
        private UUID membershipId;
        private UUID userId;
        private String employeeId;
        private String fullName;
        private String email;
        private String departmentName;
        private String designation;
        private UUID reportingManagerId;
        private String reportingManagerName;
        private String employmentStatus;
        private boolean hasActiveOffboarding;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class InitiateOffboardingRequest {
        @NotNull private UUID membershipId;
        @NotNull private ExitType exitType;
        private String exitReason;
        private LocalDate resignationDate;
        private LocalDate proposedLastWorkingDay;
        private LocalDate actualLastWorkingDay;
        private Integer noticePeriodDays;
        private String noticePeriodNotes;
        private String hrRemarks;
        private boolean nonResignationExit = true;
        private String exceptionAuthorizationReason;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class UpdateOffboardingCaseRequest {
        private ExitType exitType;
        private String exitReason;
        private LocalDate resignationDate;
        private LocalDate proposedLastWorkingDay;
        private LocalDate actualLastWorkingDay;
        private Integer noticePeriodDays;
        private String noticePeriodNotes;
        private String hrRemarks;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class CompleteOffboardingRequest {
        private LocalDate actualLastWorkingDay;
        private String hrRemarks;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class OffboardingTaskDto {
        private UUID id;
        private UUID offboardingCaseId;
        private String employeeName;
        private String employeeIdCode;
        private String departmentName;
        private String designation;
        private LocalDate proposedLastWorkingDay;
        private OffboardingCategory category;
        private String title;
        private String description;
        private boolean mandatory;
        private boolean approvalRequired;
        private OffboardingDepartment assignedDepartment;
        private UUID assignedToUserId;
        private String assignedToName;
        private UUID assignedToMembershipId;
        private LocalDate dueDate;
        private OffboardingTaskStatus status;
        private String remarks;
        private String supportingDocumentName;
        private String supportingDocumentUrl;
        private String completedByName;
        private Instant completedAt;
        private String approvedByName;
        private Instant approvedAt;
        private String approvalNotes;
        private String rejectedReason;
        private int sortOrder;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class CreateOffboardingTaskRequest {
        @NotNull private OffboardingCategory category;
        @NotBlank private String title;
        private String description;
        private boolean mandatory = true;
        private boolean approvalRequired = false;
        private OffboardingDepartment assignedDepartment = OffboardingDepartment.HR;
        private UUID assignedToUserId;
        private LocalDate dueDate;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class UpdateOffboardingTaskRequest {
        private OffboardingTaskStatus status;
        private String remarks;
        private String supportingDocumentName;
        private String supportingDocumentUrl;
        private UUID assignedToUserId;
        private OffboardingDepartment assignedDepartment;
        private LocalDate dueDate;
        private Boolean mandatory;
        private Boolean approvalRequired;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ApproveOffboardingTaskRequest {
        private boolean approved;
        private String notes;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class OffboardingAssetReturnDto {
        private UUID id;
        private UUID offboardingCaseId;
        private UUID allocationId;
        private UUID assetId;
        private String assetCode;
        private String assetName;
        private String category;
        private String serialNumber;
        private LocalDate allocationDate;
        private AssetCondition conditionAtAllocation;
        private AssetStatus currentAssetStatus;
        private BigDecimal estimatedAssetValue;
        private AssetReturnStatus returnStatus;
        private LocalDate returnDate;
        private String remarks;
        private String confirmedByName;
        private Instant confirmedAt;
        private AssetInspectionStatus inspectionStatus;
        private AssetCondition inspectedCondition;
        private String inspectionNotes;
        private String damageDescription;
        private BigDecimal estimatedRepairCost;
        private BigDecimal applicableRecoveryAmount;
        private String employeeHandoverNotes;
        private Instant employeeSubmittedAt;
        private String inspectedByName;
        private Instant inspectedAt;
        private String evidenceFilename;
        private boolean hasEvidence;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class UpdateAssetReturnRequest {
        @NotNull private AssetReturnStatus returnStatus;
        private LocalDate returnDate;
        private AssetCondition inspectedCondition;
        private String remarks;
        private String damageDescription;
        @DecimalMin(value = "0.00")
        private BigDecimal estimatedRepairCost;
        @DecimalMin(value = "0.00")
        private BigDecimal recoveryAmount;
        private Boolean requiresMaintenance;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SubmitEmployeeAssetHandoverRequest {
        private String notes;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class OffboardingRecoveryTransactionDto {
        private UUID id;
        private RecoveryMethod recoveryMethod;
        private BigDecimal amount;
        private String transactionReference;
        private UUID payrollRecordId;
        private UUID payrollAdjustmentId;
        private String notes;
        private String recordedByName;
        private Instant recordedAt;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class OffboardingAssetRecoveryDto {
        private UUID id;
        private UUID offboardingCaseId;
        private UUID assetReturnId;
        private UUID assetId;
        private String assetCode;
        private String assetName;
        private String serialNumber;
        private RecoveryReason reason;
        private String description;
        private BigDecimal originalAssetValue;
        private BigDecimal estimatedRepairCost;
        private BigDecimal recoveryAmount;
        private RecoveryMethod recoveryMethod;
        private RecoveryChargeStatus chargeStatus;
        private RecoveryPaymentStatus paymentStatus;
        private String amountApprovedByName;
        private Instant amountApprovedAt;
        private String approvalRemarks;
        private String settledByName;
        private Instant settledAt;
        private LocalDate recoveryDate;
        private String settlementReference;
        private UUID payrollRecordId;
        private UUID payrollAdjustmentId;
        private List<OffboardingRecoveryTransactionDto> transactions;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ApproveRecoveryChargeRequest {
        @DecimalMin(value = "0.00")
        private BigDecimal recoveryAmount;
        private String approvalRemarks;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SettleRecoveryChargeRequest {
        @NotNull private RecoveryMethod recoveryMethod;
        private String settlementReference;
        private LocalDate recoveryDate;
        private UUID payrollRecordId;
        private String notes;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ApproveAssetClearanceRequest {
        private String remarks;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AssetClearanceItemDto {
        private UUID assetReturnId;
        private UUID offboardingCaseId;
        private String employeeName;
        private String employeeIdCode;
        private String departmentName;
        private OffboardingStatus caseStatus;
        private AssetClearanceStatus caseClearanceStatus;
        private UUID assetId;
        private String assetCode;
        private String assetName;
        private String category;
        private String serialNumber;
        private LocalDate allocationDate;
        private AssetCondition conditionAtAllocation;
        private AssetStatus currentAssetStatus;
        private AssetReturnStatus returnStatus;
        private AssetInspectionStatus inspectionStatus;
        private BigDecimal estimatedAssetValue;
        private BigDecimal recoveryAmount;
        private RecoveryChargeStatus recoveryChargeStatus;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AssetClearanceDashboardDto {
        private long totalAllocatedAssets;
        private long returnedAssets;
        private long pendingReturns;
        private long awaitingInspectionAssets;
        private long damagedAssets;
        private long missingAssets;
        private long pendingRecoveryCharges;
        private long settledRecoveryCharges;
        private AssetClearanceStatus overallStatus;
        private List<AssetClearanceItemDto> items;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class PayrollRecordOptionDto {
        private UUID id;
        private String periodLabel;
        private String status;
        private BigDecimal netSalary;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class OffboardingNotificationDto {
        private UUID id;
        private UUID offboardingCaseId;
        private String title;
        private String message;
        private String notificationType;
        private boolean read;
        private Instant readAt;
        private Instant createdAt;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class OffboardingCaseDto {
        private UUID id;
        private UUID membershipId;
        private UUID employeeUserId;
        private String employeeIdCode;
        private String employeeName;
        private String employeeEmail;
        private String departmentName;
        private String designation;
        private UUID reportingManagerId;
        private String reportingManagerName;
        private ExitType exitType;
        private String exitReason;
        private LocalDate resignationDate;
        private LocalDate proposedLastWorkingDay;
        private LocalDate actualLastWorkingDay;
        private Integer noticePeriodDays;
        private String noticePeriodNotes;
        private String hrRemarks;
        private OffboardingStatus status;
        private String initiatedByName;
        private Instant initiatedAt;
        private String completedByName;
        private Instant completedAt;
        private int totalTasks;
        private int completedTasks;
        private int mandatoryTasks;
        private int completedMandatoryTasks;
        private int completedRequirements;
        private int totalRequirements;
        private int completionPercentage;
        private int totalAssets;
        private int pendingAssets;
        private int returnedAssets;
        private int awaitingInspectionAssets;
        private int damagedAssets;
        private int missingAssets;
        private int pendingRecoveryCharges;
        private int settledRecoveryCharges;
        private AssetClearanceStatus assetClearanceStatus;
        private String assetClearanceApprovedByName;
        private Instant assetClearanceApprovedAt;
        private String assetClearanceRemarks;
        private boolean readyForCompletion;
        private List<String> blockingReasons;
        private UUID resignationRequestId;
        private Instant resignationAcceptedAt;
        private LocalDate noticePeriodStartDate;
        private LocalDate approvedLastWorkingDay;
        private long remainingNoticeDays;
        private boolean noticePeriodCompleted;
        private boolean earlyReleaseRequested;
        private boolean earlyReleaseApproved;
        private boolean noticeWaived;
        private String noticeWaiverReason;
        private BigDecimal noticeBuyoutAmount;
        private String hrOwnerName;
        private boolean nonResignationExit;
        private String exceptionAuthorizationReason;
        private String cancellationReason;
        private List<DepartmentClearanceSummaryDto> departmentClearances;
        private ExitInterviewDto exitInterview;
        private FinalSettlementDto finalSettlement;
        private List<OffboardingDocumentDto> documents;
        private List<ResignationTimelineStepDto> timeline;
        private List<OffboardingTaskDto> tasks;
        private List<OffboardingAssetReturnDto> assetReturns;
        private List<OffboardingAssetRecoveryDto> assetRecoveries;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class DepartmentClearanceSummaryDto {
        private OffboardingDepartment department;
        private DepartmentClearanceStatus status;
        private int totalTasks;
        private int completedTasks;
        private int pendingTasks;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ResignationTimelineStepDto {
        private int stepNumber;
        private String key;
        private String label;
        private String status; // COMPLETED | CURRENT | PENDING | SKIPPED
        private Instant timestamp;
        private String details;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ResignationHistoryDto {
        private UUID id;
        private String actionType;
        private ResignationStatus previousStatus;
        private ResignationStatus newStatus;
        private String actorName;
        private String actorRole;
        private String remarks;
        private String attachmentFilename;
        private boolean hasAttachment;
        private Instant createdAt;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ResignationRequestDto {
        private UUID id;
        private String requestCode;
        private UUID membershipId;
        private UUID employeeUserId;
        private String employeeIdCode;
        private String employeeName;
        private String employeeEmail;
        private String departmentName;
        private String designation;
        private UUID reportingManagerId;
        private String reportingManagerName;
        private LocalDate submissionDate;
        private LocalDate proposedLastWorkingDay;
        private LocalDate approvedLastWorkingDay;
        private int contractualNoticeDays;
        private String reason;
        private String detailedExplanation;
        private String letterFilename;
        private boolean hasSupportDoc;
        private String supportDocFilename;
        private ResignationStatus status;
        private String hrReviewerName;
        private Instant hrReviewedAt;
        private String hrDecisionRemarks;
        private String lwdChangeReason;
        private ManagerRecommendation managerRecommendation;
        private String managerComments;
        private String managerReviewedByName;
        private Instant managerReviewedAt;
        private String withdrawalReason;
        private Instant withdrawalRequestedAt;
        private String withdrawalReviewedByName;
        private Instant withdrawalReviewedAt;
        private String withdrawalDecisionRemarks;
        private UUID offboardingCaseId;
        private Instant createdAt;
        private List<ResignationHistoryDto> history;
        private List<ResignationRequestDto> previousResignations;
        private List<ResignationTimelineStepDto> timeline;
        private List<OffboardingDocumentDto> documents;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ResignationDashboardDto {
        private long totalRequests;
        private long pendingHrReview;
        private long underReview;
        private long clarificationRequested;
        private long accepted;
        private long declined;
        private long withdrawalRequested;
        private long withdrawn;
        private List<ResignationRequestDto> upcomingLastWorkingDays;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SubmitResignationRequest {
        @NotNull private LocalDate proposedLastWorkingDay;
        @NotBlank private String reason;
        @NotBlank private String detailedExplanation;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class AcceptResignationRequest {
        private LocalDate approvedLastWorkingDay;
        private String lwdChangeReason;
        private Integer noticePeriodDays;
        private String hrDecisionRemarks;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class DeclineResignationRequest {
        @NotBlank private String reason;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ClarificationRequest {
        @NotBlank private String remarks;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ManagerReviewRequest {
        @NotNull private ManagerRecommendation recommendation;
        private String comments;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class WithdrawalRequest {
        @NotBlank private String reason;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class WithdrawalDecisionRequest {
        private boolean approved;
        @NotBlank private String remarks;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class AmendLwdRequest {
        @NotNull private LocalDate newLastWorkingDay;
        @NotBlank private String reason;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class NoticePeriodAdjustmentRequest {
        private String action; // APPROVE_EARLY_RELEASE | EXTEND_LWD | WAIVE_NOTICE | RECORD_BUYOUT
        private LocalDate newLastWorkingDay;
        @DecimalMin(value = "0.00")
        private BigDecimal buyoutAmount;
        @NotBlank private String reason;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ExitInterviewDto {
        private UUID id;
        private UUID offboardingCaseId;
        private Instant scheduledAt;
        private Instant conductedAt;
        private UUID interviewerUserId;
        private String interviewerName;
        private String reasonForLeaving;
        private Integer satisfactionRating;
        private Boolean wouldRecommend;
        private String employeeFeedback;
        private String confidentialHrComments;
        private ExitInterviewStatus status;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveExitInterviewRequest {
        private Instant scheduledAt;
        private Instant conductedAt;
        private UUID interviewerUserId;
        private String reasonForLeaving;
        private Integer satisfactionRating;
        private Boolean wouldRecommend;
        private String employeeFeedback;
        private String confidentialHrComments;
        private ExitInterviewStatus status;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class SettlementRecoveryItemDto {
        private UUID recoveryId;
        private UUID assetId;
        private String assetCode;
        private String assetName;
        private String condition;
        private RecoveryReason reason;
        private BigDecimal originalAssetValue;
        private BigDecimal recoveryAmount;
        private RecoveryChargeStatus chargeStatus;
        private RecoveryPaymentStatus paymentStatus;
        private RecoveryMethod recoveryMethod;
        private boolean includedInSettlement;
        private String statusNote;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class FinalSettlementDto {
        private UUID id;
        private UUID offboardingCaseId;
        private UUID payrollRecordId;
        private BigDecimal outstandingSalary;
        private BigDecimal unpaidSalary;
        private BigDecimal leaveEncashment;
        private BigDecimal approvedReimbursements;
        private BigDecimal noticePeriodRecovery;
        private BigDecimal assetRecoveryCharges;
        private BigDecimal otherRecoveries;
        private BigDecimal applicableDeductions;
        private BigDecimal pendingUnverifiedCharges;
        private BigDecimal netFinalSettlement;
        private FinalSettlementStatus status;
        private String remarks;
        private String approvedByName;
        private Instant approvedAt;
        private String paidByName;
        private LocalDate paymentDate;
        private String transactionReference;
        private List<SettlementRecoveryItemDto> assetRecoveryBreakdown;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveFinalSettlementRequest {
        private UUID payrollRecordId;
        @DecimalMin(value = "0.00") private BigDecimal outstandingSalary;
        @DecimalMin(value = "0.00") private BigDecimal unpaidSalary;
        @DecimalMin(value = "0.00") private BigDecimal leaveEncashment;
        @DecimalMin(value = "0.00") private BigDecimal approvedReimbursements;
        @DecimalMin(value = "0.00") private BigDecimal noticePeriodRecovery;
        @DecimalMin(value = "0.00") private BigDecimal otherRecoveries;
        @DecimalMin(value = "0.00") private BigDecimal applicableDeductions;
        private String remarks;
        private boolean submitForApproval;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class PayFinalSettlementRequest {
        @NotNull private LocalDate paymentDate;
        @NotBlank private String transactionReference;
        private String remarks;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class OffboardingDocumentDto {
        private UUID id;
        private UUID offboardingCaseId;
        private UUID resignationRequestId;
        private ExitDocumentType documentType;
        private String title;
        private String description;
        private String category;
        private LocalDate uploadDate;
        private String filename;
        private String contentType;
        private Long fileSize;
        private boolean uploaded;
        private String generatedByName;
        private Instant generatedAt;
        private Instant replacedAt;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class OffboardingDashboardDto {
        private long totalUndergoing;
        private long pendingCases;
        private long completedCases;
        private long pendingAssetReturns;
        private long pendingDepartmentClearances;
        private long pendingFinanceClearances;
        private List<OffboardingCaseDto> approachingLastWorkingDay;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ChecklistTemplateItemDto {
        private UUID id;
        private OffboardingCategory category;
        private String title;
        private String description;
        private boolean mandatory;
        private boolean approvalRequired;
        private OffboardingDepartment assignedDepartment;
        private UUID defaultAssigneeUserId;
        private String defaultAssigneeName;
        private int dueDaysBeforeLwd;
        private int sortOrder;
        private boolean enabled;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveChecklistTemplateItemRequest {
        @NotNull private OffboardingCategory category;
        @NotBlank private String title;
        private String description;
        private boolean mandatory = true;
        private boolean approvalRequired = false;
        private OffboardingDepartment assignedDepartment = OffboardingDepartment.HR;
        private UUID defaultAssigneeUserId;
        private int dueDaysBeforeLwd = 0;
        private int sortOrder = 0;
        private boolean enabled = true;
    }
}
