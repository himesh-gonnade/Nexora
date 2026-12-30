package com.enterprise.platform.workforce.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "wf_leave_policies",
       uniqueConstraints = @UniqueConstraint(name = "uk_wflp_company_type", columnNames = {"company_id", "leave_type"}))
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class WfLeavePolicy extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "leave_type", nullable = false, length = 50)
    private String leaveType;

    @Column(name = "display_name", nullable = false, length = 100)
    private String displayName;

    @Column(name = "allocation_period", nullable = false, length = 30)
    @Builder.Default
    private String allocationPeriod = "ANNUAL"; // ANNUAL, MONTHLY, CUSTOM

    @Column(name = "quota_amount", nullable = false, precision = 6, scale = 2)
    @Builder.Default
    private BigDecimal quotaAmount = BigDecimal.ZERO;

    @Column(name = "custom_period_months")
    private Integer customPeriodMonths;

    @Column(name = "prorate_on_join_exit", nullable = false)
    @Builder.Default
    private boolean prorateOnJoinExit = true;

    @Column(name = "carry_forward_enabled", nullable = false)
    @Builder.Default
    private boolean carryForwardEnabled = false;

    @Column(name = "max_carry_forward", nullable = false, precision = 6, scale = 2)
    @Builder.Default
    private BigDecimal maxCarryForward = BigDecimal.ZERO;

    @Column(name = "max_accumulation", precision = 6, scale = 2)
    private BigDecimal maxAccumulation;

    @Column(name = "expiry_months")
    private Integer expiryMonths;

    @Column(name = "encashment_enabled", nullable = false)
    @Builder.Default
    private boolean encashmentEnabled = false;

    @Column(name = "max_encashment_days", nullable = false, precision = 6, scale = 2)
    @Builder.Default
    private BigDecimal maxEncashmentDays = BigDecimal.ZERO;

    @Column(name = "active", nullable = false)
    @Builder.Default
    private boolean active = true;
}
