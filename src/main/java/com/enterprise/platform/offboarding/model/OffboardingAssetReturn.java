package com.enterprise.platform.offboarding.model;

import com.enterprise.platform.assets.model.Asset;
import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.assets.model.AssetEnums.AssetCondition;
import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.offboarding.model.OffboardingEnums.AssetInspectionStatus;
import com.enterprise.platform.offboarding.model.OffboardingEnums.AssetReturnStatus;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
    name = "offboarding_asset_returns",
    uniqueConstraints = @UniqueConstraint(name = "uk_ob_ar_case_alloc", columnNames = {"offboarding_case_id", "allocation_id"})
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OffboardingAssetReturn extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "offboarding_case_id", nullable = false)
    private OffboardingCase offboardingCase;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "allocation_id", nullable = false)
    private AssetAllocation allocation;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @Enumerated(EnumType.STRING)
    @Column(name = "return_status", nullable = false, length = 40)
    @Builder.Default
    private AssetReturnStatus returnStatus = AssetReturnStatus.PENDING;

    @Column(name = "return_date")
    private LocalDate returnDate;

    @Column(name = "remarks", columnDefinition = "TEXT")
    private String remarks;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "confirmed_by")
    private User confirmedBy;

    @Column(name = "confirmed_at")
    private Instant confirmedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "condition_at_allocation", length = 40)
    private AssetCondition conditionAtAllocation;

    @Enumerated(EnumType.STRING)
    @Column(name = "inspection_status", nullable = false, length = 40)
    @Builder.Default
    private AssetInspectionStatus inspectionStatus = AssetInspectionStatus.PENDING;

    @Enumerated(EnumType.STRING)
    @Column(name = "inspected_condition", length = 40)
    private AssetCondition inspectedCondition;

    @Column(name = "inspection_notes", columnDefinition = "TEXT")
    private String inspectionNotes;

    @Column(name = "damage_description", columnDefinition = "TEXT")
    private String damageDescription;

    @Column(name = "estimated_repair_cost", precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal estimatedRepairCost = BigDecimal.ZERO;

    @Column(name = "employee_handover_notes", columnDefinition = "TEXT")
    private String employeeHandoverNotes;

    @Column(name = "employee_submitted_at")
    private Instant employeeSubmittedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "inspected_by")
    private User inspectedBy;

    @Column(name = "inspected_at")
    private Instant inspectedAt;

    @Column(name = "evidence_filename", length = 255)
    private String evidenceFilename;

    @Column(name = "evidence_content_type", length = 150)
    private String evidenceContentType;

    @Column(name = "evidence_data")
    private byte[] evidenceData;
}
