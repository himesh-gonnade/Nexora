package com.enterprise.platform.hiring.dto;

import com.enterprise.platform.hiring.*;
import jakarta.validation.constraints.NotBlank;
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
        private JobStatus status;
        private Instant publishedAt;
        private Instant createdAt;
        private long applicationCount;
        private Map<ApplicationStage, Long> stageCounts;
        private List<ApplicationFormField> applicationFormFields;
        private List<PipelineStageConfig> pipelineStages;
    }

    @Data
    public static class CandidateProfileRequest {
        private String fullName;
        private String phone;
        private String headline;
        private String summary;
        private String skills;
        private Integer experienceYears;
        private String location;
        private String resumeFilename;
        private String resumeUrl;
        private String linkedinUrl;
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
        private String headline;
        private String summary;
        private String skills;
        private Integer experienceYears;
        private String location;
        private String resumeFilename;
        private String resumeUrl;
        private String resumeContentType;
        private Long resumeSizeBytes;
        private Instant resumeUploadedAt;
        private boolean hasUploadedResume;
        private String linkedinUrl;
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
        private Integer candidateExperienceYears;
        private String candidateLocation;
        private String candidateLinkedinUrl;
        private ApplicationStage stage;
        private String currentStageKey;
        private String coverLetter;
        private String resumeSnapshotUrl;
        private String resumeFilename;
        private Long resumeSizeBytes;
        private boolean hasUploadedResume;
        private String hrNotes;
        private Instant appliedAt;
        private List<InterviewResponse> interviews;
        private OfferStatus offerStatus;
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
        private Integer rating;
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
    }

    @Data
    public static class SendOfferRequest {
        @NotNull(message = "Application ID is required")
        private UUID applicationId;
        @NotBlank(message = "Position title is required")
        private String positionTitle;
        @NotBlank(message = "Salary offered is required")
        private String salaryOffered;
        @NotNull(message = "Start date is required")
        private LocalDate startDate;
        private String terms;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OfferResponse {
        private UUID id;
        private UUID applicationId;
        private String companyName;
        private String candidateName;
        private String candidateEmail;
        private String positionTitle;
        private String salaryOffered;
        private LocalDate startDate;
        private String terms;
        private OfferStatus status;
        private Instant sentAt;
        private Instant respondedAt;
    }
}
