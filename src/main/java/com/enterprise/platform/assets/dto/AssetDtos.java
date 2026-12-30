package com.enterprise.platform.assets.dto;

import com.enterprise.platform.assets.model.AssetEnums.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AssetDtos {
    private AssetDtos() {}

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AssetCategoryDto {
        private UUID id;
        private String name;
        private String code;
        private boolean systemDefault;
        private long assetCount;
        private Instant createdAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveAssetCategoryRequest {
        @NotBlank(message = "Category name is required")
        @jakarta.validation.constraints.Size(max = 100)
        private String name;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class CategoryAvailabilityDto {
        private String category;
        private long total;
        private long reserved;
        private long allocated;
        private long available;
        private long maintenance;
        private long damaged;
        private long missing;
        private long retired;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AssetDashboardDto {
        private long totalAssets;
        private long reservedAssets;
        private long allocatedAssets;
        private long availableAssets;
        private long underMaintenanceAssets;
        private long damagedAssets;
        private long missingAssets;
        private long retiredAssets;
        private List<CategoryAvailabilityDto> categoryBreakdown;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AssetDto {
        private UUID id;
        private String assetCode;
        private String name;
        private String category;
        private String brand;
        private String model;
        private String serialNumber;
        private LocalDate purchaseDate;
        private BigDecimal purchaseCost;
        private LocalDate warrantyExpiryDate;
        private String vendor;
        private AssetCondition condition;
        private AssetStatus status;
        private String description;
        private String invoiceFilename;
        private boolean hasInvoice;
        private UUID currentAllocationId;
        private UUID allocatedToMembershipId;
        private UUID allocatedToOnboardingId;
        private String allocatedToName;
        private String allocatedToEmployeeId;
        private String allocatedToDepartment;
        private LocalDate allocationDate;
        private Instant createdAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveAssetRequest {
        @NotBlank private String name;
        @NotBlank private String category;
        private String brand;
        private String model;
        private String serialNumber;
        private LocalDate purchaseDate;
        private BigDecimal purchaseCost;
        private LocalDate warrantyExpiryDate;
        private String vendor;
        private AssetCondition condition;
        private AssetStatus status;
        private String description;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AssetAllocationDto {
        private UUID id;
        private UUID assetId;
        private String assetCode;
        private String assetName;
        private String assetCategory;
        private String assetBrand;
        private String assetModel;
        private String serialNumber;
        private UUID membershipId;
        private UUID onboardingId;
        private String employeeName;
        private String employeeId;
        private String departmentName;
        private LocalDate allocationDate;
        private LocalDate expectedReturnDate;
        private LocalDate actualReturnDate;
        private AllocationStatus status;
        private AssetCondition conditionAtAllocation;
        private AssetCondition conditionAtReturn;
        private String allocationNotes;
        private String returnNotes;
        private AssetCondition assetCondition;
        private Instant returnRequestedAt;
        private AssetCondition returnRequestCondition;
        private String returnRequestNotes;
        private String allocatedByName;
        private Instant createdAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class RequestAssetReturnRequest {
        private AssetCondition conditionAtReturn;
        private String returnNotes;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class AllocateAssetRequest {
        @NotNull private UUID assetId;
        @NotNull private UUID membershipId;
        private LocalDate allocationDate;
        private LocalDate expectedReturnDate;
        private AssetCondition conditionAtAllocation;
        private String allocationNotes;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ReturnAssetRequest {
        private LocalDate returnDate;
        private AssetCondition conditionAtReturn;
        private Boolean requiresMaintenance;
        private String returnNotes;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class TransferAssetRequest {
        @NotNull private UUID targetMembershipId;
        private LocalDate transferDate;
        private LocalDate expectedReturnDate;
        private AssetCondition conditionAtTransfer;
        private String notes;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class MaintenanceDocumentDto {
        private UUID id;
        private UUID maintenanceId;
        private MaintenanceDocumentType documentType;
        private String title;
        private String filename;
        private String contentType;
        private Long fileSize;
        private String uploadedByName;
        private Instant createdAt;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AssetMaintenanceDto {
        private UUID id;
        private UUID assetId;
        private String assetCode;
        private String assetName;
        private String assetCategory;
        private UUID damageId;
        private String issueDescription;
        private MaintenanceType maintenanceType;
        private String vendor;
        private String vendorContact;
        private BigDecimal cost;
        private BigDecimal finalCost;
        private LocalDate reportedDate;
        private LocalDate expectedCompletionDate;
        private LocalDate completedDate;
        private MaintenanceStatus status;
        private String resolutionNotes;
        private String reportedByName;
        private Instant createdAt;
        private List<MaintenanceDocumentDto> documents;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveMaintenanceRequest {
        @NotNull private UUID assetId;
        private AssetCategory assetCategory;
        @NotBlank private String issueDescription;
        private MaintenanceType maintenanceType;
        private String vendor;
        private String vendorContact;
        private BigDecimal cost;
        private LocalDate reportedDate;
        private LocalDate expectedCompletionDate;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ResolveMaintenanceRequest {
        @NotNull private MaintenanceStatus status;
        private AssetCondition resultingCondition;
        private BigDecimal finalCost;
        private String resolutionNotes;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class EmployeeAssetItemDto {
        private UUID allocationId;
        private UUID assetId;
        private String assetCode;
        private String assetName;
        private String category;
        private LocalDate allocationDate;
        private LocalDate actualReturnDate;
        private AssetCondition conditionAtAllocation;
        private AssetCondition assetCondition;
        private AllocationStatus allocationStatus;
        private AssetStatus assetStatus;
        private String allocationNotes;
        private String returnNotes;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class EmployeeAssetGroupDto {
        private UUID membershipId;
        private UUID onboardingId;
        private String employeeName;
        private String employeeId;
        private UUID departmentId;
        private String departmentName;
        private int totalAssets;
        private int activeCount;
        private int returnedCount;
        private int damagedCount;
        private int underRepairCount;
        private int missingCount;
        private List<EmployeeAssetItemDto> assets;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AssetDamageDto {
        private UUID id;
        private String damageCode;
        private UUID assetId;
        private String assetCode;
        private String assetName;
        private String assetCategory;
        private BigDecimal assetPurchaseCost;
        private UUID allocationId;
        private UUID membershipId;
        private String employeeName;
        private String employeeId;
        private UUID offboardingCaseId;
        private String damageDescription;
        private LocalDate inspectionDate;
        private DamageSeverity severity;
        private DamageStatus status;
        private boolean employeeLiable;
        private BigDecimal estimatedRecoveryAmount;
        private BigDecimal approvedRecoveryAmount;
        private DamageRecoveryStatus recoveryStatus;
        private String recoveryPaymentMethod;
        private String recoveryPaymentRef;
        private Instant recoveryPaidAt;
        private String liabilityNotes;
        private String evidenceFilename;
        private String reportedByName;
        private String reviewedByName;
        private Instant reviewedAt;
        private Instant createdAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ReportDamageRequest {
        @NotNull private UUID assetId;
        private UUID allocationId;
        private UUID membershipId;
        @NotBlank private String damageDescription;
        private LocalDate inspectionDate;
        private DamageSeverity severity;
        private Boolean employeeLiable;
        private BigDecimal estimatedRecoveryAmount;
        private String liabilityNotes;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class AssessDamageRequest {
        @NotNull private DamageStatus status;
        private Boolean employeeLiable;
        private BigDecimal estimatedRecoveryAmount;
        private BigDecimal approvedRecoveryAmount;
        private String liabilityNotes;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class PayDamageRecoveryRequest {
        @NotBlank private String paymentMethod;
        @NotBlank private String paymentReference;
        private String notes;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SendForRepairRequest {
        @NotBlank private String vendor;
        private String vendorContact;
        @NotBlank private String repairDescription;
        private BigDecimal estimatedCost;
        private LocalDate expectedCompletionDate;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class AssetHistoryDto {
        private UUID id;
        private UUID assetId;
        private String assetCode;
        private String assetName;
        private String employeeName;
        private String action;
        private String details;
        private String actorName;
        private Instant createdAt;
    }
}
