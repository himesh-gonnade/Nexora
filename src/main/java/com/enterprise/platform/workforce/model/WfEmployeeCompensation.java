package com.enterprise.platform.workforce.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.user.User;
import com.enterprise.platform.workforce.model.WorkforceEnums.CompensationModel;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "wf_employee_compensations")
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class WfEmployeeCompensation extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "membership_id", nullable = false)
    private CompanyMembership membership;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "salary_structure_id")
    private WfSalaryStructure salaryStructure;

    @Enumerated(EnumType.STRING)
    @Column(name = "compensation_model", nullable = false, length = 40)
    private CompensationModel compensationModel;

    @Column(name = "monthly_salary", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal monthlySalary = BigDecimal.ZERO;

    @Column(name = "daily_rate", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal dailyRate = BigDecimal.ZERO;

    @Column(name = "hourly_rate", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal hourlyRate = BigDecimal.ZERO;

    @Column(name = "annual_ctc", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal annualCtc = BigDecimal.ZERO;

    @Column(name = "monthly_ctc", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal monthlyCtc = BigDecimal.ZERO;

    @Column(name = "monthly_gross_salary", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal monthlyGrossSalary = BigDecimal.ZERO;

    @Column(name = "basic_salary", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal basicSalary = BigDecimal.ZERO;

    @Column(name = "hra", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal hra = BigDecimal.ZERO;

    @Column(name = "special_allowances", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal specialAllowances = BigDecimal.ZERO;

    @Column(name = "other_allowances", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal otherAllowances = BigDecimal.ZERO;

    @Column(name = "allowances", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal allowances = BigDecimal.ZERO;

    @Column(name = "provident_fund", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal providentFund = BigDecimal.ZERO;

    @Column(name = "professional_tax", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal professionalTax = BigDecimal.ZERO;

    @Column(name = "other_deductions", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal otherDeductions = BigDecimal.ZERO;

    @Column(name = "revision_reason", columnDefinition = "TEXT")
    private String revisionReason;

    @Column(name = "project_id")
    private java.util.UUID projectId;

    @Column(name = "milestone_payment_type", length = 40)
    private String milestonePaymentType;

    @Column(name = "project_amount", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal projectAmount = BigDecimal.ZERO;

    @Column(name = "completion_criteria", columnDefinition = "TEXT")
    private String completionCriteria;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "default_incentives", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal defaultIncentives = BigDecimal.ZERO;

    @Column(name = "default_bonus", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal defaultBonus = BigDecimal.ZERO;

    @Column(name = "default_deductions", nullable = false, precision = 14, scale = 2)
    @Builder.Default
    private BigDecimal defaultDeductions = BigDecimal.ZERO;

    @Column(name = "payroll_frequency", nullable = false, length = 30)
    @Builder.Default
    private String payrollFrequency = "MONTHLY";

    @Column(name = "effective_from", nullable = false)
    private LocalDate effectiveFrom;

    @Column(name = "effective_to")
    private LocalDate effectiveTo;

    @Column(name = "active", nullable = false)
    @Builder.Default
    private boolean active = true;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;
}
