package com.enterprise.platform.offboarding.model;

import com.enterprise.platform.assets.model.Asset;
import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.assets.model.AssetEnums.AssetCondition;
import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.offboarding.model.OffboardingEnums.AssetInspectionStatus;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "offboarding_asset_inspections")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OffboardingAssetInspection extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "offboarding_case_id", nullable = false)
    private OffboardingCase offboardingCase;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_return_id", nullable = false)
    private OffboardingAssetReturn assetReturn;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "allocation_id", nullable = false)
    private AssetAllocation allocation;

    @Enumerated(EnumType.STRING)
    @Column(name = "inspection_result", nullable = false, length = 40)
    private AssetInspectionStatus inspectionResult;

    @Enumerated(EnumType.STRING)
    @Column(name = "inspected_condition", length = 40)
    private AssetCondition inspectedCondition;

    @Column(name = "damage_description", columnDefinition = "TEXT")
    private String damageDescription;

    @Column(name = "estimated_repair_cost", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal estimatedRepairCost = BigDecimal.ZERO;

    @Column(name = "recommended_recovery_amount", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal recommendedRecoveryAmount = BigDecimal.ZERO;

    @Column(name = "inspection_notes", columnDefinition = "TEXT")
    private String inspectionNotes;

    @Column(name = "evidence_filename", length = 255)
    private String evidenceFilename;

    @Column(name = "evidence_content_type", length = 150)
    private String evidenceContentType;

    @Column(name = "evidence_data")
    private byte[] evidenceData;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "inspected_by")
    private User inspectedBy;

    @Builder.Default
    @Column(name = "inspected_at", nullable = false)
    private Instant inspectedAt = Instant.now();

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "updated_by")
    private UUID updatedBy;
}
