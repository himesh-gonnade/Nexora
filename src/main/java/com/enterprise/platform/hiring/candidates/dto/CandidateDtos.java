package com.enterprise.platform.hiring.candidates.dto;

import com.enterprise.platform.hiring.ApplicationStage;
import com.enterprise.platform.hiring.matching.dto.MatchingDtos.EvidenceItemDto;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public class CandidateDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateDto {
        private UUID id;
        private UUID userId;
        private String fullName;
        private String email;
        private String phone;
        private String currentCompany;
        private String currentDesignation;
        private Double totalExperienceYears;
        private Double relevantExperienceYears;
        private String skillsSummary;
        private Double currentCtc;
        private Double expectedCtc;
        private Boolean ctcNegotiable;
        private String noticePeriod;
        private Integer noticePeriodDays;
        private String highestEducation;
        private String specialization;
        private String location;
        private String nativeLocation;
        private String linkedinUrl;
        private String portfolioUrl;
        private String resumeUrl;
        private String previousCompany;
        private String employmentType;
        private String source;
        private String status;
        private String recruitmentStatus;
        private UUID assignedRecruiterId;
        private String assignedRecruiterName;
        private String summary;
        private String screeningRemarks;
        private Instant applicationDate;
        private Map<String, String> customFields;
        private boolean hasResume;
        private UUID primaryResumeId;
        private String primaryResumeFileName;
        private String createdByName;
        private Instant createdAt;
        private Instant updatedAt;
        private List<String> tags;
        private List<UUID> talentPoolIds;
        private int applicationCount;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateExperienceDto {
        private UUID id;
        private String companyName;
        private String designation;
        private LocalDate startDate;
        private LocalDate endDate;
        private boolean current;
        private String description;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateEducationDto {
        private UUID id;
        private String degree;
        private String institution;
        private String specialization;
        private Integer graduationYear;
        private String grade;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateProjectDto {
        private UUID id;
        private String title;
        private String role;
        private String techStack;
        private String duration;
        private String projectUrl;
        private String description;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateSkillDto {
        private UUID id;
        private String skillName;
        private String proficiency;
        private Double yearsOfExperience;
        private boolean primary;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateResumeDto {
        private UUID id;
        private String fileName;
        private String contentType;
        private Long fileSizeBytes;
        private boolean primary;
        private String uploadedByName;
        private Instant uploadedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateNoteDto {
        private UUID id;
        private String noteText;
        private String createdByName;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateActivityDto {
        private UUID id;
        private String actorEmail;
        private String action;
        private String details;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateApplicationSummaryDto {
        private UUID applicationId;
        private UUID jobId;
        private String jobTitle;
        private ApplicationStage stage;
        private String currentStageKey;
        private Instant appliedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateDetailDto {
        private CandidateDto candidate;
        private List<CandidateExperienceDto> experiences;
        private List<CandidateEducationDto> educations;
        private List<CandidateProjectDto> projects;
        private List<CandidateSkillDto> skills;
        private List<CandidateResumeDto> resumes;
        private List<CandidateNoteDto> notes;
        private List<CandidateActivityDto> activityLogs;
        private List<CandidateApplicationSummaryDto> applications;
        private List<TalentPoolDto> talentPools;
    }

    @Data
    public static class CreateCandidateRequest {
        @NotBlank(message = "Full name is required")
        private String fullName;
        @NotBlank(message = "Email is required")
        @Email(message = "Valid email is required")
        private String email;
        private String phone;
        private String currentCompany;
        private String currentDesignation;
        private Double totalExperienceYears;
        private Double relevantExperienceYears;
        private String skillsSummary;
        private Double currentCtc;
        private Double expectedCtc;
        private Boolean ctcNegotiable;
        private String noticePeriod;
        private Integer noticePeriodDays;
        private String highestEducation;
        private String specialization;
        private String location;
        private String nativeLocation;
        private String linkedinUrl;
        private String portfolioUrl;
        private String resumeUrl;
        private String previousCompany;
        private String employmentType;
        private String source;
        private LocalDate applicationDate;
        private String recruitmentStatus;
        private UUID assignedRecruiterId;
        private String summary;
        private String screeningRemarks;
        private Map<String, String> customFields;
        private List<CandidateExperienceDto> experiences;
        private List<CandidateEducationDto> educations;
        private List<CandidateProjectDto> projects;
        private List<String> tags;
        private UUID stagedResumeToken;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ParsedResumeResponse {
        private UUID stagedResumeToken;
        private String fileName;
        private String fullName;
        private String email;
        private String phone;
        private String currentCompany;
        private String currentDesignation;
        private Double totalExperienceYears;
        private String skillsSummary;
        private Double currentCtc;
        private Double expectedCtc;
        private String noticePeriod;
        private Integer noticePeriodDays;
        private String highestEducation;
        private String location;
        private String nativeLocation;
        private String linkedinUrl;
        private String portfolioUrl;
        private String summary;
        private List<CandidateProjectDto> projects;
        private String extractedTextPreview;
    }

    @Data
    public static class AddNoteRequest {
        @NotBlank(message = "Note text is required")
        private String noteText;
    }

    @Data
    public static class AddTagRequest {
        @NotBlank(message = "Tag name is required")
        private String tagName;
    }

    @Data
    public static class BulkAssignRecruiterRequest {
        @NotEmpty(message = "Select at least one candidate")
        private List<UUID> candidateIds;
        @NotNull(message = "Recruiter ID is required")
        private UUID recruiterId;
    }

    @Data
    public static class AssociateJobRequest {
        @NotNull(message = "Job ID is required")
        private UUID jobId;
        private String coverLetter;
    }

    // =========================================================================
    // Talent Pools
    // =========================================================================

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TalentPoolDto {
        private UUID id;
        private String name;
        private String description;
        private String specialization;
        private int candidateCount;
        private Instant createdAt;
    }

    @Data
    public static class CreateTalentPoolRequest {
        @NotBlank(message = "Talent pool name is required")
        private String name;
        private String description;
        private String specialization;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TalentPoolMatchResultDto {
        private UUID candidateId;
        private String fullName;
        private String email;
        private String currentDesignation;
        private Double totalExperienceYears;
        private String skillsSummary;
        private Double expectedCtc;
        private String noticePeriod;
        private double overallScore;
        private String matchCategory;
        private String salaryCompatibility;
        private String noticePeriodCompatibility;
        private List<String> matchedSkills;
        private List<String> missingMandatorySkills;
        private List<EvidenceItemDto> evidence;
        private String aiExplanation;
        private boolean alreadyAppliedToJob;
    }

    // =========================================================================
    // Bulk Import (Excel / CSV)
    // =========================================================================

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ImportUploadResponse {
        private UUID importJobId;
        private String fileName;
        private String fileType;
        private int totalRows;
        private List<String> detectedHeaders;
        private Map<String, String> suggestedMapping;
    }

    @Data
    public static class ImportColumnMappingRequest {
        @NotNull(message = "Column mapping is required")
        private Map<String, String> columnMapping; // sourceHeader -> targetField (or custom:<fieldName>)
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ImportRowPreviewDto {
        private UUID rowId;
        private int rowNumber;
        private String rowStatus; // VALID | INVALID | DUPLICATE | IMPORTED
        private String errorMessage;
        private Map<String, String> mappedData;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ImportPreviewResponse {
        private UUID importJobId;
        private String fileName;
        private String status;
        private int totalRows;
        private int validRows;
        private int invalidRows;
        private int duplicateRows;
        private List<ImportRowPreviewDto> rows;
    }

    @Data
    public static class UpdateImportRowRequest {
        @NotNull(message = "Row data is required")
        private Map<String, String> mappedData;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ImportSummaryResponse {
        private UUID importJobId;
        private String fileName;
        private String status;
        private int totalRows;
        private int importedRows;
        private int invalidRows;
        private int duplicateRows;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ImportJobDto {
        private UUID id;
        private String fileName;
        private String fileType;
        private String status;
        private int totalRows;
        private int validRows;
        private int invalidRows;
        private int duplicateRows;
        private int importedRows;
        private String createdByName;
        private Instant createdAt;
    }

    @Data
    public static class UpdateCandidateStatusRequest {
        @NotBlank(message = "Recruitment status is required")
        private String recruitmentStatus;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateFieldDefinitionDto {
        private UUID id;
        private String fieldName;
        private String displayLabel;
        private String fieldType;
        private boolean required;
        private String defaultValue;
        private List<String> options;
        private boolean visible;
        private int displayOrder;
        private Instant createdAt;
    }

    @Data
    public static class SaveCandidateFieldDefinitionRequest {
        private String fieldName;
        @NotBlank(message = "Display label is required")
        private String displayLabel;
        private String fieldType;
        private boolean required;
        private String defaultValue;
        private List<String> options;
        private Boolean visible;
        private Integer displayOrder;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateTableColumnDto {
        private String key;
        private String label;
        private boolean visible;
        private int order;
        private boolean custom;
        private String fieldType;
    }

    @Data
    public static class SaveCandidateTableConfigRequest {
        @NotNull(message = "Columns configuration is required")
        private List<CandidateTableColumnDto> columns;
    }
}
