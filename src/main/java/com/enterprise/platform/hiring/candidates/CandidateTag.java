package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "candidate_tags")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateTag extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "candidate_id", nullable = false)
    private Candidate candidate;

    @Column(name = "tag_name", nullable = false, length = 100)
    private String tagName;
}
