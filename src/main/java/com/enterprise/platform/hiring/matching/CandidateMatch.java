package com.enterprise.platform.hiring.matching;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.hiring.JobApplication;
import com.enterprise.platform.hiring.JobOpening;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "ai_candidate_matches")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateMatch extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "run_id", nullable = false)
    private MatchingRun run;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private JobOpening job;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false)
    private JobApplication application;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "candidate_user_id", nullable = false)
    private User candidateUser;

    @Column(name = "overall_score", nullable = false)
    private double overallScore;

    @Column(name = "match_category", nullable = false, length = 40)
    private String matchCategory;

    @Column(name = "technical_skills_score", nullable = false)
    private double technicalSkillsScore;

    @Column(name = "experience_score", nullable = false)
    private double experienceScore;

    @Column(name = "education_score", nullable = false)
    private double educationScore;

    @Column(name = "projects_score", nullable = false)
    private double projectsScore;

    @Column(name = "responsibilities_score", nullable = false)
    private double responsibilitiesScore;

    @Column(name = "preferred_skills_score", nullable = false)
    private double preferredSkillsScore;

    @Column(name = "notice_period_score", nullable = false)
    private double noticePeriodScore;

    @Builder.Default
    @Column(name = "salary_compatibility", nullable = false, length = 40)
    private String salaryCompatibility = "UNSPECIFIED";

    @Builder.Default
    @Column(name = "notice_period_compatibility", nullable = false, length = 40)
    private String noticePeriodCompatibility = "UNSPECIFIED";

    @Column(name = "matched_skills_json", columnDefinition = "TEXT")
    private String matchedSkillsJson;

    @Column(name = "missing_mandatory_skills_json", columnDefinition = "TEXT")
    private String missingMandatorySkillsJson;

    @Column(name = "partially_matched_skills_json", columnDefinition = "TEXT")
    private String partiallyMatchedSkillsJson;

    @Column(name = "relevant_projects_json", columnDefinition = "TEXT")
    private String relevantProjectsJson;

    @Column(name = "experience_alignment", columnDefinition = "TEXT")
    private String experienceAlignment;

    @Column(name = "education_alignment", columnDefinition = "TEXT")
    private String educationAlignment;

    @Column(name = "responsibility_alignment", columnDefinition = "TEXT")
    private String responsibilityAlignment;

    @Column(name = "resume_evidence_json", columnDefinition = "TEXT")
    private String resumeEvidenceJson;

    @Column(name = "ai_explanation", columnDefinition = "TEXT")
    private String aiExplanation;

    @Column(name = "suggested_next_action", length = 120)
    private String suggestedNextAction;

    @Column(name = "previous_score")
    private Double previousScore;

    @Column(name = "score_delta")
    private Double scoreDelta;

    @Column(name = "override_decision", length = 80)
    private String overrideDecision;

    @Column(name = "override_reason", columnDefinition = "TEXT")
    private String overrideReason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "overridden_by")
    private User overriddenBy;

    @Column(name = "overridden_at")
    private Instant overriddenAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_recruiter_id")
    private User assignedRecruiter;

    @Column(name = "internal_notes", columnDefinition = "TEXT")
    private String internalNotes;
}
