package com.enterprise.platform.offboarding.model;

import com.enterprise.platform.assets.model.Asset;
import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.offboarding.model.OffboardingEnums.*;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(
    name = "offboarding_asset_recoveries",
    uniqueConstraints = @UniqueConstraint(name = "uk_ob_rec_asset_return", columnNames = {"asset_return_id"})
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OffboardingAssetRecovery extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "offboarding_case_id", nullable = false)
    private OffboardingCase offboardingCase;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_return_id")
    private OffboardingAssetReturn assetReturn;

    @Column(name = "damage_id")
    private UUID damageId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "allocation_id", nullable = false)
    private AssetAllocation allocation;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "membership_id", nullable = false)
    private CompanyMembership membership;

    @Enumerated(EnumType.STRING)
    @Column(name = "reason", nullable = false, length = 40)
    private RecoveryReason reason;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "original_asset_value", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal originalAssetValue = BigDecimal.ZERO;

    @Column(name = "estimated_repair_cost", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal estimatedRepairCost = BigDecimal.ZERO;

    @Column(name = "recovery_amount", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal recoveryAmount = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "recovery_method", length = 40)
    private RecoveryMethod recoveryMethod;

    @Enumerated(EnumType.STRING)
    @Column(name = "charge_status", nullable = false, length = 40)
    @Builder.Default
    private RecoveryChargeStatus chargeStatus = RecoveryChargeStatus.PENDING_APPROVAL;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 40)
    @Builder.Default
    private RecoveryPaymentStatus paymentStatus = RecoveryPaymentStatus.PENDING;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "amount_approved_by")
    private User amountApprovedBy;

    @Column(name = "amount_approved_at")
    private Instant amountApprovedAt;

    @Column(name = "approval_remarks", columnDefinition = "TEXT")
    private String approvalRemarks;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "settled_by")
    private User settledBy;

    @Column(name = "settled_at")
    private Instant settledAt;

    @Column(name = "recovery_date")
    private LocalDate recoveryDate;

    @Column(name = "settlement_reference", length = 150)
    private String settlementReference;

    @Column(name = "payroll_record_id")
    private UUID payrollRecordId;

    @Column(name = "payroll_adjustment_id")
    private UUID payrollAdjustmentId;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "updated_by")
    private UUID updatedBy;
}
