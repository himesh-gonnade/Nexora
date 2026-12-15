package com.enterprise.platform.workforce.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.user.User;
import com.enterprise.platform.workforce.model.WorkforceEnums.CompensationModel;
import com.enterprise.platform.workforce.model.WorkforceEnums.PayrollRecordStatus;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "wf_payroll_records",
       uniqueConstraints = @UniqueConstraint(name = "uk_wfpr_period_member", columnNames = {"period_id", "membership_id"}))
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class WfPayrollRecord extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "period_id", nullable = false)
    private WfPayrollPeriod period;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "membership_id", nullable = false)
    private CompanyMembership membership;

    @Enumerated(EnumType.STRING)
    @Column(name = "compensation_model", nullable = false, length = 40)
    private CompensationModel compensationModel;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    @Builder.Default
    private PayrollRecordStatus status = PayrollRecordStatus.ESTIMATED;

    @Column(name = "scheduled_days", nullable = false, precision = 6, scale = 2)
    @Builder.Default
    private BigDecimal scheduledDays = BigDecimal.ZERO;

    @Column(name = "approved_present_days", nullable = false, precision = 6, scale = 2)
    @Builder.Default
    private BigDecimal approvedPresentDays = BigDecimal.ZERO;

    @Column(name = "approved_half_days", nullable = false, precision = 6, scale = 2)
    @Builder.Default
    private BigDecimal approvedHalfDays = BigDecimal.ZERO;

    @Column(name = "payable_days", nullable = false, precision = 6, scale = 2)
    @Builder.Default
    private BigDecimal payableDays = BigDecimal.ZERO;

    @Column(name = "approved_hours", nullable = false, precision = 8, scale = 2)
    @Builder.Default
    private BigDecimal approvedHours = BigDecimal.ZERO;

    @Column(name = "basic_salary", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal basicSalary = BigDecimal.ZERO;

    @Column(name = "project_earnings", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal projectEarnings = BigDecimal.ZERO;

    @Column(name = "incentives", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal incentives = BigDecimal.ZERO;

    @Column(name = "bonus", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal bonus = BigDecimal.ZERO;

    @Column(name = "deductions", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal deductions = BigDecimal.ZERO;

    @Column(name = "leave_deductions", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal leaveDeductions = BigDecimal.ZERO;

    @Column(name = "adjustments_total", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal adjustmentsTotal = BigDecimal.ZERO;

    @Column(name = "net_salary", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal netSalary = BigDecimal.ZERO;

    @Column(name = "annual_ctc", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal annualCtc = BigDecimal.ZERO;

    @Column(name = "monthly_ctc", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal monthlyCtc = BigDecimal.ZERO;

    @Column(name = "gross_salary", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal grossSalary = BigDecimal.ZERO;

    @Column(name = "allowances", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal allowances = BigDecimal.ZERO;

    @Column(name = "payment_date")
    private java.time.LocalDate paymentDate;

    @Column(name = "payment_reference", length = 120)
    private String paymentReference;

    @Column(name = "bank_account_masked", length = 100)
    private String bankAccountMasked;

    @Column(name = "bank_verified", nullable = false)
    @Builder.Default
    private boolean bankVerified = false;

    @Column(name = "formula_snapshot", columnDefinition = "TEXT")
    private String formulaSnapshot;

    @Column(name = "inputs_snapshot_json", columnDefinition = "TEXT")
    private String inputsSnapshotJson;

    @Column(name = "salary_structure_id")
    private UUID salaryStructureId;

    @Column(name = "salary_structure_version")
    private Integer salaryStructureVersion;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approved_by")
    private User approvedBy;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "finalized_by")
    private User finalizedBy;

    @Column(name = "finalized_at")
    private Instant finalizedAt;
}
