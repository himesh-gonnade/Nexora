package com.enterprise.platform.onboarding;

import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "asset_allocation_references")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AssetAllocationReference extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "onboarding_id", nullable = false)
    private OnboardingRecord onboarding;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "asset_type", nullable = false, length = 50)
    private String assetType;

    @Column(name = "asset_tag", length = 100)
    private String assetTag;

    @Column(name = "asset_name", nullable = false, length = 200)
    private String assetName;

    @Column(name = "external_asset_id")
    private UUID externalAssetId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_allocation_id")
    private AssetAllocation assetAllocation;

    @Column(name = "serial_number", length = 150)
    private String serialNumber;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private AssetAllocationStatus status = AssetAllocationStatus.REQUESTED;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "allocated_by")
    private User allocatedBy;

    @Column(name = "allocated_at")
    private Instant allocatedAt;

    @Column(name = "acknowledged_at")
    private Instant acknowledgedAt;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;
}
