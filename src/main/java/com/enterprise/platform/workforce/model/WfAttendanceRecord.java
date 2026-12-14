package com.enterprise.platform.workforce.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.user.User;
import com.enterprise.platform.workforce.model.WorkforceEnums.AttendanceSource;
import com.enterprise.platform.workforce.model.WorkforceEnums.AttendanceStatus;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "wf_attendance_records",
       uniqueConstraints = @UniqueConstraint(name = "uk_wfar_company_member_date", columnNames = {"company_id", "membership_id", "attendance_date"}))
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class WfAttendanceRecord extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "membership_id", nullable = false)
    private CompanyMembership membership;

    @Column(name = "attendance_date", nullable = false)
    private LocalDate attendanceDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 40)
    @Builder.Default
    private AttendanceStatus status = AttendanceStatus.PENDING_VERIFICATION;

    @Column(name = "approved_minutes", nullable = false)
    @Builder.Default
    private int approvedMinutes = 0;

    @Column(name = "payable_day_fraction", nullable = false, precision = 4, scale = 2)
    @Builder.Default
    private BigDecimal payableDayFraction = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "source", nullable = false, length = 40)
    @Builder.Default
    private AttendanceSource source = AttendanceSource.AUTO_WORK_REPORT;

    @Column(name = "manual_override", nullable = false)
    @Builder.Default
    private boolean manualOverride = false;

    @Column(name = "correction_reason", columnDefinition = "TEXT")
    private String correctionReason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "corrected_by")
    private User correctedBy;

    @Column(name = "corrected_at")
    private Instant correctedAt;
}
