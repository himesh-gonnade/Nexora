package com.enterprise.platform.workforce.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import com.enterprise.platform.workforce.model.WorkforceEnums.AttendanceStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "wf_attendance_corrections")
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class WfAttendanceCorrection extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "attendance_id", nullable = false)
    private WfAttendanceRecord attendance;

    @Enumerated(EnumType.STRING)
    @Column(name = "previous_status", length = 40)
    private AttendanceStatus previousStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "new_status", nullable = false, length = 40)
    private AttendanceStatus newStatus;

    @Column(name = "previous_minutes", nullable = false)
    private int previousMinutes;

    @Column(name = "new_minutes", nullable = false)
    private int newMinutes;

    @Column(name = "reason", nullable = false, columnDefinition = "TEXT")
    private String reason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "corrected_by")
    private User correctedBy;

    @Column(name = "corrected_at", nullable = false)
    @Builder.Default
    private Instant correctedAt = Instant.now();
}
