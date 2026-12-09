package com.enterprise.platform.hiring;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.Department;
import com.enterprise.platform.company.DepartmentRepository;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.dto.HiringDtos.*;
import com.enterprise.platform.onboarding.OnboardingService;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class HiringService {

    private final JobOpeningRepository jobOpeningRepository;
    private final CandidateProfileRepository candidateProfileRepository;
    private final JobApplicationRepository applicationRepository;
    private final InterviewRepository interviewRepository;
    private final OfferLetterRepository offerLetterRepository;
    private final CompanyRepository companyRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final OnboardingService onboardingService;
    private final AuditService auditService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    // =========================================================================
    // HR / Company-Scoped Operations
    // =========================================================================

    @Transactional(readOnly = true)
    public List<JobResponse> listCompanyJobs() {
        UUID companyId = TenantContext.requireCompanyId();
        List<JobOpening> jobs = jobOpeningRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        List<JobApplication> apps = applicationRepository.findAllByCompanyIdOrderByAppliedAtDesc(companyId);
        Map<UUID, List<JobApplication>> appsByJob = apps.stream()
                .collect(Collectors.groupingBy(a -> a.getJob().getId()));
        return jobs.stream()
                .map(j -> toJobResponse(j, appsByJob.getOrDefault(j.getId(), List.of())))
                .toList();
    }

    @Transactional(readOnly = true)
    public JobResponse getCompanyJob(UUID jobId) {
        UUID companyId = TenantContext.requireCompanyId();
        JobOpening job = jobOpeningRepository.findByIdAndCompanyId(jobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));
        List<JobApplication> apps = applicationRepository.findAllByCompanyIdOrderByAppliedAtDesc(companyId).stream()
                .filter(a -> a.getJob().getId().equals(jobId))
                .toList();
        return toJobResponse(job, apps);
    }

    @Transactional
    public JobResponse createJob(CreateJobRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        User creator = userRepository.findById(actor.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));

        Department dept = null;
        if (request.getDepartmentId() != null) {
            dept = departmentRepository.findByIdAndCompanyId(request.getDepartmentId(), companyId)
                    .orElseThrow(() -> ApiException.badRequest("Department does not belong to your company"));
        }

        JobStatus initialStatus = request.getStatus() == JobStatus.PUBLISHED ? JobStatus.PUBLISHED : JobStatus.DRAFT;

        JobOpening job = jobOpeningRepository.save(JobOpening.builder()
                .company(company)
                .department(dept)
                .createdBy(creator)
                .title(request.getTitle().trim())
                .description(request.getDescription().trim())
                .requirements(request.getRequirements())
                .responsibilities(request.getResponsibilities())
                .requiredSkills(request.getRequiredSkills())
                .educationalQualifications(request.getEducationalQualifications())
                .experienceRequirements(request.getExperienceRequirements())
                .applicationDeadline(request.getApplicationDeadline())
                .vacancies(request.getVacancies() != null && request.getVacancies() > 0 ? request.getVacancies() : 1)
                .location(request.getLocation())
                .employmentType(request.getEmploymentType())
                .salaryRange(request.getSalaryRange())
                .status(initialStatus)
                .publishedAt(initialStatus == JobStatus.PUBLISHED ? Instant.now() : null)
                .applicationFormSchema(serializeFormFields(request.getApplicationFormFields()))
                .pipelineStages(serializePipelineStages(request.getPipelineStages()))
                .build());

        auditService.log(companyId, actor.getId(), actor.getEmail(), "JOB_CREATED", "JOB_OPENING",
                job.getId().toString(), "Created job: " + job.getTitle(), null);

        return toJobResponse(job);
    }

    @Transactional
    public JobResponse updateJob(UUID jobId, CreateJobRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        JobOpening job = jobOpeningRepository.findByIdAndCompanyId(jobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));

        Department dept = null;
        if (request.getDepartmentId() != null) {
            dept = departmentRepository.findByIdAndCompanyId(request.getDepartmentId(), companyId)
                    .orElseThrow(() -> ApiException.badRequest("Department does not belong to your company"));
        }

        job.setDepartment(dept);
        job.setTitle(request.getTitle().trim());
        job.setDescription(request.getDescription().trim());
        job.setRequirements(request.getRequirements());
        job.setResponsibilities(request.getResponsibilities());
        job.setRequiredSkills(request.getRequiredSkills());
        job.setEducationalQualifications(request.getEducationalQualifications());
        job.setExperienceRequirements(request.getExperienceRequirements());
        job.setApplicationDeadline(request.getApplicationDeadline());
        if (request.getVacancies() != null && request.getVacancies() > 0) {
            job.setVacancies(request.getVacancies());
        }
        job.setLocation(request.getLocation());
        job.setEmploymentType(request.getEmploymentType());
        job.setSalaryRange(request.getSalaryRange());
        job.setApplicationFormSchema(serializeFormFields(request.getApplicationFormFields()));
        if (request.getPipelineStages() != null) {
            job.setPipelineStages(serializePipelineStages(request.getPipelineStages()));
        }

        JobOpening saved = jobOpeningRepository.save(job);
        auditService.log(companyId, actor.getId(), actor.getEmail(), "JOB_UPDATED", "JOB_OPENING",
                saved.getId().toString(), "Updated job: " + saved.getTitle(), null);
        return toJobResponse(saved);
    }

    @Transactional
    public JobResponse updateJobStatus(UUID jobId, JobStatus status, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        JobOpening job = jobOpeningRepository.findByIdAndCompanyId(jobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));

        job.setStatus(status);
        if (status == JobStatus.PUBLISHED && job.getPublishedAt() == null) {
            job.setPublishedAt(Instant.now());
        } else if (status == JobStatus.CLOSED) {
            job.setClosedAt(Instant.now());
        }

        JobOpening saved = jobOpeningRepository.save(job);
        auditService.log(companyId, actor.getId(), actor.getEmail(), "JOB_STATUS_UPDATED", "JOB_OPENING",
                saved.getId().toString(), "Job status set to " + status.name(), null);
        return toJobResponse(saved);
    }

    @Transactional
    public JobResponse updateJobPipeline(UUID jobId, UpdateJobPipelineRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        JobOpening job = jobOpeningRepository.findByIdAndCompanyId(jobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));

        job.setPipelineStages(serializePipelineStages(request.getPipelineStages()));
        JobOpening saved = jobOpeningRepository.save(job);

        auditService.log(companyId, actor.getId(), actor.getEmail(), "JOB_PIPELINE_UPDATED", "JOB_OPENING",
                saved.getId().toString(), "Updated selection pipeline (" + request.getPipelineStages().size() + " stages)", null);
        return toJobResponse(saved);
    }

    @Transactional
    public void deleteJob(UUID jobId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        JobOpening job = jobOpeningRepository.findByIdAndCompanyId(jobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));
        jobOpeningRepository.delete(job);
        auditService.log(companyId, actor.getId(), actor.getEmail(), "JOB_DELETED", "JOB_OPENING",
                jobId.toString(), "Deleted job: " + job.getTitle(), null);
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> listCompanyApplications() {
        UUID companyId = TenantContext.requireCompanyId();
        List<JobApplication> apps = applicationRepository.findAllByCompanyIdOrderByAppliedAtDesc(companyId);
        Map<UUID, List<Interview>> interviewsByApp = interviewRepository.findAllByCompanyIdOrderByScheduledAtAsc(companyId)
                .stream()
                .collect(Collectors.groupingBy(i -> i.getApplication().getId()));
        Map<UUID, OfferStatus> offerStatusByApp = offerLetterRepository.findAllByCompanyIdOrderBySentAtDesc(companyId)
                .stream()
                .collect(Collectors.toMap(o -> o.getApplication().getId(), OfferLetter::getStatus, (a, b) -> a));

        return apps.stream()
                .map(a -> toApplicationResponse(
                        a,
                        candidateProfileRepository.findByUserId(a.getCandidate().getId()).orElse(null),
                        interviewsByApp.getOrDefault(a.getId(), List.of()),
                        offerStatusByApp.get(a.getId())
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public ApplicationResponse getCompanyApplication(UUID applicationId) {
        UUID companyId = TenantContext.requireCompanyId();
        JobApplication app = applicationRepository.findByIdAndCompanyId(applicationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Application not found"));
        return toApplicationResponse(app);
    }

    @Transactional
    public ApplicationResponse updateApplicationStage(
            UUID applicationId,
            UpdateApplicationStageRequest request,
            UserPrincipal actor
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        JobApplication app = applicationRepository.findByIdAndCompanyId(applicationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Application not found"));

        if (request.getStageKey() != null && !request.getStageKey().isBlank()) {
            // Flexible pipeline transition: allow moving between configured stages (except out of HIRED)
            if (app.getStage() == ApplicationStage.HIRED && request.getStage() != ApplicationStage.HIRED) {
                throw ApiException.badRequest("Cannot change stage of an already HIRED candidate");
            }
            app.setCurrentStageKey(request.getStageKey().trim());
        } else {
            validateStageTransition(app.getStage(), request.getStage());
            app.setCurrentStageKey(request.getStage().name().toLowerCase(Locale.ROOT));
        }

        app.setStage(request.getStage());
        if (request.getHrNotes() != null) {
            app.setHrNotes(request.getHrNotes());
        }
        JobApplication saved = applicationRepository.save(app);

        auditService.log(companyId, actor.getId(), actor.getEmail(), "APPLICATION_STAGE_UPDATED",
                "JOB_APPLICATION", saved.getId().toString(), "Stage set to " + request.getStage().name(), null);
        return toApplicationResponse(saved);
    }

    @Transactional
    public void deleteApplication(UUID applicationId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        JobApplication app = applicationRepository.findByIdAndCompanyId(applicationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Application not found"));
        String candidateName = app.getCandidate().getFullName();
        applicationRepository.delete(app);
        auditService.log(companyId, actor.getId(), actor.getEmail(), "APPLICATION_DELETED",
                "JOB_APPLICATION", applicationId.toString(), "Deleted application for: " + candidateName, null);
    }

    private void validateStageTransition(ApplicationStage current, ApplicationStage target) {
        if (current == target) {
            return;
        }
        boolean valid = switch (current) {
            case APPLIED -> target == ApplicationStage.SCREENING || target == ApplicationStage.REJECTED;
            case SCREENING -> target == ApplicationStage.INTERVIEW || target == ApplicationStage.REJECTED;
            case INTERVIEW -> target == ApplicationStage.SELECTED || target == ApplicationStage.REJECTED;
            case SELECTED -> target == ApplicationStage.OFFERED || target == ApplicationStage.REJECTED;
            case OFFERED -> target == ApplicationStage.HIRED || target == ApplicationStage.REJECTED;
            case HIRED, REJECTED -> false;
        };
        if (!valid) {
            throw ApiException.badRequest(
                    "Invalid stage transition from " + current + " to " + target
                            + ". Follow the selection workflow: APPLIED -> SCREENING -> INTERVIEW -> SELECTED -> OFFERED -> HIRED."
            );
        }
    }

    @Transactional(readOnly = true)
    public List<InterviewResponse> listCompanyInterviews() {
        UUID companyId = TenantContext.requireCompanyId();
        return interviewRepository.findAllByCompanyIdOrderByScheduledAtAsc(companyId).stream()
                .map(this::toInterviewResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public InterviewResponse getCompanyInterview(UUID interviewId) {
        UUID companyId = TenantContext.requireCompanyId();
        Interview interview = interviewRepository.findByIdAndCompanyId(interviewId, companyId)
                .orElseThrow(() -> ApiException.notFound("Interview not found"));
        return toInterviewResponse(interview);
    }

    @Transactional
    public InterviewResponse scheduleInterview(ScheduleInterviewRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        JobApplication app = applicationRepository.findByIdAndCompanyId(request.getApplicationId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Application not found"));

        if (app.getStage() != ApplicationStage.INTERVIEW) {
            throw ApiException.badRequest(
                    "Only candidates selected for INTERVIEW stage can have interviews scheduled"
            );
        }

        String normalizedTitle = request.getTitle().trim();
        boolean duplicateActive = interviewRepository.findAllByApplicationIdOrderByScheduledAtAsc(app.getId()).stream()
                .anyMatch(existing ->
                        (existing.getStatus() == InterviewStatus.SCHEDULED || existing.getStatus() == InterviewStatus.RESCHEDULED)
                                && existing.getTitle().equalsIgnoreCase(normalizedTitle)
                                && existing.getScheduledAt().equals(request.getScheduledAt()));
        if (duplicateActive) {
            throw ApiException.conflict("An identical active interview is already scheduled for this candidate");
        }

        User scheduler = userRepository.findById(actor.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));

        String mode = (request.getInterviewMode() != null && !request.getInterviewMode().isBlank())
                ? request.getInterviewMode().trim().toUpperCase(Locale.ROOT)
                : "ONLINE";

        Interview interview = interviewRepository.save(Interview.builder()
                .company(app.getCompany())
                .application(app)
                .scheduledBy(scheduler)
                .title(normalizedTitle)
                .interviewType(request.getInterviewType())
                .interviewMode(mode)
                .scheduledAt(request.getScheduledAt())
                .durationMinutes(request.getDurationMinutes() != null ? request.getDurationMinutes() : 45)
                .meetingLink(request.getMeetingLink())
                .location(request.getLocation())
                .interviewerName(request.getInterviewerName())
                .interviewerEmail(request.getInterviewerEmail())
                .instructions(request.getInstructions())
                .status(InterviewStatus.SCHEDULED)
                .build());

        auditService.log(companyId, actor.getId(), actor.getEmail(), "INTERVIEW_SCHEDULED",
                "INTERVIEW", interview.getId().toString(), "Scheduled interview: " + interview.getTitle(), null);

        return toInterviewResponse(interview);
    }

    @Transactional
    public InterviewResponse rescheduleInterview(
            UUID interviewId,
            RescheduleInterviewRequest request,
            UserPrincipal actor
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        Interview interview = interviewRepository.findByIdAndCompanyId(interviewId, companyId)
                .orElseThrow(() -> ApiException.notFound("Interview not found"));

        if (interview.getStatus() == InterviewStatus.COMPLETED || interview.getStatus() == InterviewStatus.CANCELLED) {
            throw ApiException.badRequest("Only scheduled or rescheduled interviews can be rescheduled");
        }

        interview.setScheduledAt(request.getScheduledAt());
        if (request.getDurationMinutes() != null) {
            interview.setDurationMinutes(request.getDurationMinutes());
        }
        if (request.getInterviewMode() != null && !request.getInterviewMode().isBlank()) {
            interview.setInterviewMode(request.getInterviewMode().trim().toUpperCase(Locale.ROOT));
        }
        if (request.getMeetingLink() != null) {
            interview.setMeetingLink(request.getMeetingLink());
        }
        if (request.getLocation() != null) {
            interview.setLocation(request.getLocation());
        }
        if (request.getInterviewerName() != null) {
            interview.setInterviewerName(request.getInterviewerName());
        }
        if (request.getInterviewerEmail() != null) {
            interview.setInterviewerEmail(request.getInterviewerEmail());
        }
        if (request.getInstructions() != null) {
            interview.setInstructions(request.getInstructions());
        }
        interview.setStatus(InterviewStatus.RESCHEDULED);

        Interview saved = interviewRepository.save(interview);
        auditService.log(companyId, actor.getId(), actor.getEmail(), "INTERVIEW_RESCHEDULED",
                "INTERVIEW", saved.getId().toString(), "Rescheduled interview: " + saved.getTitle(), null);
        return toInterviewResponse(saved);
    }

    @Transactional
    public InterviewResponse cancelInterview(UUID interviewId, String reason, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Interview interview = interviewRepository.findByIdAndCompanyId(interviewId, companyId)
                .orElseThrow(() -> ApiException.notFound("Interview not found"));

        if (interview.getStatus() == InterviewStatus.COMPLETED) {
            throw ApiException.badRequest("Completed interviews cannot be cancelled");
        }

        interview.setStatus(InterviewStatus.CANCELLED);
        if (reason != null && !reason.isBlank()) {
            interview.setFeedback(reason.trim());
        }
        Interview saved = interviewRepository.save(interview);
        auditService.log(companyId, actor.getId(), actor.getEmail(), "INTERVIEW_CANCELLED",
                "INTERVIEW", saved.getId().toString(), "Cancelled interview: " + saved.getTitle(), null);
        return toInterviewResponse(saved);
    }

    @Transactional
    public void deleteInterview(UUID interviewId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Interview interview = interviewRepository.findByIdAndCompanyId(interviewId, companyId)
                .orElseThrow(() -> ApiException.notFound("Interview not found"));
        String title = interview.getTitle();
        interviewRepository.delete(interview);
        auditService.log(companyId, actor.getId(), actor.getEmail(), "INTERVIEW_DELETED",
                "INTERVIEW", interviewId.toString(), "Deleted interview: " + title, null);
    }

    @Transactional
    public InterviewResponse recordInterviewFeedback(
            UUID interviewId,
            InterviewFeedbackRequest request,
            UserPrincipal actor
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        Interview interview = interviewRepository.findByIdAndCompanyId(interviewId, companyId)
                .orElseThrow(() -> ApiException.notFound("Interview not found"));

        interview.setStatus(request.getStatus());
        interview.setFeedback(request.getFeedback());
        interview.setRating(request.getRating());
        Interview saved = interviewRepository.save(interview);

        auditService.log(companyId, actor.getId(), actor.getEmail(), "INTERVIEW_FEEDBACK_RECORDED",
                "INTERVIEW", saved.getId().toString(), "Status: " + request.getStatus().name(), null);

        return toInterviewResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<OfferResponse> listCompanyOffers() {
        UUID companyId = TenantContext.requireCompanyId();
        return offerLetterRepository.findAllByCompanyIdOrderBySentAtDesc(companyId).stream()
                .map(this::toOfferResponse)
                .toList();
    }

    @Transactional
    public OfferResponse sendOffer(SendOfferRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        JobApplication app = applicationRepository.findByIdAndCompanyId(request.getApplicationId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Application not found"));

        if (app.getStage() != ApplicationStage.SELECTED) {
            throw ApiException.badRequest("Only candidates in SELECTED stage can receive an offer letter");
        }

        if (offerLetterRepository.findByApplicationId(app.getId()).isPresent()) {
            throw ApiException.conflict("An offer letter has already been issued for this application");
        }

        User issuer = userRepository.findById(actor.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));

        OfferLetter offer = offerLetterRepository.save(OfferLetter.builder()
                .company(app.getCompany())
                .application(app)
                .issuedBy(issuer)
                .positionTitle(request.getPositionTitle().trim())
                .salaryOffered(request.getSalaryOffered().trim())
                .startDate(request.getStartDate())
                .terms(request.getTerms())
                .status(OfferStatus.PENDING)
                .sentAt(Instant.now())
                .build());

        app.setStage(ApplicationStage.OFFERED);
        applicationRepository.save(app);

        auditService.log(companyId, actor.getId(), actor.getEmail(), "OFFER_SENT",
                "OFFER_LETTER", offer.getId().toString(), "Sent offer for " + offer.getPositionTitle(), null);

        return toOfferResponse(offer);
    }

    // =========================================================================
    // Candidate Global Self-Service Operations
    // =========================================================================

    @Transactional(readOnly = true)
    public CandidateProfileResponse getCandidateProfile(UserPrincipal principal) {
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));
        CandidateProfile profile = candidateProfileRepository.findByUserId(user.getId()).orElse(null);
        return toCandidateProfileResponse(user, profile);
    }

    private static final long MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024;
    private static final Set<String> ALLOWED_RESUME_EXTENSIONS = Set.of(".pdf", ".doc", ".docx");

    public record ResumeFilePayload(byte[] data, String filename, String contentType) {}

    @Transactional
    public CandidateProfileResponse updateCandidateProfile(CandidateProfileRequest request, UserPrincipal principal) {
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));

        boolean userChanged = false;
        if (request.getFullName() != null && !request.getFullName().isBlank()) {
            user.setFullName(request.getFullName().trim());
            userChanged = true;
        }
        if (request.getPhone() != null) {
            user.setPhone(request.getPhone().trim());
            userChanged = true;
        }
        if (userChanged) {
            userRepository.save(user);
        }

        CandidateProfile profile = candidateProfileRepository.findByUserId(user.getId())
                .orElseGet(() -> CandidateProfile.builder().user(user).build());

        profile.setHeadline(request.getHeadline());
        profile.setSummary(request.getSummary());
        profile.setSkills(request.getSkills());
        profile.setExperienceYears(request.getExperienceYears());
        profile.setLocation(request.getLocation());
        if (request.getResumeFilename() != null && profile.getResumeData() == null) {
            profile.setResumeFilename(request.getResumeFilename());
        }
        profile.setResumeUrl(request.getResumeUrl());
        profile.setLinkedinUrl(request.getLinkedinUrl());

        CandidateProfile saved = candidateProfileRepository.save(profile);
        return toCandidateProfileResponse(user, saved);
    }

    @Transactional
    public CandidateProfileResponse uploadCandidateResume(MultipartFile file, UserPrincipal principal) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Please select a resume file to upload");
        }
        if (file.getSize() > MAX_RESUME_SIZE_BYTES) {
            throw ApiException.badRequest("Resume file size must not exceed 5 MB");
        }

        String originalFilename = file.getOriginalFilename() != null ? file.getOriginalFilename().trim() : "resume.pdf";
        String lowerName = originalFilename.toLowerCase(Locale.ROOT);
        boolean validExt = ALLOWED_RESUME_EXTENSIONS.stream().anyMatch(lowerName::endsWith);
        if (!validExt) {
            throw ApiException.badRequest("Unsupported resume format. Please upload a PDF, DOC, or DOCX file.");
        }

        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));
        CandidateProfile profile = candidateProfileRepository.findByUserId(user.getId())
                .orElseGet(() -> CandidateProfile.builder().user(user).build());

        try {
            profile.setResumeData(file.getBytes());
        } catch (IOException e) {
            throw ApiException.badRequest("Failed to read uploaded resume file");
        }
        profile.setResumeFilename(originalFilename);
        profile.setResumeContentType(
                file.getContentType() != null ? file.getContentType() : "application/octet-stream"
        );
        profile.setResumeSizeBytes(file.getSize());
        profile.setResumeUploadedAt(Instant.now());

        CandidateProfile saved = candidateProfileRepository.save(profile);
        return toCandidateProfileResponse(user, saved);
    }

    @Transactional
    public CandidateProfileResponse deleteCandidateResume(UserPrincipal principal) {
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));
        CandidateProfile profile = candidateProfileRepository.findByUserId(user.getId())
                .orElseThrow(() -> ApiException.notFound("Candidate profile not found"));

        profile.setResumeData(null);
        profile.setResumeFilename(null);
        profile.setResumeContentType(null);
        profile.setResumeSizeBytes(null);
        profile.setResumeUploadedAt(null);

        CandidateProfile saved = candidateProfileRepository.save(profile);
        return toCandidateProfileResponse(user, saved);
    }

    @Transactional(readOnly = true)
    public ResumeFilePayload getCandidateResumeFile(UserPrincipal principal) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(principal.getId())
                .orElseThrow(() -> ApiException.notFound("Candidate profile not found"));
        if (profile.getResumeData() == null || profile.getResumeData().length == 0) {
            throw ApiException.notFound("No uploaded resume file found");
        }
        return new ResumeFilePayload(
                profile.getResumeData(),
                profile.getResumeFilename() != null ? profile.getResumeFilename() : "resume.pdf",
                profile.getResumeContentType() != null ? profile.getResumeContentType() : "application/octet-stream"
        );
    }

    @Transactional(readOnly = true)
    public ResumeFilePayload getApplicationResumeFile(UUID applicationId) {
        UUID companyId = TenantContext.requireCompanyId();
        JobApplication app = applicationRepository.findByIdAndCompanyId(applicationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Application not found"));
        CandidateProfile profile = candidateProfileRepository.findByUserId(app.getCandidate().getId())
                .orElseThrow(() -> ApiException.notFound("Candidate has not uploaded a resume file"));
        if (profile.getResumeData() == null || profile.getResumeData().length == 0) {
            throw ApiException.notFound("Candidate has not uploaded a resume file");
        }
        String filename = profile.getResumeFilename() != null
                ? profile.getResumeFilename()
                : (app.getResumeSnapshotFilename() != null ? app.getResumeSnapshotFilename() : "resume.pdf");
        return new ResumeFilePayload(
                profile.getResumeData(),
                filename,
                profile.getResumeContentType() != null ? profile.getResumeContentType() : "application/octet-stream"
        );
    }

    @Transactional(readOnly = true)
    public List<JobResponse> listPublishedJobs() {
        return jobOpeningRepository.findAllByStatusOrderByPublishedAtDesc(JobStatus.PUBLISHED).stream()
                .map(this::toJobResponse)
                .toList();
    }

    @Transactional
    public ApplicationResponse applyForJob(UUID jobId, ApplyJobRequest request, UserPrincipal principal) {
        JobOpening job = jobOpeningRepository.findById(jobId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));
        if (job.getStatus() != JobStatus.PUBLISHED) {
            throw ApiException.badRequest("This job opening is not accepting applications");
        }
        if (applicationRepository.existsByJobIdAndCandidateId(jobId, principal.getId())) {
            throw ApiException.conflict("You have already applied for this job");
        }

        User candidate = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("Candidate user not found"));
        CandidateProfile profile = candidateProfileRepository.findByUserId(candidate.getId()).orElse(null);

        List<ApplicationFormField> formFields = deserializeFormFields(job.getApplicationFormSchema());
        Map<String, String> submittedResponses = request != null && request.getFormResponses() != null
                ? request.getFormResponses()
                : Map.of();
        for (ApplicationFormField field : formFields) {
            if (field.isRequired()) {
                String val = submittedResponses.get(field.getKey());
                if (val == null || val.isBlank()) {
                    throw ApiException.badRequest("Required application field is missing: " + field.getLabel());
                }
            }
        }

        JobApplication app = applicationRepository.save(JobApplication.builder()
                .company(job.getCompany())
                .job(job)
                .candidate(candidate)
                .stage(ApplicationStage.APPLIED)
                .coverLetter(request != null ? request.getCoverLetter() : null)
                .resumeSnapshotUrl(profile != null ? profile.getResumeUrl() : null)
                .resumeSnapshotFilename(profile != null ? profile.getResumeFilename() : null)
                .formResponses(serializeFormResponses(submittedResponses))
                .appliedAt(Instant.now())
                .build());

        auditService.log(job.getCompany().getId(), candidate.getId(), candidate.getEmail(),
                "CANDIDATE_APPLIED", "JOB_APPLICATION", app.getId().toString(),
                "Applied to job: " + job.getTitle(), null);

        return toApplicationResponse(app);
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> listCandidateApplications(UserPrincipal principal) {
        return applicationRepository.findAllByCandidateIdOrderByAppliedAtDesc(principal.getId()).stream()
                .map(this::toApplicationResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<InterviewResponse> listCandidateInterviews(UserPrincipal principal) {
        return interviewRepository.findAllByApplicationCandidateIdOrderByScheduledAtAsc(principal.getId()).stream()
                .map(this::toInterviewResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<OfferResponse> listCandidateOffers(UserPrincipal principal) {
        return offerLetterRepository.findAllByApplicationCandidateIdOrderBySentAtDesc(principal.getId()).stream()
                .map(this::toOfferResponse)
                .toList();
    }

    @Transactional
    public OfferResponse respondToOffer(UUID offerId, OfferStatus decision, UserPrincipal principal) {
        if (decision != OfferStatus.ACCEPTED && decision != OfferStatus.DECLINED) {
            throw ApiException.badRequest("Offer decision must be ACCEPTED or DECLINED");
        }

        OfferLetter offer = offerLetterRepository.findById(offerId)
                .orElseThrow(() -> ApiException.notFound("Offer letter not found"));

        if (!offer.getApplication().getCandidate().getId().equals(principal.getId())) {
            throw ApiException.forbidden("You can only respond to your own offer letters");
        }
        if (offer.getStatus() != OfferStatus.PENDING) {
            throw ApiException.badRequest("Offer letter has already been responded to");
        }

        offer.setStatus(decision);
        offer.setRespondedAt(Instant.now());
        OfferLetter saved = offerLetterRepository.save(offer);

        JobApplication app = offer.getApplication();
        app.setStage(decision == OfferStatus.ACCEPTED ? ApplicationStage.HIRED : ApplicationStage.REJECTED);
        applicationRepository.save(app);

        auditService.log(offer.getCompany().getId(), principal.getId(), principal.getEmail(),
                "OFFER_" + decision.name(), "OFFER_LETTER", saved.getId().toString(),
                "Candidate responded to offer: " + decision.name(), null);

        if (decision == OfferStatus.ACCEPTED) {
            onboardingService.triggerOnboardingForAcceptedOffer(
                    offer.getCompany(),
                    app.getCandidate(),
                    app.getId(),
                    offer.getId(),
                    offer.getPositionTitle(),
                    offer.getStartDate()
            );
        }

        return toOfferResponse(saved);
    }

    // =========================================================================
    // Mappers
    // =========================================================================

    private JobResponse toJobResponse(JobOpening j) {
        return toJobResponse(j, List.of());
    }

    private JobResponse toJobResponse(JobOpening j, List<JobApplication> applications) {
        Map<ApplicationStage, Long> stageCounts = applications.stream()
                .collect(Collectors.groupingBy(JobApplication::getStage, Collectors.counting()));
        return JobResponse.builder()
                .id(j.getId())
                .companyId(j.getCompany().getId())
                .companyName(j.getCompany().getName())
                .departmentId(j.getDepartment() != null ? j.getDepartment().getId() : null)
                .departmentName(j.getDepartment() != null ? j.getDepartment().getName() : null)
                .title(j.getTitle())
                .description(j.getDescription())
                .requirements(j.getRequirements())
                .responsibilities(j.getResponsibilities())
                .requiredSkills(j.getRequiredSkills())
                .educationalQualifications(j.getEducationalQualifications())
                .experienceRequirements(j.getExperienceRequirements())
                .applicationDeadline(j.getApplicationDeadline())
                .vacancies(j.getVacancies())
                .location(j.getLocation())
                .employmentType(j.getEmploymentType())
                .salaryRange(j.getSalaryRange())
                .status(j.getStatus())
                .publishedAt(j.getPublishedAt())
                .createdAt(j.getCreatedAt())
                .applicationCount(applications.size())
                .stageCounts(stageCounts)
                .applicationFormFields(deserializeFormFields(j.getApplicationFormSchema()))
                .pipelineStages(deserializePipelineStages(j.getPipelineStages()))
                .build();
    }

    private CandidateProfileResponse toCandidateProfileResponse(User u, CandidateProfile p) {
        boolean hasFile = p != null && p.getResumeData() != null && p.getResumeData().length > 0;
        return CandidateProfileResponse.builder()
                .userId(u.getId())
                .fullName(u.getFullName())
                .email(u.getEmail())
                .phone(u.getPhone())
                .headline(p != null ? p.getHeadline() : null)
                .summary(p != null ? p.getSummary() : null)
                .skills(p != null ? p.getSkills() : null)
                .experienceYears(p != null ? p.getExperienceYears() : null)
                .location(p != null ? p.getLocation() : null)
                .resumeFilename(p != null ? p.getResumeFilename() : null)
                .resumeUrl(p != null ? p.getResumeUrl() : null)
                .resumeContentType(p != null ? p.getResumeContentType() : null)
                .resumeSizeBytes(p != null ? p.getResumeSizeBytes() : null)
                .resumeUploadedAt(p != null ? p.getResumeUploadedAt() : null)
                .hasUploadedResume(hasFile)
                .linkedinUrl(p != null ? p.getLinkedinUrl() : null)
                .build();
    }

    private ApplicationResponse toApplicationResponse(JobApplication a) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(a.getCandidate().getId()).orElse(null);
        List<Interview> interviews = interviewRepository.findAllByApplicationIdOrderByScheduledAtAsc(a.getId());
        OfferStatus offerStatus = offerLetterRepository.findByApplicationId(a.getId())
                .map(OfferLetter::getStatus)
                .orElse(null);
        return toApplicationResponse(a, profile, interviews, offerStatus);
    }

    private ApplicationResponse toApplicationResponse(
            JobApplication a,
            CandidateProfile profile,
            List<Interview> interviews,
            OfferStatus offerStatus
    ) {
        boolean hasFile = profile != null && profile.getResumeData() != null && profile.getResumeData().length > 0;
        String resumeFilename = profile != null && profile.getResumeFilename() != null
                ? profile.getResumeFilename()
                : a.getResumeSnapshotFilename();
        return ApplicationResponse.builder()
                .id(a.getId())
                .companyId(a.getCompany().getId())
                .companyName(a.getCompany().getName())
                .jobId(a.getJob().getId())
                .jobTitle(a.getJob().getTitle())
                .candidateId(a.getCandidate().getId())
                .candidateName(a.getCandidate().getFullName())
                .candidateEmail(a.getCandidate().getEmail())
                .candidatePhone(a.getCandidate().getPhone())
                .candidateHeadline(profile != null ? profile.getHeadline() : null)
                .candidateSummary(profile != null ? profile.getSummary() : null)
                .candidateSkills(profile != null ? profile.getSkills() : null)
                .candidateExperienceYears(profile != null ? profile.getExperienceYears() : null)
                .candidateLocation(profile != null ? profile.getLocation() : null)
                .candidateLinkedinUrl(profile != null ? profile.getLinkedinUrl() : null)
                .stage(a.getStage())
                .currentStageKey(a.getCurrentStageKey())
                .coverLetter(a.getCoverLetter())
                .resumeSnapshotUrl(a.getResumeSnapshotUrl() != null ? a.getResumeSnapshotUrl() : (profile != null ? profile.getResumeUrl() : null))
                .resumeFilename(resumeFilename)
                .resumeSizeBytes(profile != null ? profile.getResumeSizeBytes() : null)
                .hasUploadedResume(hasFile)
                .hrNotes(a.getHrNotes())
                .appliedAt(a.getAppliedAt())
                .interviews(interviews.stream().map(this::toInterviewResponse).toList())
                .offerStatus(offerStatus)
                .formResponses(deserializeFormResponses(a.getFormResponses()))
                .applicationFormFields(deserializeFormFields(a.getJob().getApplicationFormSchema()))
                .pipelineStages(deserializePipelineStages(a.getJob().getPipelineStages()))
                .build();
    }

    private static final List<PipelineStageConfig> DEFAULT_PIPELINE_STAGES = List.of(
            PipelineStageConfig.builder().key("applied").label("Applied").mappedStage(ApplicationStage.APPLIED).build(),
            PipelineStageConfig.builder().key("screening").label("Screening").mappedStage(ApplicationStage.SCREENING).build(),
            PipelineStageConfig.builder().key("interview").label("Interview").mappedStage(ApplicationStage.INTERVIEW).build(),
            PipelineStageConfig.builder().key("selected").label("Selected").mappedStage(ApplicationStage.SELECTED).build(),
            PipelineStageConfig.builder().key("offered").label("Offered").mappedStage(ApplicationStage.OFFERED).build(),
            PipelineStageConfig.builder().key("hired").label("Hired").mappedStage(ApplicationStage.HIRED).build()
    );

    private String serializePipelineStages(List<PipelineStageConfig> stages) {
        if (stages == null || stages.isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(stages);
        } catch (JsonProcessingException e) {
            throw ApiException.badRequest("Invalid pipeline stages schema");
        }
    }

    private List<PipelineStageConfig> deserializePipelineStages(String json) {
        if (json == null || json.isBlank()) {
            return DEFAULT_PIPELINE_STAGES;
        }
        try {
            List<PipelineStageConfig> parsed = objectMapper.readValue(json, new TypeReference<>() {});
            return parsed.isEmpty() ? DEFAULT_PIPELINE_STAGES : parsed;
        } catch (JsonProcessingException e) {
            return DEFAULT_PIPELINE_STAGES;
        }
    }

    private String serializeFormFields(List<ApplicationFormField> fields) {
        if (fields == null || fields.isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(fields);
        } catch (JsonProcessingException e) {
            throw ApiException.badRequest("Invalid application form schema");
        }
    }

    private List<ApplicationFormField> deserializeFormFields(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (JsonProcessingException e) {
            return List.of();
        }
    }

    private String serializeFormResponses(Map<String, String> responses) {
        if (responses == null || responses.isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(responses);
        } catch (JsonProcessingException e) {
            throw ApiException.badRequest("Invalid application form responses");
        }
    }

    private Map<String, String> deserializeFormResponses(String json) {
        if (json == null || json.isBlank()) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (JsonProcessingException e) {
            return Map.of();
        }
    }

    private InterviewResponse toInterviewResponse(Interview i) {
        return InterviewResponse.builder()
                .id(i.getId())
                .applicationId(i.getApplication().getId())
                .jobId(i.getApplication().getJob().getId())
                .jobTitle(i.getApplication().getJob().getTitle())
                .companyName(i.getCompany().getName())
                .candidateName(i.getApplication().getCandidate().getFullName())
                .candidateEmail(i.getApplication().getCandidate().getEmail())
                .applicationStage(i.getApplication().getStage())
                .title(i.getTitle())
                .interviewType(i.getInterviewType())
                .interviewMode(i.getInterviewMode() != null ? i.getInterviewMode() : "ONLINE")
                .scheduledAt(i.getScheduledAt())
                .durationMinutes(i.getDurationMinutes())
                .meetingLink(i.getMeetingLink())
                .location(i.getLocation())
                .interviewerName(i.getInterviewerName())
                .interviewerEmail(i.getInterviewerEmail())
                .instructions(i.getInstructions())
                .status(i.getStatus())
                .feedback(i.getFeedback())
                .rating(i.getRating())
                .build();
    }

    private OfferResponse toOfferResponse(OfferLetter o) {
        return OfferResponse.builder()
                .id(o.getId())
                .applicationId(o.getApplication().getId())
                .companyName(o.getCompany().getName())
                .candidateName(o.getApplication().getCandidate().getFullName())
                .candidateEmail(o.getApplication().getCandidate().getEmail())
                .positionTitle(o.getPositionTitle())
                .salaryOffered(o.getSalaryOffered())
                .startDate(o.getStartDate())
                .terms(o.getTerms())
                .status(o.getStatus())
                .sentAt(o.getSentAt())
                .respondedAt(o.getRespondedAt())
                .build();
    }
}
