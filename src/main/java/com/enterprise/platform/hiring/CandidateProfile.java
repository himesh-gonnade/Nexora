package com.enterprise.platform.hiring;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "candidate_profiles")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateProfile extends BaseEntity {

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(name = "headline", length = 255)
    private String headline;

    @Column(name = "summary", columnDefinition = "TEXT")
    private String summary;

    @Column(name = "skills", columnDefinition = "TEXT")
    private String skills;

    @Column(name = "primary_skills", columnDefinition = "TEXT")
    private String primarySkills;

    @Column(name = "experience_years")
    private Integer experienceYears;

    @Column(name = "relevant_experience_years")
    private Integer relevantExperienceYears;

    @Column(name = "current_designation", length = 150)
    private String currentDesignation;

    @Column(name = "preferred_role", length = 150)
    private String preferredRole;

    @Column(name = "current_company", length = 150)
    private String currentCompany;

    @Enumerated(EnumType.STRING)
    @Column(name = "employment_type_preference", length = 50)
    private EmploymentType employmentTypePreference;

    @Column(name = "current_ctc")
    private Double currentCtc;

    @Column(name = "expected_ctc")
    private Double expectedCtc;

    @Column(name = "ctc_negotiable")
    private Boolean ctcNegotiable;

    @Column(name = "notice_period", length = 50)
    private String noticePeriod;

    @Column(name = "notice_period_days")
    private Integer noticePeriodDays;

    @Column(name = "earliest_joining_date")
    private LocalDate earliestJoiningDate;

    @Column(name = "serving_notice_period")
    private Boolean servingNoticePeriod;

    @Column(name = "educational_qualification", length = 200)
    private String educationalQualification;

    @Column(name = "specialization", length = 200)
    private String specialization;

    @Column(name = "certifications", columnDefinition = "TEXT")
    private String certifications;

    @Column(name = "location", length = 150)
    private String location;

    @Column(name = "address", length = 500)
    private String address;

    @Column(name = "city", length = 100)
    private String city;

    @Column(name = "state", length = 100)
    private String state;

    @Column(name = "country", length = 100)
    private String country;

    @Column(name = "postal_code", length = 30)
    private String postalCode;

    @Column(name = "resume_filename", length = 255)
    private String resumeFilename;

    @Column(name = "resume_url", length = 500)
    private String resumeUrl;

    @Column(name = "resume_data")
    private byte[] resumeData;

    @Column(name = "resume_content_type", length = 150)
    private String resumeContentType;

    @Column(name = "resume_size_bytes")
    private Long resumeSizeBytes;

    @Column(name = "resume_uploaded_at")
    private Instant resumeUploadedAt;

    @Column(name = "linkedin_url", length = 500)
    private String linkedinUrl;

    @Column(name = "portfolio_url", length = 500)
    private String portfolioUrl;

    @Column(name = "graduation_year")
    private Integer graduationYear;
}
