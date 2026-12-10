package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "candidate_notes")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateNote extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "candidate_id", nullable = false)
    private Candidate candidate;

    @Column(name = "note_text", nullable = false, columnDefinition = "TEXT")
    private String noteText;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;
}
