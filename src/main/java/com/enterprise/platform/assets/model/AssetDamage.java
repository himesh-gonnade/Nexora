package com.enterprise.platform.assets.model;

import com.enterprise.platform.assets.model.AssetEnums.DamageRecoveryStatus;
import com.enterprise.platform.assets.model.AssetEnums.DamageSeverity;
import com.enterprise.platform.assets.model.AssetEnums.DamageStatus;
import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "am_asset_damages",
       uniqueConstraints = @UniqueConstraint(name = "uk_amad_company_code", columnNames = {"company_id", "damage_code"}))
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class AssetDamage extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "damage_code", nullable = false, length = 40)
    private String damageCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "allocation_id")
    private AssetAllocation allocation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "membership_id")
    private CompanyMembership membership;

    @Column(name = "offboarding_case_id")
    private UUID offboardingCaseId;

    @Column(name = "offboarding_asset_return_id")
    private UUID offboardingAssetReturnId;

    @Column(name = "damage_description", nullable = false, columnDefinition = "TEXT")
    private String damageDescription;

    @Column(name = "inspection_date", nullable = false)
    private LocalDate inspectionDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "severity", nullable = false, length = 30)
    @Builder.Default
    private DamageSeverity severity = DamageSeverity.MEDIUM;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 40)
    @Builder.Default
    private DamageStatus status = DamageStatus.REPORTED;

    @Column(name = "employee_liable", nullable = false)
    @Builder.Default
    private boolean employeeLiable = false;

    @Column(name = "estimated_recovery_amount", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal estimatedRecoveryAmount = BigDecimal.ZERO;

    @Column(name = "approved_recovery_amount", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal approvedRecoveryAmount = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "recovery_status", nullable = false, length = 40)
    @Builder.Default
    private DamageRecoveryStatus recoveryStatus = DamageRecoveryStatus.NONE;

    @Column(name = "recovery_payment_method", length = 40)
    private String recoveryPaymentMethod;

    @Column(name = "recovery_payment_ref", length = 150)
    private String recoveryPaymentRef;

    @Column(name = "recovery_paid_at")
    private Instant recoveryPaidAt;

    @Column(name = "liability_notes", columnDefinition = "TEXT")
    private String liabilityNotes;

    @Column(name = "evidence_filename", length = 255)
    private String evidenceFilename;

    @Column(name = "evidence_content_type", length = 150)
    private String evidenceContentType;

    @Column(name = "evidence_data")
    private byte[] evidenceData;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reported_by")
    private User reportedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;
}
