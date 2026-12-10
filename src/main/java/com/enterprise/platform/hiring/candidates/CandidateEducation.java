package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "candidate_educations")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateEducation extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "candidate_id", nullable = false)
    private Candidate candidate;

    @Column(name = "degree", nullable = false, length = 200)
    private String degree;

    @Column(name = "institution", length = 255)
    private String institution;

    @Column(name = "specialization", length = 200)
    private String specialization;

    @Column(name = "graduation_year")
    private Integer graduationYear;

    @Column(name = "grade", length = 50)
    private String grade;
}
