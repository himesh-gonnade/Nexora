package com.enterprise.platform.assets.model;

import com.enterprise.platform.assets.model.AssetEnums.MaintenanceStatus;
import com.enterprise.platform.assets.model.AssetEnums.MaintenanceType;
import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "am_asset_maintenance")
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class AssetMaintenance extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @Column(name = "issue_description", nullable = false, columnDefinition = "TEXT")
    private String issueDescription;

    @Enumerated(EnumType.STRING)
    @Column(name = "maintenance_type", nullable = false, length = 50)
    @Builder.Default
    private MaintenanceType maintenanceType = MaintenanceType.REPAIR;

    @Column(name = "vendor", length = 200)
    private String vendor;

    @Column(name = "vendor_contact", length = 200)
    private String vendorContact;

    @Column(name = "cost", precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal cost = BigDecimal.ZERO;

    @Column(name = "final_cost", precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal finalCost = BigDecimal.ZERO;

    @Column(name = "reported_date", nullable = false)
    private LocalDate reportedDate;

    @Column(name = "expected_completion_date")
    private LocalDate expectedCompletionDate;

    @Column(name = "completed_date")
    private LocalDate completedDate;

    @Column(name = "damage_id")
    private java.util.UUID damageId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 40)
    @Builder.Default
    private MaintenanceStatus status = MaintenanceStatus.OPEN;

    @Column(name = "resolution_notes", columnDefinition = "TEXT")
    private String resolutionNotes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reported_by")
    private User reportedBy;
}
