package com.enterprise.platform.workforce.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "wf_leave_credits",
       uniqueConstraints = @UniqueConstraint(name = "uk_wflc_member_type_period", columnNames = {"company_id", "membership_id", "leave_type", "period_key"}))
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class WfLeaveCredit extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "membership_id", nullable = false)
    private CompanyMembership membership;

    @Column(name = "leave_type", nullable = false, length = 50)
    private String leaveType;

    @Column(name = "period_key", nullable = false, length = 30)
    private String periodKey;

    @Column(name = "credit_year", nullable = false)
    private int creditYear;

    @Column(name = "credit_month")
    private Integer creditMonth;

    @Column(name = "credited_days", nullable = false, precision = 6, scale = 2)
    @Builder.Default
    private BigDecimal creditedDays = BigDecimal.ZERO;

    @Column(name = "expired_days", nullable = false, precision = 6, scale = 2)
    @Builder.Default
    private BigDecimal expiredDays = BigDecimal.ZERO;

    @Column(name = "encashed_days", nullable = false, precision = 6, scale = 2)
    @Builder.Default
    private BigDecimal encashedDays = BigDecimal.ZERO;

    @Column(name = "prorated", nullable = false)
    @Builder.Default
    private boolean prorated = false;

    @Column(name = "expires_on")
    private LocalDate expiresOn;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;
}
