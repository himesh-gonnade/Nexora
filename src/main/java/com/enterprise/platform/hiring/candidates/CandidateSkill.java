package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "candidate_skills")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateSkill extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "candidate_id", nullable = false)
    private Candidate candidate;

    @Column(name = "skill_name", nullable = false, length = 120)
    private String skillName;

    @Column(name = "proficiency", length = 50)
    private String proficiency;

    @Column(name = "years_of_experience")
    private Double yearsOfExperience;

    @Builder.Default
    @Column(name = "is_primary", nullable = false)
    private boolean primary = false;
}
