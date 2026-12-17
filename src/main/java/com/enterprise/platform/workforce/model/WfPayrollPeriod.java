package com.enterprise.platform.workforce.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import com.enterprise.platform.workforce.model.WorkforceEnums.PayrollPeriodStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "wf_payroll_periods",
       uniqueConstraints = @UniqueConstraint(name = "uk_wfpp_company_dates", columnNames = {"company_id", "start_date", "end_date"}))
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class WfPayrollPeriod extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "name", nullable = false, length = 120)
    private String name;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(name = "scheduled_working_days", nullable = false)
    private int scheduledWorkingDays;

    @Column(name = "total_calendar_days", nullable = false)
    @Builder.Default
    private int totalCalendarDays = 0;

    @Column(name = "weekly_off_days", nullable = false)
    @Builder.Default
    private int weeklyOffDays = 0;

    @Column(name = "company_holidays", nullable = false)
    @Builder.Default
    private int companyHolidays = 0;

    @Column(name = "weekly_off_policy_snapshot", length = 60)
    private String weeklyOffPolicySnapshot;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    @Builder.Default
    private PayrollPeriodStatus status = PayrollPeriodStatus.DRAFT;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "finalized_by")
    private User finalizedBy;

    @Column(name = "finalized_at")
    private Instant finalizedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;
}
