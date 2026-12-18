package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import java.time.Instant;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(
    name = "candidates",
    uniqueConstraints = @UniqueConstraint(name = "uk_candidates_company_email", columnNames = {"company_id", "email"})
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Candidate extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "full_name", nullable = false, length = 255)
    private String fullName;

    @Column(name = "email", nullable = false, length = 255)
    private String email;

    @Column(name = "phone", length = 50)
    private String phone;

    @Column(name = "current_company", length = 200)
    private String currentCompany;

    @Column(name = "current_designation", length = 200)
    private String currentDesignation;

    @Column(name = "total_experience_years")
    private Double totalExperienceYears;

    @Column(name = "relevant_experience_years")
    private Double relevantExperienceYears;

    @Column(name = "skills_summary", columnDefinition = "TEXT")
    private String skillsSummary;

    @Column(name = "current_ctc")
    private Double currentCtc;

    @Column(name = "expected_ctc")
    private Double expectedCtc;

    @Column(name = "ctc_negotiable")
    private Boolean ctcNegotiable;

    @Column(name = "notice_period", length = 100)
    private String noticePeriod;

    @Column(name = "notice_period_days")
    private Integer noticePeriodDays;

    @Column(name = "highest_education", length = 255)
    private String highestEducation;

    @Column(name = "specialization", length = 255)
    private String specialization;

    @Column(name = "location", length = 200)
    private String location;

    @Column(name = "native_location", length = 200)
    private String nativeLocation;

    @Column(name = "linkedin_url", length = 500)
    private String linkedinUrl;

    @Column(name = "portfolio_url", length = 500)
    private String portfolioUrl;

    @Column(name = "resume_url", length = 1000)
    private String resumeUrl;

    @Column(name = "previous_company", length = 200)
    private String previousCompany;

    @Column(name = "employment_type", length = 50)
    private String employmentType;

    @Builder.Default
    @Column(name = "source", nullable = false, length = 100)
    private String source = "MANUAL";

    @Builder.Default
    @Column(name = "status", nullable = false, length = 40)
    private String status = "ACTIVE";

    @Column(name = "recruitment_status", length = 100)
    private String recruitmentStatus;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_recruiter_id")
    private User assignedRecruiter;

    @Column(name = "summary", columnDefinition = "TEXT")
    private String summary;

    @Column(name = "screening_remarks", columnDefinition = "TEXT")
    private String screeningRemarks;

    @Column(name = "custom_fields_json", columnDefinition = "TEXT")
    private String customFieldsJson;

    @Column(name = "application_date")
    private Instant applicationDate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "updated_by")
    private User updatedBy;
}
