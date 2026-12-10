package com.enterprise.platform.hiring.matching;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.hiring.JobOpening;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "ai_matching_runs")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MatchingRun extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private JobOpening job;

    @Builder.Default
    @Column(name = "run_version", nullable = false)
    private int runVersion = 1;

    @Builder.Default
    @Column(name = "engine_version", nullable = false, length = 80)
    private String engineVersion = "nexora-semantic-v1.0";

    @Column(name = "criteria_weights_json", nullable = false, columnDefinition = "TEXT")
    private String criteriaWeightsJson;

    @Column(name = "job_requirements_hash", nullable = false, length = 128)
    private String jobRequirementsHash;

    @Builder.Default
    @Column(name = "status", nullable = false, length = 40)
    private String status = "COMPLETED";

    @Builder.Default
    @Column(name = "total_applicants", nullable = false)
    private int totalApplicants = 0;

    @Builder.Default
    @Column(name = "analyzed_count", nullable = false)
    private int analyzedCount = 0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "triggered_by")
    private User triggeredBy;
}
