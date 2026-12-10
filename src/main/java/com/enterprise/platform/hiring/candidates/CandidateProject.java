package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "candidate_projects")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateProject extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "candidate_id", nullable = false)
    private Candidate candidate;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "role", length = 200)
    private String role;

    @Column(name = "tech_stack", length = 500)
    private String techStack;

    @Column(name = "duration", length = 120)
    private String duration;

    @Column(name = "project_url", length = 500)
    private String projectUrl;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;
}
