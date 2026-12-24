package com.enterprise.platform.offboarding.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.offboarding.model.OffboardingEnums.FinalSettlementStatus;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(
    name = "offboarding_final_settlements",
    uniqueConstraints = @UniqueConstraint(name = "uk_ob_fs_case", columnNames = {"offboarding_case_id"})
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OffboardingFinalSettlement extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "offboarding_case_id", nullable = false)
    private OffboardingCase offboardingCase;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "membership_id", nullable = false)
    private CompanyMembership membership;

    @Column(name = "payroll_record_id")
    private UUID payrollRecordId;

    @Builder.Default
    @Column(name = "outstanding_salary", nullable = false, precision = 14, scale = 2)
    private BigDecimal outstandingSalary = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "unpaid_salary", nullable = false, precision = 14, scale = 2)
    private BigDecimal unpaidSalary = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "leave_encashment", nullable = false, precision = 14, scale = 2)
    private BigDecimal leaveEncashment = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "approved_reimbursements", nullable = false, precision = 14, scale = 2)
    private BigDecimal approvedReimbursements = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "notice_period_recovery", nullable = false, precision = 14, scale = 2)
    private BigDecimal noticePeriodRecovery = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "asset_recovery_charges", nullable = false, precision = 14, scale = 2)
    private BigDecimal assetRecoveryCharges = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "other_recoveries", nullable = false, precision = 14, scale = 2)
    private BigDecimal otherRecoveries = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "applicable_deductions", nullable = false, precision = 14, scale = 2)
    private BigDecimal applicableDeductions = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "pending_unverified_charges", nullable = false, precision = 14, scale = 2)
    private BigDecimal pendingUnverifiedCharges = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "net_final_settlement", nullable = false, precision = 14, scale = 2)
    private BigDecimal netFinalSettlement = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 40)
    @Builder.Default
    private FinalSettlementStatus status = FinalSettlementStatus.DRAFT;

    @Column(name = "remarks", columnDefinition = "TEXT")
    private String remarks;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approved_by")
    private User approvedBy;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "paid_by")
    private User paidBy;

    @Column(name = "payment_date")
    private LocalDate paymentDate;

    @Column(name = "transaction_reference", length = 150)
    private String transactionReference;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "updated_by")
    private UUID updatedBy;
}
