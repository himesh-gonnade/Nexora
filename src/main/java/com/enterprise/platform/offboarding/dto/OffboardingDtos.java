package com.enterprise.platform.offboarding.dto;

import com.enterprise.platform.offboarding.model.OffboardingEnums.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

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
        private AssetReturnStatus returnStatus;
        private LocalDate returnDate;
        private String remarks;
        private String confirmedByName;
        private Instant confirmedAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class UpdateAssetReturnRequest {
        @NotNull private AssetReturnStatus returnStatus;
        private LocalDate returnDate;
        private String remarks;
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
        private int completionPercentage;
        private int totalAssets;
        private int pendingAssets;
        private boolean readyForCompletion;
        private List<OffboardingTaskDto> tasks;
        private List<OffboardingAssetReturnDto> assetReturns;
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
