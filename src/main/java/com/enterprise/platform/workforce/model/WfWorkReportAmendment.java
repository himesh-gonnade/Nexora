package com.enterprise.platform.workforce.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "wf_work_report_amendments")
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class WfWorkReportAmendment extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "report_id", nullable = false)
    private WfDailyWorkReport report;

    @Column(name = "previous_approved_minutes", nullable = false)
    private int previousApprovedMinutes;

    @Column(name = "new_approved_minutes", nullable = false)
    private int newApprovedMinutes;

    @Column(name = "reason", nullable = false, columnDefinition = "TEXT")
    private String reason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "amended_by")
    private User amendedBy;

    @Column(name = "amended_at", nullable = false)
    @Builder.Default
    private Instant amendedAt = Instant.now();
}
