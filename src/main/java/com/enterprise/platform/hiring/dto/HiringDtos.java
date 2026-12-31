package com.enterprise.platform.hiring.dto;

import com.enterprise.platform.hiring.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public class HiringDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ApplicationFormField {
        @NotBlank(message = "Field key is required")
        private String key;
        @NotBlank(message = "Field label is required")
        private String label;
        @NotBlank(message = "Field type is required")
        private String type;
        private boolean required;
        private String placeholder;
        private String description;
        private List<String> options;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PipelineStageConfig {
        @NotBlank(message = "Stage key is required")
        private String key;
        @NotBlank(message = "Stage label is required")
        private String label;
        @NotNull(message = "Mapped stage is required")
        private ApplicationStage mappedStage;
    }

    @Data
    public static class UpdateJobPipelineRequest {
        @NotNull(message = "Pipeline stages are required")
        private List<PipelineStageConfig> pipelineStages;
    }

    @Data
    public static class CreateJobRequest {
        @NotBlank(message = "Job title is required")
        private String title;
        @NotBlank(message = "Description is required")
        private String description;
        private String requirements;
        private String responsibilities;
        private String requiredSkills;
        private String educationalQualifications;
        private String experienceRequirements;
        private LocalDate applicationDeadline;
        private Integer vacancies;
        private String location;
        @NotNull(message = "Employment type is required")
        private EmploymentType employmentType;
        private String salaryRange;
        private BigDecimal salaryMin;
        private BigDecimal salaryMax;
        private String salaryCurrency;
        private SalaryFrequency salaryFrequency;
        private UUID departmentId;
        private JobStatus status;
        private List<ApplicationFormField> applicationFormFields;
        private List<PipelineStageConfig> pipelineStages;
    }

    @Data
    public static class UpdateJobStatusRequest {
        @NotNull(message = "Status is required")
        private JobStatus status;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class JobResponse {
        private UUID id;
        private UUID companyId;
        private String companyName;
        private String companyIndustry;
        private String companySize;
        private String companyDomain;
        private UUID departmentId;
        private String departmentName;
        private String title;
        private String description;
        private String requirements;
        private String responsibilities;
        private String requiredSkills;
        private String educationalQualifications;
        private String experienceRequirements;
        private LocalDate applicationDeadline;
        private Integer vacancies;
        private String location;
        private EmploymentType employmentType;
        private String salaryRange;
        private BigDecimal salaryMin;
        private BigDecimal salaryMax;
        private String salaryCurrency;
        private SalaryFrequency salaryFrequency;
        private JobStatus status;
        private Instant publishedAt;
        private Instant createdAt;
        private long applicationCount;
        private long newApplications;
        private long newApplicationsToday;
        private Map<ApplicationStage, Long> stageCounts;
        private List<ApplicationFormField> applicationFormFields;
        private List<PipelineStageConfig> pipelineStages;
    }

    @Data
    public static class CandidateProfileRequest {
        private String fullName;
        private String email;
        private String phone;
        private String address;
        private String city;
        private String state;
        private String country;
        private String postalCode;
        private String headline;
        private String summary;
        private String skills;
        private String primarySkills;
        private Integer experienceYears;
        private Integer relevantExperienceYears;
        private String currentDesignation;
        private String preferredRole;
        private String currentCompany;
        private EmploymentType employmentTypePreference;
        private Double currentCtc;
        private Double expectedCtc;
        private Boolean ctcNegotiable;
        private String noticePeriod;
        private Integer noticePeriodDays;
        private LocalDate earliestJoiningDate;
        private Boolean servingNoticePeriod;
        private String educationalQualification;
        private String specialization;
        private String certifications;
        private String location;
        private String resumeFilename;
        private String resumeUrl;
        private String linkedinUrl;
        private String portfolioUrl;
        private Integer graduationYear;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateProfileResponse {
        private UUID userId;
        private String fullName;
        private String email;
        private String phone;
        private String address;
        private String city;
        private String state;
        private String country;
        private String postalCode;
        private String headline;
        private String summary;
        private String skills;
        private String primarySkills;
        private Integer experienceYears;
        private Integer relevantExperienceYears;
        private String currentDesignation;
        private String preferredRole;
        private String currentCompany;
        private EmploymentType employmentTypePreference;
        private Double currentCtc;
        private Double expectedCtc;
        private Boolean ctcNegotiable;
        private String noticePeriod;
        private Integer noticePeriodDays;
        private LocalDate earliestJoiningDate;
        private Boolean servingNoticePeriod;
        private String educationalQualification;
        private String specialization;
        private String certifications;
        private String location;
        private String resumeFilename;
        private String resumeUrl;
        private String resumeContentType;
        private Long resumeSizeBytes;
        private Instant resumeUploadedAt;
        private boolean hasUploadedResume;
        private String linkedinUrl;
        private String portfolioUrl;
        private Integer graduationYear;
        private int profileCompletionPercent;
        private boolean profileComplete;
        private List<String> completedSections;
        private List<String> incompleteSections;
        private List<String> missingMandatoryFields;
    }

    @Data
    public static class ApplyJobRequest {
        private String coverLetter;
        private Map<String, String> formResponses;
    }

    @Data
    public static class UpdateApplicationStageRequest {
        @NotNull(message = "Stage is required")
        private ApplicationStage stage;
        private String stageKey;
        private String hrNotes;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ApplicationResponse {
        private UUID id;
        private UUID companyId;
        private String companyName;
        private UUID jobId;
        private String jobTitle;
        private UUID candidateId;
        private String candidateName;
        private String candidateEmail;
        private String candidatePhone;
        private String candidateHeadline;
        private String candidateSummary;
        private String candidateSkills;
        private String candidatePrimarySkills;
        private Integer candidateExperienceYears;
        private Integer candidateRelevantExperienceYears;
        private String candidateCurrentDesignation;
        private String candidatePreferredRole;
        private String candidateCurrentCompany;
        private EmploymentType candidateEmploymentTypePreference;
        private Double candidateCurrentCtc;
        private Double candidateExpectedCtc;
        private Boolean candidateCtcNegotiable;
        private String candidateNoticePeriod;
        private Integer candidateNoticePeriodDays;
        private LocalDate candidateEarliestJoiningDate;
        private Boolean candidateServingNoticePeriod;
        private String candidateEducationalQualification;
        private String candidateSpecialization;
        private String candidateCertifications;
        private String candidateLocation;
        private String candidateLinkedinUrl;
        private ApplicationStage stage;
        private String currentStageKey;
        private String coverLetter;
        private String resumeSnapshotUrl;
        private String resumeFilename;
        private String resumeContentType;
        private Long resumeSizeBytes;
        private Instant resumeUploadedAt;
        private boolean hasUploadedResume;
        private String hrNotes;
        private Instant appliedAt;
        private List<InterviewResponse> interviews;
        private OfferStatus offerStatus;
        private OfferResponse offer;
        private Map<String, String> formResponses;
        private List<ApplicationFormField> applicationFormFields;
        private List<PipelineStageConfig> pipelineStages;
    }

    @Data
    public static class ScheduleInterviewRequest {
        @NotNull(message = "Application ID is required")
        private UUID applicationId;
        @NotBlank(message = "Interview title is required")
        private String title;
        @NotNull(message = "Interview type is required")
        private InterviewType interviewType;
        private String interviewMode;
        @NotNull(message = "Scheduled time is required")
        private Instant scheduledAt;
        private Integer durationMinutes = 45;
        private String meetingLink;
        private String location;
        private String interviewerName;
        private String interviewerEmail;
        private String instructions;
        private String stageKey;
    }

    @Data
    public static class RescheduleInterviewRequest {
        @NotNull(message = "Scheduled time is required")
        private Instant scheduledAt;
        private Integer durationMinutes;
        private String interviewMode;
        private String meetingLink;
        private String location;
        private String interviewerName;
        private String interviewerEmail;
        private String instructions;
    }

    @Data
    public static class CancelInterviewRequest {
        private String reason;
    }

    @Data
    public static class InterviewFeedbackRequest {
        @NotNull(message = "Status is required")
        private InterviewStatus status;
        private String feedback;
        @Min(value = 1, message = "Rating must be between 1 and 10")
        @Max(value = 10, message = "Rating must be between 1 and 10")
        private Integer rating;
        private InterviewOutcome outcome;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class InterviewResponse {
        private UUID id;
        private UUID applicationId;
        private UUID jobId;
        private String jobTitle;
        private String companyName;
        private String candidateName;
        private String candidateEmail;
        private ApplicationStage applicationStage;
        private String stageKey;
        private String title;
        private InterviewType interviewType;
        private String interviewMode;
        private Instant scheduledAt;
        private Integer durationMinutes;
        private String meetingLink;
        private String location;
        private String interviewerName;
        private String interviewerEmail;
        private String instructions;
        private InterviewStatus status;
        private String feedback;
        private Integer rating;
        private InterviewOutcome outcome;
    }

    @Data
    public static class SendOfferRequest {
        @NotNull(message = "Application ID is required")
        private UUID applicationId;
        @NotBlank(message = "Position title is required")
        private String positionTitle;
        @NotBlank(message = "Salary offered is required")
        private String salaryOffered;
        private BigDecimal salaryAmount;
        private String salaryCurrency;
        private SalaryFrequency salaryFrequency;
        @NotNull(message = "Start date is required")
        private LocalDate startDate;
        private String terms;
    }

    @Data
    public static class RespondOfferRequest {
        private String rejectionReason;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ApplicationFilterCriteria {
        private String search;
        private List<String> designations;
        private String preferredRole;
        private String currentCompany;
        private Integer minExperience;
        private Integer maxExperience;
        private Integer minRelevantExperience;
        private Integer maxRelevantExperience;
        private EmploymentType employmentTypePreference;
        private Double minCurrentCtc;
        private Double maxCurrentCtc;
        private Double minExpectedCtc;
        private Double maxExpectedCtc;
        private Boolean ctcNegotiable;
        private List<String> noticePeriods;
        private LocalDate earliestJoiningBefore;
        private Boolean servingNoticePeriod;
        private List<String> skills;
        private List<String> primarySkills;
        private String educationalQualification;
        private String specialization;
        private String certifications;
        private UUID jobId;
        private String jobCode;
        private String jobTitle;
        private List<ApplicationStage> stages;
        private String pipelineStageKey;
        private LocalDate appliedFrom;
        private LocalDate appliedTo;
        private String customFieldsJson;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OfferResponse {
        private UUID id;
        private UUID applicationId;
        private UUID companyId;
        private UUID jobId;
        private String jobTitle;
        private UUID candidateId;
        private String companyName;
        private String candidateName;
        private String candidateEmail;
        private String positionTitle;
        private String salaryOffered;
        private BigDecimal salaryAmount;
        private String salaryCurrency;
        private SalaryFrequency salaryFrequency;
        private LocalDate startDate;
        private String terms;
        private OfferStatus status;
        private Instant sentAt;
        private Instant respondedAt;
        private String rejectionReason;
        private String offerType;
        private String fileName;
        private String fileContentType;
        private Long fileSizeBytes;
        private Instant uploadedAt;
        private boolean hasUploadedFile;
        private Integer versionNumber;
        private Instant viewedAt;
        private boolean activeAcceptedOffer;
        private boolean blockedByOtherActiveOffer;
        private String activeOfferCompanyName;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class InterviewAvailabilityResponse {
        private boolean available;
        private String conflictMessage;
        private String conflictingInterviewTitle;
        private Instant conflictingStart;
        private Instant conflictingEnd;
        private List<Instant> suggestedSlots;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandidateNotificationResponse {
        private UUID id;
        private UUID companyId;
        private String companyName;
        private UUID interviewId;
        private UUID applicationId;
        private String notificationType;
        private String title;
        private String message;
        private String jobTitle;
        private Instant scheduledAt;
        private Integer durationMinutes;
        private String interviewMode;
        private String interviewType;
        private String meetingLink;
        private String location;
        private String interviewerName;
        private String instructions;
        private String contactInfo;
        private boolean read;
        private Instant readAt;
        private Instant createdAt;
    }
}
