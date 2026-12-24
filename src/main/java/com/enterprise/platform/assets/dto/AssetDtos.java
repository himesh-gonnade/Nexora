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
    public static class AssetMaintenanceDto {
        private UUID id;
        private UUID assetId;
        private String assetCode;
        private String assetName;
        private String assetCategory;
        private String issueDescription;
        private MaintenanceType maintenanceType;
        private String vendor;
        private BigDecimal cost;
        private LocalDate reportedDate;
        private LocalDate completedDate;
        private MaintenanceStatus status;
        private String resolutionNotes;
        private String reportedByName;
        private Instant createdAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SaveMaintenanceRequest {
        @NotNull private UUID assetId;
        private AssetCategory assetCategory;
        @NotBlank private String issueDescription;
        private MaintenanceType maintenanceType;
        private String vendor;
        private BigDecimal cost;
        private LocalDate reportedDate;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ResolveMaintenanceRequest {
        @NotNull private MaintenanceStatus status;
        private AssetCondition resultingCondition;
        private BigDecimal finalCost;
        private String resolutionNotes;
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
