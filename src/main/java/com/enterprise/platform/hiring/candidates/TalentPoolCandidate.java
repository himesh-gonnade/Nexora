package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(
    name = "talent_pool_candidates",
    uniqueConstraints = @UniqueConstraint(name = "uk_tpc_pool_candidate", columnNames = {"talent_pool_id", "candidate_id"})
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TalentPoolCandidate extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "talent_pool_id", nullable = false)
    private TalentPool talentPool;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "candidate_id", nullable = false)
    private Candidate candidate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "added_by")
    private User addedBy;
}
