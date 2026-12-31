package com.enterprise.platform.onboarding.dto;

import com.enterprise.platform.company.dto.CompanyAdminDtos.CompanyUserResponse;
import com.enterprise.platform.company.dto.CompanyAdminDtos.DepartmentResponse;
import com.enterprise.platform.hiring.EmploymentType;
import com.enterprise.platform.modulemanagement.dto.ModuleDtos.CompanyModuleResponse;
import com.enterprise.platform.onboarding.*;
import com.enterprise.platform.onboarding.dto.ConfigurableOnboardingDtos.OnboardingStageDto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public class OnboardingDtos {

    // =========================================================================
    // Dashboard & Reports
    // =========================================================================

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingDashboardResponse {
        private long totalInOnboarding;
        private long notStarted;
        private long inProgress;
        private long completed;
        private long onHold;
        private long cancelled;
        private long delayedOnboarding;
        private long upcomingJoiningDates;
        private long pendingHrApprovals;
        private long pendingDocuments;
        private long overdueTasks;
        private long totalTasks;
        private long completedTasks;
        private List<UpcomingJoiningDto> upcomingJoinings;
        private List<DepartmentProgressDto> departmentProgress;
        private List<ActivityLogDto> recentActivities;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UpcomingJoiningDto {
        private UUID onboardingId;
        private String candidateName;
        private String positionTitle;
        private String departmentName;
        private LocalDate startDate;
        private OnboardingStatus status;
        private boolean joiningConfirmed;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DepartmentProgressDto {
        private String departmentName;
        private long totalHires;
        private long completedHires;
        private long inProgressHires;
        private int averageProgressPercent;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ActivityLogDto {
        private UUID id;
        private UUID onboardingId;
        private String actorEmail;
        private String action;
        private String entityType;
        private String entityId;
        private String details;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingReportsResponse {
        private long totalOnboardings;
        private long completedOnboardings;
        private long activatedEmployees;
        private double averageCompletionDays;
        private Map<String, Long> statusBreakdown;
        private Map<String, Long> documentStatusBreakdown;
        private Map<String, Long> taskStatusBreakdown;
        private long overdueTaskCount;
        private long itProvisionedCount;
        private long itPendingCount;
        private List<DepartmentProgressDto> departmentReports;
        private List<OnboardingRecordResponse> employeeReports;
    }

    // =========================================================================
    // New Hires & Onboarding Records
    // =========================================================================

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingTaskResponse {
        private UUID id;
        private UUID onboardingId;
        private String candidateName;
        private String title;
        private String description;
        private OnboardingTaskStatus status;
        private LocalDate dueDate;
        private Instant completedAt;
        private OnboardingDepartment assignedDepartment;
        private UUID assignedToUserId;
        private String assignedToName;
        private TaskPriority priority;
        private OnboardingLifecycleStage stage;
        private boolean approvalRequired;
        private UUID approvedBy;
        private String approvedByName;
        private Instant approvedAt;
        private UUID dependsOnTaskId;
        private String dependsOnTaskTitle;
        private String attachmentName;
        private String comments;
        private boolean overdue;
        private boolean requiresManagerApproval;
        private Boolean managerApproved;
        private Instant managerApprovedAt;
        private String managerApprovalNotes;
        private UUID stageId;
        private String stageCode;
        private String stageName;
        private String assignedToType;
        private boolean mandatory;
        private int sortOrder;
        private String remarks;
        private String executionMode;
        private String dueDateRule;
        private boolean blockedByPrerequisite;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingRecordResponse {
        private UUID id;
        private UUID companyId;
        private UUID candidateUserId;
        private String candidateName;
        private String candidateEmail;
        private String candidatePhone;
        private UUID applicationId;
        private UUID offerId;
        private String positionTitle;
        private UUID departmentId;
        private String departmentName;
        private UUID templateId;
        private String templateName;
        private UUID coordinatorUserId;
        private String coordinatorName;
        private UUID reportingManagerId;
        private String reportingManagerName;
        private String offeredCtc;
        private String recruitmentSource;
        private LocalDate startDate;
        private OnboardingStatus status;
        private OnboardingLifecycleStage lifecycleStage;
        private EmployeeActivationStatus activationStatus;
        private Instant activatedAt;
        private UUID activatedMembershipId;
        private UUID employeeUserId;
        private String employeeId;
        private String officialEmail;
        private String recruitmentStatus;
        private String accountStatus;
        private String employmentStatus;
        private String probationStatus;
        private boolean readyToStart;
        private Instant readinessUpdatedAt;
        private String readinessNotes;
        private boolean joiningConfirmed;
        private Instant joiningConfirmedAt;
        private String holdReason;
        private String cancellationReason;
        private int progressPercent;
        private long completedTaskCount;
        private long totalTaskCount;
        private int completedRequirementCount;
        private int totalRequirementCount;
        private List<String> pendingRequirements;
        private UUID currentStageId;
        private String currentStageCode;
        private String currentStageName;
        private List<ConfigurableOnboardingDtos.StageProgressDto> stageProgress;
        private List<OnboardingTaskResponse> tasks;
        private Instant createdAt;
        private Instant completedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ManagerTeamMemberDto {
        private UUID membershipId;
        private UUID employeeUserId;
        private String employeeId;
        private String fullName;
        private String officialEmail;
        private String designation;
        private String departmentName;
        private LocalDate joiningDate;
        private String accountActivationStatus;
        private String employmentStatus;
        private UUID onboardingId;
        private OnboardingStatus onboardingStatus;
        private int completionPercentage;
        private long pendingTasksCount;
        private long completedTasksCount;
        private long pendingApprovalsCount;
    }

    @Data
    public static class ManagerApprovalDecisionRequest {
        private boolean approved;
        private String notes;
    }

    @Data
    public static class UpdateOnboardingHireRequest {
        private LocalDate startDate;
        private UUID departmentId;
        private UUID templateId;
        private UUID coordinatorUserId;
        private UUID reportingManagerId;
        private OnboardingStatus status;
        private OnboardingLifecycleStage lifecycleStage;
        private String reason;
        private Boolean joiningConfirmed;
    }

    @Data
    public static class CreateOnboardingFromOfferRequest {
        @NotNull(message = "Offer ID is required")
        private UUID offerId;
        private UUID templateId;
        private UUID coordinatorUserId;
        private UUID reportingManagerId;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EmployeeOnboardingProfileDto {
        private UUID id;
        private UUID onboardingId;
        private String phone;
        private String personalEmail;
        private LocalDate dateOfBirth;
        private String address;
        private String emergencyContactName;
        private String emergencyContactPhone;
        private String bloodGroup;
    }

    @Data
    public static class UpdateEmployeeProfileRequest {
        private String phone;
        private String personalEmail;
        private LocalDate dateOfBirth;
        private String address;
        private String emergencyContactName;
        private String emergencyContactPhone;
        private String bloodGroup;
    }

    // =========================================================================
    // Tasks & Templates
    // =========================================================================

    @Data
    public static class CreateOnboardingTaskRequest {
        @NotBlank(message = "Task title is required")
        private String title;
        private String description;
        private LocalDate dueDate;
        private OnboardingDepartment assignedDepartment;
        private UUID assignedToUserId;
        private TaskPriority priority;
        private OnboardingLifecycleStage stage;
        private boolean approvalRequired;
        private UUID dependsOnTaskId;
        private String comments;
        private UUID stageId;
        private String assignedToType;
        private Boolean mandatory;
        private String remarks;
        private String executionMode;
        private String dueDateRule;
    }

    @Data
    public static class UpdateOnboardingTaskRequest {
        private String title;
        private String description;
        private LocalDate dueDate;
        private OnboardingDepartment assignedDepartment;
        private UUID assignedToUserId;
        private TaskPriority priority;
        private OnboardingLifecycleStage stage;
        private OnboardingTaskStatus status;
        private Boolean approvalRequired;
        private UUID dependsOnTaskId;
        private String comments;
        private UUID stageId;
        private String assignedToType;
        private Boolean mandatory;
        private String remarks;
        private String executionMode;
        private String dueDateRule;
    }

    @Data
    public static class UpdateOnboardingTaskStatusRequest {
        @NotNull(message = "Status is required")
        private OnboardingTaskStatus status;
        private String comments;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingTemplateTaskDto {
        private UUID id;
        private String title;
        private String description;
        private OnboardingDepartment assignedDepartment;
        private String defaultOwnerRole;
        private TaskPriority priority;
        private int dueDaysOffset;
        private boolean approvalRequired;
        private Integer dependencyOrder;
        private OnboardingLifecycleStage stage;
        private String conditionExpression;
        private int sortOrder;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingTemplateDto {
        private UUID id;
        private String name;
        private String description;
        private UUID departmentId;
        private String departmentName;
        private String designation;
        private EmploymentType employmentType;
        private boolean defaultTemplate;
        private boolean active;
        private List<OnboardingTemplateTaskDto> tasks;
        private Instant createdAt;
    }

    @Data
    public static class CreateTemplateTaskRequest {
        @NotBlank(message = "Task title is required")
        private String title;
        private String description;
        private OnboardingDepartment assignedDepartment;
        private String defaultOwnerRole;
        private TaskPriority priority;
        private int dueDaysOffset;
        private boolean approvalRequired;
        private Integer dependencyOrder;
        private OnboardingLifecycleStage stage;
        private String conditionExpression;
        private int sortOrder;
    }

    @Data
    public static class CreateTemplateRequest {
        @NotBlank(message = "Template name is required")
        private String name;
        private String description;
        private UUID departmentId;
        private String designation;
        private EmploymentType employmentType;
        private boolean defaultTemplate;
        private List<CreateTemplateTaskRequest> tasks;
    }

    // =========================================================================
    // Document Verification
    // =========================================================================

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DocumentConfigDto {
        private UUID id;
        private String category;
        private String documentName;
        private String description;
        private boolean mandatory;
        private boolean verificationRequired;
        private boolean active;
        private UUID stageId;
        private String stageCode;
        private String stageName;
        private String uploadedByRole;
        private int sortOrder;
        private UUID templateId;
    }

    @Data
    public static class CreateDocumentConfigRequest {
        @NotBlank(message = "Category is required")
        private String category;
        @NotBlank(message = "Document name is required")
        private String documentName;
        private String description;
        private boolean mandatory = true;
        private boolean verificationRequired = true;
        private Boolean active;
        private UUID stageId;
        private String uploadedByRole;
        private Integer sortOrder;
        private UUID templateId;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingDocumentDto {
        private UUID id;
        private UUID onboardingId;
        private String candidateName;
        private UUID configId;
        private String category;
        private String documentName;
        private String fileName;
        private String contentType;
        private Long fileSizeBytes;
        private boolean hasFile;
        private OnboardingDocumentStatus status;
        private String rejectionReason;
        private UUID uploadedBy;
        private String uploadedByName;
        private Instant uploadedAt;
        private UUID verifiedBy;
        private String verifiedByName;
        private Instant verifiedAt;
        private int versionNumber;
        private UUID stageId;
        private String stageCode;
        private String stageName;
        private String remarks;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DocumentVerificationLogDto {
        private UUID id;
        private UUID documentId;
        private String action;
        private String remarks;
        private UUID actedBy;
        private String actedByName;
        private Instant actedAt;
    }

    @Data
    public static class DocumentReviewRequest {
        @NotNull(message = "Decision status is required")
        private OnboardingDocumentStatus status;
        private String remarks;
    }

    // =========================================================================
    // Agreements & E-Signatures
    // =========================================================================

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AgreementDto {
        private UUID id;
        private String title;
        private AgreementType agreementType;
        private String version;
        private String contentText;
        private String fileName;
        private boolean hasFile;
        private boolean mandatory;
        private boolean active;
        private Integer expiryDays;
        private Instant createdAt;
    }

    @Data
    public static class CreateAgreementRequest {
        @NotBlank(message = "Title is required")
        private String title;
        @NotNull(message = "Agreement type is required")
        private AgreementType agreementType;
        private String version;
        private String contentText;
        private boolean mandatory = true;
        private Integer expiryDays;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AgreementSignatureDto {
        private UUID id;
        private UUID onboardingId;
        private String candidateName;
        private UUID agreementId;
        private String agreementTitle;
        private AgreementType agreementType;
        private String agreementVersion;
        private String agreementContentText;
        private AgreementSignatureStatus status;
        private String providerName;
        private String externalEnvelopeId;
        private String providerStatus;
        private String signedByName;
        private Instant signedAt;
        private Instant expiresAt;
        private String signedFileName;
        private boolean hasSignedFile;
        private int versionNumber;
    }

    @Data
    public static class AssignAgreementRequest {
        @NotNull(message = "Agreement ID is required")
        private UUID agreementId;
        private String providerName;
    }

    @Data
    public static class ESignatureRequest {
        private String signerIpOrNote;
        private String signatureMetadata;
        private String externalEnvelopeId;
    }

    // =========================================================================
    // IT & Asset Allocation
    // =========================================================================

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ITProvisioningDto {
        private UUID id;
        private UUID onboardingId;
        private String candidateName;
        private String corporateEmail;
        private String emailStatus;
        private String ssoAccountId;
        private String ssoStatus;
        private String applicationAccess;
        private String idCardNumber;
        private String idCardStatus;
        private String softwareLicenses;
        private String notes;
        private String provisionedByName;
        private Instant provisionedAt;
    }

    @Data
    public static class UpdateITProvisioningRequest {
        private String corporateEmail;
        private String emailStatus;
        private String ssoAccountId;
        private String ssoStatus;
        private String applicationAccess;
        private String idCardNumber;
        private String idCardStatus;
        private String softwareLicenses;
        private String notes;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AssetAllocationDto {
        private UUID id;
        private UUID onboardingId;
        private String candidateName;
        private String employeeIdCode;
        private String departmentName;
        private String assetType;
        private String assetTag;
        private String assetName;
        private String assetBrand;
        private String assetModel;
        private UUID externalAssetId;
        private UUID assetAllocationId;
        private String serialNumber;
        private AssetAllocationStatus status;
        private String assetInventoryStatus;
        private String allocatedByName;
        private Instant allocatedAt;
        private LocalDate allocationDate;
        private LocalDate expectedReturnDate;
        private LocalDate returnDate;
        private Instant acknowledgedAt;
        private String notes;
    }

    @Data
    public static class CreateAssetAllocationRequest {
        private UUID assetId;
        private String assetType;
        private String assetName;
        private String assetTag;
        private UUID externalAssetId;
        private String serialNumber;
        private Boolean reserve;
        private LocalDate allocationDate;
        private LocalDate expectedReturnDate;
        private String notes;
    }

    @Data
    public static class UpdateAssetStatusRequest {
        @NotNull(message = "Status is required")
        private AssetAllocationStatus status;
        private String assetTag;
        private String serialNumber;
        private com.enterprise.platform.assets.model.AssetEnums.AssetCondition conditionAtReturn;
        private Boolean requiresMaintenance;
        private LocalDate returnDate;
        private String notes;
    }

    // =========================================================================
    // Payroll & Bank Setup
    // =========================================================================

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PayrollOnboardingDto {
        private UUID id;
        private UUID onboardingId;
        private String candidateName;
        private String offeredCtc;
        private String bankName;
        private String accountHolderName;
        private String accountNumberMasked;
        private String ifscOrRoutingCode;
        private String branchName;
        private String changeRequestStatus;
        private boolean lockedForEmployee;
        private boolean canEmployeeEdit;
        private String panNumber;
        private String pfUanNumber;
        private String taxRegime;
        private String taxDeclarations;
        private boolean salaryStructureConfirmed;
        private PayrollSetupStatus status;
        private String rejectionReason;
        private String verifiedByName;
        private Instant verifiedAt;
    }

    @Data
    public static class UpdatePayrollRequest {
        private String bankName;
        private String accountHolderName;
        private String accountNumber;
        private String confirmAccountNumber;
        private String ifscOrRoutingCode;
        private String branchName;
        private String panNumber;
        private String pfUanNumber;
        private String taxRegime;
        private String taxDeclarations;
        private Boolean salaryStructureConfirmed;
    }

    @Data
    public static class ReviewPayrollRequest {
        @NotNull(message = "Status is required")
        private PayrollSetupStatus status;
        private String rejectionReason;
    }

    @Data
    public static class CreateBankChangeRequest {
        @NotBlank(message = "Reason for bank details modification is required")
        private String reason;
    }

    @Data
    public static class ReviewBankChangeRequest {
        @NotBlank(message = "Decision is required")
        private String status; // APPROVED or REJECTED
        private String remarks;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BankChangeRequestDto {
        private UUID id;
        private UUID onboardingId;
        private String requestedByName;
        private String reason;
        private String status;
        private String reviewedByName;
        private Instant reviewedAt;
        private String reviewRemarks;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BankVerificationHistoryDto {
        private UUID id;
        private UUID onboardingId;
        private String action;
        private String status;
        private String bankName;
        private String accountHolderName;
        private String accountNumberMasked;
        private String ifscOrRoutingCode;
        private String branchName;
        private String actorName;
        private String remarks;
        private Instant createdAt;
    }

    // =========================================================================
    // Orientation & Training
    // =========================================================================

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OrientationTemplateDto {
        private UUID id;
        private String name;
        private String description;
        private int defaultDurationMinutes;
        private String agenda;
        private String materialsInfo;
        private boolean active;
    }

    @Data
    public static class CreateOrientationTemplateRequest {
        @NotBlank(message = "Template name is required")
        private String name;
        private String description;
        private int defaultDurationMinutes = 60;
        private String agenda;
        private String materialsInfo;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OrientationSessionDto {
        private UUID id;
        private UUID onboardingId;
        private String candidateName;
        private UUID templateId;
        private OrientationSessionType sessionType;
        private String title;
        private String description;
        private UUID coordinatorUserId;
        private String coordinatorName;
        private Instant scheduledAt;
        private int durationMinutes;
        private String meetingLink;
        private String location;
        private String materialsUrl;
        private OrientationSessionStatus status;
        private AttendanceStatus attendanceStatus;
        private String feedback;
        private Integer feedbackRating;
    }

    @Data
    public static class CreateOrientationSessionRequest {
        @NotNull(message = "Onboarding ID is required")
        private UUID onboardingId;
        private UUID templateId;
        @NotNull(message = "Session type is required")
        private OrientationSessionType sessionType;
        @NotBlank(message = "Title is required")
        private String title;
        private String description;
        private UUID coordinatorUserId;
        private Instant scheduledAt;
        private int durationMinutes = 60;
        private String meetingLink;
        private String location;
        private String materialsUrl;
    }

    @Data
    public static class UpdateOrientationSessionRequest {
        private OrientationSessionStatus status;
        private AttendanceStatus attendanceStatus;
        private Instant scheduledAt;
        private String meetingLink;
        private String location;
        private String feedback;
        private Integer feedbackRating;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TrainingAssignmentDto {
        private UUID id;
        private UUID onboardingId;
        private String candidateName;
        private String title;
        private String description;
        private String materialUrl;
        private LocalDate dueDate;
        private String status;
        private Instant completedAt;
    }

    @Data
    public static class CreateTrainingAssignmentRequest {
        @NotNull(message = "Onboarding ID is required")
        private UUID onboardingId;
        @NotBlank(message = "Title is required")
        private String title;
        private String description;
        private String materialUrl;
        private LocalDate dueDate;
    }

    // =========================================================================
    // Settings & Notifications
    // =========================================================================

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingSettingsDto {
        private UUID id;
        private boolean autoStartOnOfferAccept;
        private boolean allowActivationWithNonCriticalTasks;
        private int defaultDueDaysOffset;
        private boolean emailNotificationsEnabled;
        private boolean inAppNotificationsEnabled;
        private boolean taskAssignmentAlerts;
        private boolean dueDateReminders;
        private boolean overdueNotifications;
        private int reminderDaysBeforeDue;
        private UUID defaultHrOwnerId;
        private UUID defaultItOwnerId;
        private UUID defaultFinanceOwnerId;
        private String eSignatureProvider;
    }

    @Data
    public static class UpdateOnboardingSettingsRequest {
        private boolean autoStartOnOfferAccept;
        private boolean allowActivationWithNonCriticalTasks;
        private int defaultDueDaysOffset;
        private boolean emailNotificationsEnabled;
        private boolean inAppNotificationsEnabled;
        private boolean taskAssignmentAlerts;
        private boolean dueDateReminders;
        private boolean overdueNotifications;
        private int reminderDaysBeforeDue;
        private UUID defaultHrOwnerId;
        private UUID defaultItOwnerId;
        private UUID defaultFinanceOwnerId;
        private String eSignatureProvider;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingNotificationDto {
        private UUID id;
        private UUID onboardingId;
        private String title;
        private String message;
        private String notificationType;
        private boolean read;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SelfServiceOnboardingResponse {
        private OnboardingRecordResponse record;
        private EmployeeOnboardingProfileDto profile;
        private List<OnboardingTaskResponse> tasks;
        private List<OnboardingDocumentDto> documents;
        private List<AgreementSignatureDto> agreements;
        private ITProvisioningDto itProvisioning;
        private List<AssetAllocationDto> assets;
        private PayrollOnboardingDto payroll;
        private List<OrientationSessionDto> orientationSessions;
        private List<TrainingAssignmentDto> trainings;
        private List<OnboardingNotificationDto> notifications;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingWorkspaceDto {
        private OnboardingRecordResponse record;
        private List<CompanyModuleResponse> enabledModules;
        private List<OnboardingStageDto> stages;
        private List<OnboardingDocumentDto> documents;
        private List<AgreementDto> agreements;
        private List<AgreementSignatureDto> signatures;
        private ITProvisioningDto itProvisioning;
        private List<AssetAllocationDto> assets;
        private PayrollOnboardingDto payroll;
        private List<BankChangeRequestDto> bankChangeRequests;
        private List<BankVerificationHistoryDto> bankVerificationHistory;
        private List<OrientationSessionDto> orientationSessions;
        private List<TrainingAssignmentDto> trainings;
        private List<ActivityLogDto> history;
        private List<DepartmentResponse> departments;
        private List<CompanyUserResponse> companyUsers;
        private List<OnboardingTemplateDto> templates;
    }
}
