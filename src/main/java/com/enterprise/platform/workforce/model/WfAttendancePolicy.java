package com.enterprise.platform.workforce.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "wf_attendance_policies")
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class WfAttendancePolicy extends BaseEntity {
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false, unique = true)
    private Company company;

    @Column(name = "full_day_hours", nullable = false, precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal fullDayHours = new BigDecimal("8.00");

    @Column(name = "half_day_hours", nullable = false, precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal halfDayHours = new BigDecimal("4.00");

    @Column(name = "daily_working_hours", nullable = false, precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal dailyWorkingHours = new BigDecimal("8.00");

    @Column(name = "weekly_off_days", nullable = false, length = 60)
    @Builder.Default
    private String weeklyOffDays = "SATURDAY,SUNDAY";

    @Column(name = "min_report_required", nullable = false)
    @Builder.Default
    private boolean minReportRequired = true;

    @Column(name = "review_deadline_days", nullable = false)
    @Builder.Default
    private int reviewDeadlineDays = 3;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "default_internal_approver_id")
    private User defaultInternalApprover;

    @Column(name = "timezone", nullable = false, length = 64)
    @Builder.Default
    private String timezone = "UTC";

    @Column(name = "below_threshold_policy", nullable = false, length = 40)
    @Builder.Default
    private String belowThresholdPolicy = "ABSENT";

    @Column(name = "max_daily_report_hours", nullable = false, precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal maxDailyReportHours = new BigDecimal("16.00");

    @Column(name = "annual_paid_leaves", nullable = false)
    @Builder.Default
    private int annualPaidLeaves = 12;

    @Column(name = "annual_sick_leaves", nullable = false)
    @Builder.Default
    private int annualSickLeaves = 8;

    @Column(name = "annual_casual_leaves", nullable = false)
    @Builder.Default
    private int annualCasualLeaves = 6;
}
