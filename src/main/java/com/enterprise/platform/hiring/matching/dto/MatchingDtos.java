package com.enterprise.platform.hiring.matching.dto;

import com.enterprise.platform.hiring.ApplicationStage;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public class MatchingDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MatchingWeights {
        @Builder.Default private int technicalSkills = 35;
        @Builder.Default private int relevantExperience = 20;
        @Builder.Default private int education = 10;
        @Builder.Default private int projects = 15;
        @Builder.Default private int responsibilities = 10;
        @Builder.Default private int preferredSkills = 5;
        @Builder.Default private int noticePeriod = 5;
    }

    @Data
    public static class RunMatchingRequest {
        private MatchingWeights weights;
        private boolean forceReanalyze;
        private List<String> customCriteria;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class JobMatchingOverviewDto {
        private UUID jobId;
        private String jobTitle;
        private String departmentName;
        private String jobStatus;
        private int applicantCount;
        private int analyzedCount;
        private Instant lastAnalysisDate;
        private String analysisStatus;
        private UUID latestRunId;
        private Integer latestRunVersion;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MatchingRunDto {
        private UUID id;
        private UUID jobId;
        private String jobTitle;
        private int runVersion;
        private String engineVersion;
        private MatchingWeights weights;
        private String status;
        private int totalApplicants;
        private int analyzedCount;
        private String triggeredByName;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EvidenceItemDto {
        private String source; // VERIFIED_PROFILE | RESUME_EXTRACTED | APPLICATION_FORM | INFERRED_EQUIVALENT | MISSING_INFO
        private String criterion;
        private String snippet;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateMatchDto {
        private UUID id;
        private UUID runId;
        private UUID jobId;
        private UUID applicationId;
        private UUID candidateUserId;
        private String candidateName;
        private String candidateEmail;
        private String designation;
        private Integer experienceYears;
        private Integer relevantExperienceYears;
        private Double expectedCtc;
        private String noticePeriod;
        private ApplicationStage currentAtsStage;
        private boolean hasUploadedResume;

        private double overallScore;
        private String matchCategory;
        private double technicalSkillsScore;
        private double experienceScore;
        private double educationScore;
        private double projectsScore;
        private double responsibilitiesScore;
        private double preferredSkillsScore;
        private double noticePeriodScore;

        private String salaryCompatibility;
        private String noticePeriodCompatibility;

        private List<String> matchedSkills;
        private List<String> missingMandatorySkills;
        private List<String> partiallyMatchedSkills;
        private List<String> relevantProjects;
        private String experienceAlignment;
        private String educationAlignment;
        private String responsibilityAlignment;
        private List<EvidenceItemDto> resumeEvidence;
        private String aiExplanation;
        private String suggestedNextAction;

        private Double previousScore;
        private Double scoreDelta;

        private String overrideDecision;
        private String overrideReason;
        private String overriddenByName;
        private Instant overriddenAt;
        private UUID assignedRecruiterId;
        private String assignedRecruiterName;
        private String internalNotes;
        private Instant createdAt;
    }

    @Data
    public static class CompareCandidatesRequest {
        @NotEmpty(message = "Select at least 2 candidates to compare")
        private List<UUID> matchIds;
    }

    @Data
    public static class OverrideRecommendationRequest {
        @NotBlank(message = "Override decision is required")
        private String overrideDecision;
        @NotBlank(message = "Mandatory reason is required when overriding AI recommendation")
        private String overrideReason;
    }

    @Data
    public static class MatchingHrActionRequest {
        private ApplicationStage targetStage;
        private UUID assignedRecruiterId;
        private String internalNotes;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MatchingRunResultsDto {
        private MatchingRunDto run;
        private List<CandidateMatchDto> matches;
    }
}
