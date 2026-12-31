package com.enterprise.platform.onboarding.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public class ConfigurableOnboardingDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingStageDto {
        private UUID id;
        private String code;
        private String name;
        private String description;
        private int sortOrder;
        private boolean active;
        private long taskCount;
        private UUID templateId;
    }

    @Data
    public static class OnboardingStageRequest {
        @NotBlank(message = "Stage name is required")
        private String name;
        private String code;
        private String description;
        private Integer sortOrder;
        private Boolean active;
        private UUID templateId;
    }

    @Data
    public static class ReorderIdsRequest {
        private List<UUID> orderedIds;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class StageTaskConfigDto {
        private UUID id;
        private UUID stageId;
        private String stageName;
        private String stageCode;
        private String title;
        private String description;
        private String assignedToType; // EMPLOYEE, HR, REPORTING_MANAGER, IT_ADMIN, OTHER
        private UUID assignedUserId;
        private String assignedUserName;
        private int dueDaysOffset;
        private boolean mandatory;
        private boolean requiresApproval;
        private boolean active;
        private int sortOrder;
        private UUID templateId;
        private String executionMode; // SEQUENTIAL, PARALLEL
        private UUID prerequisiteTaskId;
        private String prerequisiteTaskTitle;
        private String dueDateRule; // BEFORE_JOINING, ON_JOINING, AFTER_JOINING, CUSTOM
        private LocalDate customDueDate;
    }

    @Data
    public static class StageTaskConfigRequest {
        private UUID stageId;
        @NotBlank(message = "Task name is required")
        private String title;
        private String description;
        private String assignedToType;
        private UUID assignedUserId;
        private Integer dueDaysOffset;
        private Boolean mandatory;
        private Boolean requiresApproval;
        private Boolean active;
        private Integer sortOrder;
        private UUID templateId;
        private String executionMode;
        private UUID prerequisiteTaskId;
        private String dueDateRule;
        private LocalDate customDueDate;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class FormFieldConfigDto {
        private UUID id;
        private String sectionName;
        private String fieldKey;
        private String fieldLabel;
        private String fieldType; // TEXT, NUMBER, DATE, DROPDOWN, EMAIL, PHONE, FILE_UPLOAD, TEXTAREA
        private List<String> options;
        private String placeholder;
        private boolean mandatory;
        private boolean active;
        private UUID stageId;
        private String stageName;
        private String stageCode;
        private int sortOrder;
        private UUID templateId;
    }

    @Data
    public static class FormFieldConfigRequest {
        @NotBlank(message = "Section name is required")
        private String sectionName;
        private String fieldKey;
        @NotBlank(message = "Field label is required")
        private String fieldLabel;
        private String fieldType;
        private List<String> options;
        private String placeholder;
        private Boolean mandatory;
        private Boolean active;
        private UUID stageId;
        private Integer sortOrder;
        private UUID templateId;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class FormFieldResponseDto {
        private UUID fieldId;
        private String sectionName;
        private String fieldKey;
        private String fieldLabel;
        private String fieldType;
        private List<String> options;
        private String placeholder;
        private boolean mandatory;
        private UUID stageId;
        private String stageCode;
        private String value;
        private Instant updatedAt;
    }

    @Data
    public static class SaveFormResponsesRequest {
        private List<FieldValueItem> responses;

        @Data
        public static class FieldValueItem {
            @NotBlank
            private String fieldKey;
            private String value;
        }
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CentralizedOnboardingSummary {
        private long totalOnboarding;
        private long notStarted;
        private long inProgress;
        private long pendingEmployeeAction;
        private long pendingHrAction;
        private long completed;
        private List<CentralizedOnboardingRow> records;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CentralizedOnboardingRow {
        private UUID onboardingId;
        private String fullName;
        private String email;
        private String employeeId;
        private String designation;
        private UUID departmentId;
        private String departmentName;
        private LocalDate joiningDate;
        private UUID currentStageId;
        private String currentStageName;
        private String currentStageCode;
        private int completionPercentage;
        private long pendingTasksCount;
        private long completedTasksCount;
        private int completedRequirementsCount;
        private int totalRequirementsCount;
        private List<String> pendingRequirements;
        private String responsiblePerson; // Employee, HR, Manager, Completed
        private String status; // NOT_STARTED, IN_PROGRESS, COMPLETED, ON_HOLD, CANCELLED
        private String activationStatus;
        private UUID reportingManagerId;
        private String reportingManagerName;
        private String recruitmentStatus;
        private String accountStatus;
        private String employmentStatus;
        private String probationStatus;
        private boolean readyToStart;
        private UUID templateId;
        private String templateName;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class StageProgressDto {
        private UUID stageId;
        private String stageCode;
        private String stageName;
        private int sortOrder;
        private String status; // PENDING, IN_PROGRESS, COMPLETED, REOPENED
        private Instant startedAt;
        private Instant completedAt;
        private Instant reopenedAt;
        private String reopenedByName;
        private String reopenReason;
        private long totalTasks;
        private long completedTasks;
        private long mandatoryPendingTasks;
        private long pendingMandatoryDocs;
    }

    @Data
    public static class ReopenStageRequest {
        @NotBlank(message = "Reopen reason is required")
        private String reason;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingTemplateConfigDto {
        private UUID id;
        private String name;
        private String description;
        private String employmentType;
        private UUID departmentId;
        private String departmentName;
        private String designation;
        private boolean defaultTemplate;
        private boolean active;
        private long stageCount;
        private long taskCount;
    }

    @Data
    public static class OnboardingTemplateConfigRequest {
        @NotBlank(message = "Template name is required")
        private String name;
        private String description;
        private String employmentType;
        private UUID departmentId;
        private String designation;
        private Boolean defaultTemplate;
        private Boolean active;
    }

    @Data
    public static class UpdateBusinessStatusesRequest {
        private String recruitmentStatus;
        private String accountStatus;
        private String onboardingStatus;
        private String employmentStatus;
        private String probationStatus;
        private Boolean readyToStart;
        private String readinessNotes;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReminderRunResult {
        private int approachingSent;
        private int overdueSent;
    }
}
