package com.enterprise.platform.hiring;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.common.PageResponse;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.Department;
import com.enterprise.platform.company.DepartmentRepository;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.candidates.Candidate;
import com.enterprise.platform.hiring.candidates.CandidateRepository;
import com.enterprise.platform.hiring.candidates.CandidateResume;
import com.enterprise.platform.hiring.candidates.CandidateResumeRepository;
import com.enterprise.platform.hiring.dto.HiringDtos.*;
import com.enterprise.platform.onboarding.OnboardingRecordRepository;
import com.enterprise.platform.onboarding.OnboardingService;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.workforce.model.WfAttendancePolicy;
import com.enterprise.platform.workforce.repo.WfAttendancePolicyRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import jakarta.persistence.criteria.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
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
    private final CompanyMembershipRepository membershipRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final OnboardingService onboardingService;
    private final OnboardingRecordRepository onboardingRecordRepository;
    private final CandidateRepository candidateRepository;
    private final CandidateResumeRepository candidateResumeRepository;
    private final WfAttendancePolicyRepository attendancePolicyRepository;
    private final AuditService auditService;
    private final CandidateNotificationService candidateNotificationService;
    private final EntityManager entityManager;
    private final ObjectMapper objectMapper = new ObjectMapper();

    // =========================================================================
    // HR / Company-Scoped Operations
    // =========================================================================

    public boolean isDeadlineExpired(LocalDate deadline) {
        return deadline != null && deadline.isBefore(LocalDate.now(ZoneOffset.UTC));
    }

    @Transactional
    public int closeExpiredPublishedJobs() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        List<JobOpening> expired = jobOpeningRepository.findAllByStatusAndApplicationDeadlineBefore(JobStatus.PUBLISHED, today);
        if (expired.isEmpty()) {
            return 0;
        }
        Instant now = Instant.now();
        for (JobOpening job : expired) {
            job.setStatus(JobStatus.CLOSED);
            if (job.getClosedAt() == null) {
                job.setClosedAt(now);
            }
            auditService.log(job.getCompany().getId(), null, "SYSTEM_SCHEDULER", "JOB_AUTO_CLOSED", "JOB_OPENING",
                    job.getId().toString(), "Automatically closed job past application deadline (" + job.getApplicationDeadline() + ")", null);
        }
        jobOpeningRepository.saveAll(expired);
        return expired.size();
    }

    private void closeIfExpired(JobOpening job) {
        if (job.getStatus() == JobStatus.PUBLISHED && isDeadlineExpired(job.getApplicationDeadline())) {
            job.setStatus(JobStatus.CLOSED);
            if (job.getClosedAt() == null) {
                job.setClosedAt(Instant.now());
            }
            jobOpeningRepository.save(job);
            auditService.log(job.getCompany().getId(), null, "SYSTEM_SCHEDULER", "JOB_AUTO_CLOSED", "JOB_OPENING",
                    job.getId().toString(), "Automatically closed job past application deadline (" + job.getApplicationDeadline() + ")", null);
        }
    }

    public LocalDate getCompanyTodayDate() {
        UUID companyId = TenantContext.requireCompanyId();
        return LocalDate.now(resolveCompanyZoneId(companyId));
    }

    private ZoneId resolveCompanyZoneId(UUID companyId) {
        return attendancePolicyRepository.findByCompanyId(companyId)
                .map(WfAttendancePolicy::getTimezone)
                .filter(tz -> tz != null && !tz.isBlank())
                .map(tz -> {
                    try {
                        return ZoneId.of(tz.trim());
                    } catch (Exception ignored) {
                        return ZoneOffset.UTC;
                    }
                })
                .orElse(ZoneOffset.UTC);
    }

    @Transactional
    public List<JobResponse> listCompanyJobs() {
        UUID companyId = TenantContext.requireCompanyId();
        List<JobOpening> jobs = jobOpeningRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        jobs.forEach(this::closeIfExpired);

        Map<UUID, Map<ApplicationStage, Long>> stageCountsByJob = new HashMap<>();
        Map<UUID, Long> totalCountsByJob = new HashMap<>();
        for (JobApplicationRepository.JobStageCountView row : applicationRepository.findStageCountsByCompanyId(companyId)) {
            stageCountsByJob
                    .computeIfAbsent(row.getJobId(), k -> new EnumMap<>(ApplicationStage.class))
                    .put(row.getStage(), row.getCnt());
            totalCountsByJob.merge(row.getJobId(), row.getCnt(), Long::sum);
        }

        return jobs.stream()
                .map(j -> {
                    Map<ApplicationStage, Long> stages = stageCountsByJob.getOrDefault(j.getId(), Map.of());
                    long newCount = stages.getOrDefault(ApplicationStage.APPLIED, 0L);
                    return toJobResponse(
                            j,
                            totalCountsByJob.getOrDefault(j.getId(), 0L),
                            newCount,
                            stages
                    );
                })
                .toList();
    }

    @Transactional
    public JobResponse getCompanyJob(UUID jobId) {
        UUID companyId = TenantContext.requireCompanyId();
        JobOpening job = jobOpeningRepository.findByIdAndCompanyId(jobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));
        closeIfExpired(job);

        Map<ApplicationStage, Long> stageCounts = new EnumMap<>(ApplicationStage.class);
        long totalCount = 0L;
        for (JobApplicationRepository.StageCountView row : applicationRepository.findStageCountsByCompanyIdAndJobId(companyId, jobId)) {
            stageCounts.put(row.getStage(), row.getCnt());
            totalCount += row.getCnt();
        }
        long newCount = stageCounts.getOrDefault(ApplicationStage.APPLIED, 0L);

        return toJobResponse(job, totalCount, newCount, stageCounts);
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
        if (initialStatus == JobStatus.PUBLISHED && isDeadlineExpired(request.getApplicationDeadline())) {
            throw ApiException.badRequest("Application deadline cannot be in the past for a published job");
        }

        if (request.getPipelineStages() != null && !request.getPipelineStages().isEmpty()) {
            validatePipelineStages(request.getPipelineStages());
        }
        if (request.getSalaryMin() != null && request.getSalaryMax() != null
                && request.getSalaryMin().compareTo(request.getSalaryMax()) > 0) {
            throw ApiException.badRequest("Minimum salary cannot exceed maximum salary");
        }
        String currency = normalizeCurrency(request.getSalaryCurrency());
        SalaryFrequency frequency = request.getSalaryFrequency() != null ? request.getSalaryFrequency() : SalaryFrequency.YEARLY;
        String computedSalaryRange = formatSalaryRange(
                request.getSalaryMin(), request.getSalaryMax(), currency, frequency, request.getSalaryRange());

        String cleanDescription = HtmlSanitizer.sanitize(request.getDescription());
        if (cleanDescription == null || cleanDescription.isBlank()) {
            throw ApiException.badRequest("Job description is required");
        }

        JobOpening job = jobOpeningRepository.save(JobOpening.builder()
                .company(company)
                .department(dept)
                .createdBy(creator)
                .title(request.getTitle().trim())
                .description(cleanDescription)
                .requirements(HtmlSanitizer.sanitize(request.getRequirements()))
                .responsibilities(HtmlSanitizer.sanitize(request.getResponsibilities()))
                .requiredSkills(request.getRequiredSkills())
                .educationalQualifications(request.getEducationalQualifications())
                .experienceRequirements(request.getExperienceRequirements())
                .applicationDeadline(request.getApplicationDeadline())
                .vacancies(request.getVacancies() != null && request.getVacancies() > 0 ? request.getVacancies() : 1)
                .location(request.getLocation())
                .employmentType(request.getEmploymentType())
                .salaryRange(computedSalaryRange)
                .salaryMin(request.getSalaryMin())
                .salaryMax(request.getSalaryMax())
                .salaryCurrency(currency)
                .salaryFrequency(frequency)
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

        if (job.getStatus() == JobStatus.PUBLISHED && isDeadlineExpired(request.getApplicationDeadline())) {
            throw ApiException.badRequest("Application deadline cannot be in the past for an active published job. Please choose a future deadline or close the job.");
        }
        if (request.getSalaryMin() != null && request.getSalaryMax() != null
                && request.getSalaryMin().compareTo(request.getSalaryMax()) > 0) {
            throw ApiException.badRequest("Minimum salary cannot exceed maximum salary");
        }
        String currency = normalizeCurrency(request.getSalaryCurrency());
        SalaryFrequency frequency = request.getSalaryFrequency() != null
                ? request.getSalaryFrequency()
                : (job.getSalaryFrequency() != null ? job.getSalaryFrequency() : SalaryFrequency.YEARLY);
        String computedSalaryRange = formatSalaryRange(
                request.getSalaryMin(), request.getSalaryMax(), currency, frequency, request.getSalaryRange());

        String cleanDescription = HtmlSanitizer.sanitize(request.getDescription());
        if (cleanDescription == null || cleanDescription.isBlank()) {
            throw ApiException.badRequest("Job description is required");
        }

        job.setDepartment(dept);
        job.setTitle(request.getTitle().trim());
        job.setDescription(cleanDescription);
        job.setRequirements(HtmlSanitizer.sanitize(request.getRequirements()));
        job.setResponsibilities(HtmlSanitizer.sanitize(request.getResponsibilities()));
        job.setRequiredSkills(request.getRequiredSkills());
        job.setEducationalQualifications(request.getEducationalQualifications());
        job.setExperienceRequirements(request.getExperienceRequirements());
        job.setApplicationDeadline(request.getApplicationDeadline());
        if (request.getVacancies() != null && request.getVacancies() > 0) {
            job.setVacancies(request.getVacancies());
        }
        job.setLocation(request.getLocation());
        job.setEmploymentType(request.getEmploymentType());
        job.setSalaryRange(computedSalaryRange);
        job.setSalaryMin(request.getSalaryMin());
        job.setSalaryMax(request.getSalaryMax());
        job.setSalaryCurrency(currency);
        job.setSalaryFrequency(frequency);
        job.setApplicationFormSchema(serializeFormFields(request.getApplicationFormFields()));
        if (request.getPipelineStages() != null) {
            validatePipelineStages(request.getPipelineStages());
            job.setPipelineStages(serializePipelineStages(request.getPipelineStages()));
        }

        JobOpening saved = jobOpeningRepository.save(job);
        if (request.getPipelineStages() != null) {
            reconcileApplicationsWithPipeline(saved);
        }
        auditService.log(companyId, actor.getId(), actor.getEmail(), "JOB_UPDATED", "JOB_OPENING",
                saved.getId().toString(), "Updated job: " + saved.getTitle(), null);
        return toJobResponse(saved);
    }

    @Transactional
    public JobResponse updateJobStatus(UUID jobId, JobStatus status, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        JobOpening job = jobOpeningRepository.findByIdAndCompanyId(jobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));

        if (status == JobStatus.PUBLISHED && isDeadlineExpired(job.getApplicationDeadline())) {
            throw ApiException.badRequest("Cannot reopen or publish this job because its application deadline (" + job.getApplicationDeadline() + ") has passed. Please update the deadline first.");
        }

        job.setStatus(status);
        if (status == JobStatus.PUBLISHED) {
            if (job.getPublishedAt() == null) {
                job.setPublishedAt(Instant.now());
            }
            job.setClosedAt(null);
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

        validatePipelineStages(request.getPipelineStages());
        job.setPipelineStages(serializePipelineStages(request.getPipelineStages()));
        JobOpening saved = jobOpeningRepository.save(job);
        reconcileApplicationsWithPipeline(saved);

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
        Map<UUID, OfferLetter> offerByApp = offerLetterRepository.findAllByCompanyIdOrderBySentAtDesc(companyId)
                .stream()
                .collect(Collectors.toMap(o -> o.getApplication().getId(), o -> o, (a, b) -> a));

        return apps.stream()
                .map(a -> toApplicationResponse(
                        a,
                        candidateProfileRepository.findByUserId(a.getCandidate().getId()).orElse(null),
                        interviewsByApp.getOrDefault(a.getId(), List.of()),
                        offerByApp.get(a.getId())
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<ApplicationResponse> searchCompanyApplications(
            ApplicationFilterCriteria criteria,
            int page,
            int size
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);

        CriteriaBuilder cb = entityManager.getCriteriaBuilder();

        // Count query
        CriteriaQuery<Long> countQuery = cb.createQuery(Long.class);
        Root<JobApplication> countRoot = countQuery.from(JobApplication.class);
        List<Predicate> countPredicates = buildApplicationFilterPredicates(cb, countQuery, countRoot, companyId, criteria);
        countQuery.select(cb.count(countRoot)).where(countPredicates.toArray(new Predicate[0]));
        long totalElements = entityManager.createQuery(countQuery).getSingleResult();

        if (totalElements == 0) {
            return PageResponse.<ApplicationResponse>builder()
                    .content(List.of())
                    .page(safePage)
                    .size(safeSize)
                    .totalElements(0)
                    .totalPages(0)
                    .last(true)
                    .build();
        }

        // Data query
        CriteriaQuery<JobApplication> dataQuery = cb.createQuery(JobApplication.class);
        Root<JobApplication> dataRoot = dataQuery.from(JobApplication.class);
        List<Predicate> dataPredicates = buildApplicationFilterPredicates(cb, dataQuery, dataRoot, companyId, criteria);
        dataQuery.select(dataRoot)
                .where(dataPredicates.toArray(new Predicate[0]))
                .orderBy(cb.desc(dataRoot.get("appliedAt")));

        TypedQuery<JobApplication> typedQuery = entityManager.createQuery(dataQuery);
        typedQuery.setFirstResult(safePage * safeSize);
        typedQuery.setMaxResults(safeSize);
        List<JobApplication> pageApps = typedQuery.getResultList();

        // Batch-load interviews, offers, and profiles for the page
        Map<UUID, List<Interview>> interviewsByApp = interviewRepository.findAllByCompanyIdOrderByScheduledAtAsc(companyId)
                .stream()
                .collect(Collectors.groupingBy(i -> i.getApplication().getId()));
        Map<UUID, OfferLetter> offerByApp = offerLetterRepository.findAllByCompanyIdOrderBySentAtDesc(companyId)
                .stream()
                .collect(Collectors.toMap(o -> o.getApplication().getId(), o -> o, (a, b) -> a));

        List<ApplicationResponse> content = pageApps.stream()
                .map(a -> toApplicationResponse(
                        a,
                        candidateProfileRepository.findByUserId(a.getCandidate().getId()).orElse(null),
                        interviewsByApp.getOrDefault(a.getId(), List.of()),
                        offerByApp.get(a.getId())
                ))
                .toList();

        int totalPages = (int) Math.ceil((double) totalElements / safeSize);
        return PageResponse.<ApplicationResponse>builder()
                .content(content)
                .page(safePage)
                .size(safeSize)
                .totalElements(totalElements)
                .totalPages(totalPages)
                .last(safePage + 1 >= totalPages)
                .build();
    }

    private List<Predicate> buildApplicationFilterPredicates(
            CriteriaBuilder cb,
            CriteriaQuery<?> query,
            Root<JobApplication> app,
            UUID companyId,
            ApplicationFilterCriteria c
    ) {
        List<Predicate> predicates = new ArrayList<>();
        predicates.add(cb.equal(app.get("company").get("id"), companyId));

        if (c == null) {
            return predicates;
        }

        Path<User> candidate = app.get("candidate");
        Path<JobOpening> job = app.get("job");

        // Search query across candidate, job, IDs, and profile text
        if (c.getSearch() != null && !c.getSearch().isBlank()) {
            String raw = c.getSearch().trim().toLowerCase(Locale.ROOT);
            String cleanId = raw.startsWith("can-") || raw.startsWith("job-") ? raw.substring(4) : raw;

            Subquery<UUID> searchProfileSub = query.subquery(UUID.class);
            Root<CandidateProfile> sp = searchProfileSub.from(CandidateProfile.class);
            searchProfileSub.select(sp.get("user").get("id")).where(
                    cb.or(
                            cb.like(cb.lower(cb.coalesce(sp.get("skills"), "")), "%" + raw + "%"),
                            cb.like(cb.lower(cb.coalesce(sp.get("primarySkills"), "")), "%" + raw + "%"),
                            cb.like(cb.lower(cb.coalesce(sp.get("headline"), "")), "%" + raw + "%"),
                            cb.like(cb.lower(cb.coalesce(sp.get("currentDesignation"), "")), "%" + raw + "%"),
                            cb.like(cb.lower(cb.coalesce(sp.get("preferredRole"), "")), "%" + raw + "%"),
                            cb.like(cb.lower(cb.coalesce(sp.get("currentCompany"), "")), "%" + raw + "%")
                    )
            );

            predicates.add(cb.or(
                    cb.like(cb.lower(candidate.get("fullName")), "%" + raw + "%"),
                    cb.like(cb.lower(candidate.get("email")), "%" + raw + "%"),
                    cb.like(cb.lower(job.get("title")), "%" + raw + "%"),
                    cb.like(cb.lower(app.get("id").as(String.class)), "%" + cleanId + "%"),
                    cb.like(cb.lower(job.get("id").as(String.class)), "%" + cleanId + "%"),
                    candidate.get("id").in(searchProfileSub)
            ));
        }

        // Application-level filters
        if (c.getJobId() != null) {
            predicates.add(cb.equal(job.get("id"), c.getJobId()));
        }
        if (c.getJobCode() != null && !c.getJobCode().isBlank()) {
            String jc = c.getJobCode().trim().toLowerCase(Locale.ROOT);
            String cleanJc = jc.startsWith("job-") ? jc.substring(4) : jc;
            predicates.add(cb.like(cb.lower(job.get("id").as(String.class)), "%" + cleanJc + "%"));
        }
        if (c.getJobTitle() != null && !c.getJobTitle().isBlank()) {
            predicates.add(cb.like(cb.lower(job.get("title")), "%" + c.getJobTitle().trim().toLowerCase(Locale.ROOT) + "%"));
        }
        if (c.getStages() != null && !c.getStages().isEmpty()) {
            predicates.add(app.get("stage").in(c.getStages()));
        }
        if (c.getPipelineStageKey() != null && !c.getPipelineStageKey().isBlank()) {
            predicates.add(cb.equal(app.get("currentStageKey"), c.getPipelineStageKey().trim()));
        }
        ZoneId companyZone = resolveCompanyZoneId(companyId);
        if (c.getAppliedFrom() != null) {
            predicates.add(cb.greaterThanOrEqualTo(app.get("appliedAt"), c.getAppliedFrom().atStartOfDay(companyZone).toInstant()));
        }
        if (c.getAppliedTo() != null) {
            predicates.add(cb.lessThan(app.get("appliedAt"), c.getAppliedTo().plusDays(1).atStartOfDay(companyZone).toInstant()));
        }
        if (c.getNoticePeriods() != null && !c.getNoticePeriods().isEmpty()) {
            List<Predicate> npOr = new ArrayList<>();
            for (String np : c.getNoticePeriods()) {
                if (np == null || np.isBlank()) continue;
                String norm = np.trim().toUpperCase(Locale.ROOT);
                Integer targetDays = switch (norm) {
                    case "IMMEDIATE" -> 0;
                    case "15_DAYS" -> 15;
                    case "30_DAYS" -> 30;
                    case "60_DAYS" -> 60;
                    case "90_DAYS" -> 90;
                    default -> null;
                };

                Subquery<UUID> npProfileSub = query.subquery(UUID.class);
                Root<CandidateProfile> npp = npProfileSub.from(CandidateProfile.class);
                List<Predicate> profileNpConds = new ArrayList<>();
                profileNpConds.add(cb.equal(cb.upper(cb.coalesce(npp.get("noticePeriod"), "")), norm));
                if (targetDays != null) {
                    profileNpConds.add(cb.equal(npp.get("noticePeriodDays"), targetDays));
                    if (targetDays == 0) {
                        profileNpConds.add(cb.like(cb.lower(cb.coalesce(npp.get("noticePeriod"), "")), "%immediate%"));
                    } else {
                        profileNpConds.add(cb.like(cb.lower(cb.coalesce(npp.get("noticePeriod"), "")), "%" + targetDays + "%"));
                    }
                }
                npProfileSub.select(npp.get("user").get("id")).where(cb.or(profileNpConds.toArray(new Predicate[0])));
                npOr.add(candidate.get("id").in(npProfileSub));

                // Also match against JobApplication.formResponses (e.g. "notice_period": "15 days")
                Predicate hasNoticeKey = cb.like(cb.lower(cb.coalesce(app.get("formResponses"), "")), "%\"notice_period\":%");
                if (targetDays != null) {
                    String formTerm = targetDays == 0 ? "immediate" : String.valueOf(targetDays);
                    npOr.add(cb.and(
                            hasNoticeKey,
                            cb.like(cb.lower(cb.coalesce(app.get("formResponses"), "")), "%" + formTerm + "%")
                    ));
                } else {
                    npOr.add(cb.and(
                            hasNoticeKey,
                            cb.like(cb.lower(cb.coalesce(app.get("formResponses"), "")), "%" + norm.toLowerCase(Locale.ROOT) + "%")
                    ));
                }
            }
            if (!npOr.isEmpty()) {
                predicates.add(cb.or(npOr.toArray(new Predicate[0])));
            }
        }
        if (c.getCustomFieldsJson() != null && !c.getCustomFieldsJson().isBlank()) {
            Map<String, String> customFilters = deserializeFormResponses(c.getCustomFieldsJson());
            for (Map.Entry<String, String> entry : customFilters.entrySet()) {
                String fk = entry.getKey();
                String fv = entry.getValue();
                if (fk != null && !fk.isBlank() && fv != null && !fv.isBlank()) {
                    String keyPattern = "%\"" + fk.trim().toLowerCase(Locale.ROOT) + "\":%";
                    String valPattern = "%" + fv.trim().toLowerCase(Locale.ROOT) + "%";
                    predicates.add(cb.and(
                            cb.like(cb.lower(cb.coalesce(app.get("formResponses"), "")), keyPattern),
                            cb.like(cb.lower(cb.coalesce(app.get("formResponses"), "")), valPattern)
                    ));
                }
            }
        }

        // CandidateProfile-level filters (only apply subquery if at least one profile filter is present)
        Subquery<UUID> profileSub = query.subquery(UUID.class);
        Root<CandidateProfile> p = profileSub.from(CandidateProfile.class);
        List<Predicate> pPreds = new ArrayList<>();

        if (c.getDesignations() != null && !c.getDesignations().isEmpty()) {
            List<Predicate> desigOr = new ArrayList<>();
            for (String d : c.getDesignations()) {
                if (d != null && !d.isBlank()) {
                    String dl = "%" + d.trim().toLowerCase(Locale.ROOT) + "%";
                    desigOr.add(cb.like(cb.lower(cb.coalesce(p.get("currentDesignation"), "")), dl));
                    desigOr.add(cb.like(cb.lower(cb.coalesce(p.get("headline"), "")), dl));
                }
            }
            if (!desigOr.isEmpty()) {
                pPreds.add(cb.or(desigOr.toArray(new Predicate[0])));
            }
        }
        if (c.getPreferredRole() != null && !c.getPreferredRole().isBlank()) {
            pPreds.add(cb.like(cb.lower(cb.coalesce(p.get("preferredRole"), "")),
                    "%" + c.getPreferredRole().trim().toLowerCase(Locale.ROOT) + "%"));
        }
        if (c.getCurrentCompany() != null && !c.getCurrentCompany().isBlank()) {
            pPreds.add(cb.like(cb.lower(cb.coalesce(p.get("currentCompany"), "")),
                    "%" + c.getCurrentCompany().trim().toLowerCase(Locale.ROOT) + "%"));
        }
        if (c.getMinExperience() != null) {
            pPreds.add(cb.greaterThanOrEqualTo(p.get("experienceYears"), c.getMinExperience()));
        }
        if (c.getMaxExperience() != null) {
            pPreds.add(cb.lessThanOrEqualTo(p.get("experienceYears"), c.getMaxExperience()));
        }
        if (c.getMinRelevantExperience() != null) {
            pPreds.add(cb.greaterThanOrEqualTo(p.get("relevantExperienceYears"), c.getMinRelevantExperience()));
        }
        if (c.getMaxRelevantExperience() != null) {
            pPreds.add(cb.lessThanOrEqualTo(p.get("relevantExperienceYears"), c.getMaxRelevantExperience()));
        }
        if (c.getEmploymentTypePreference() != null) {
            pPreds.add(cb.equal(p.get("employmentTypePreference"), c.getEmploymentTypePreference()));
        }
        if (c.getMinCurrentCtc() != null) {
            pPreds.add(cb.greaterThanOrEqualTo(p.get("currentCtc"), c.getMinCurrentCtc()));
        }
        if (c.getMaxCurrentCtc() != null) {
            pPreds.add(cb.lessThanOrEqualTo(p.get("currentCtc"), c.getMaxCurrentCtc()));
        }
        if (c.getMinExpectedCtc() != null) {
            pPreds.add(cb.greaterThanOrEqualTo(p.get("expectedCtc"), c.getMinExpectedCtc()));
        }
        if (c.getMaxExpectedCtc() != null) {
            pPreds.add(cb.lessThanOrEqualTo(p.get("expectedCtc"), c.getMaxExpectedCtc()));
        }
        if (c.getCtcNegotiable() != null) {
            pPreds.add(cb.equal(p.get("ctcNegotiable"), c.getCtcNegotiable()));
        }
        if (c.getEarliestJoiningBefore() != null) {
            pPreds.add(cb.lessThanOrEqualTo(p.get("earliestJoiningDate"), c.getEarliestJoiningBefore()));
        }
        if (c.getServingNoticePeriod() != null) {
            pPreds.add(cb.equal(p.get("servingNoticePeriod"), c.getServingNoticePeriod()));
        }
        if (c.getSkills() != null && !c.getSkills().isEmpty()) {
            for (String sk : c.getSkills()) {
                if (sk != null && !sk.isBlank()) {
                    String skl = "%" + sk.trim().toLowerCase(Locale.ROOT) + "%";
                    pPreds.add(cb.or(
                            cb.like(cb.lower(cb.coalesce(p.get("skills"), "")), skl),
                            cb.like(cb.lower(cb.coalesce(p.get("primarySkills"), "")), skl)
                    ));
                }
            }
        }
        if (c.getPrimarySkills() != null && !c.getPrimarySkills().isEmpty()) {
            for (String psk : c.getPrimarySkills()) {
                if (psk != null && !psk.isBlank()) {
                    pPreds.add(cb.like(cb.lower(cb.coalesce(p.get("primarySkills"), "")),
                            "%" + psk.trim().toLowerCase(Locale.ROOT) + "%"));
                }
            }
        }
        if (c.getEducationalQualification() != null && !c.getEducationalQualification().isBlank()) {
            pPreds.add(cb.like(cb.lower(cb.coalesce(p.get("educationalQualification"), "")),
                    "%" + c.getEducationalQualification().trim().toLowerCase(Locale.ROOT) + "%"));
        }
        if (c.getSpecialization() != null && !c.getSpecialization().isBlank()) {
            pPreds.add(cb.like(cb.lower(cb.coalesce(p.get("specialization"), "")),
                    "%" + c.getSpecialization().trim().toLowerCase(Locale.ROOT) + "%"));
        }
        if (c.getCertifications() != null && !c.getCertifications().isBlank()) {
            pPreds.add(cb.like(cb.lower(cb.coalesce(p.get("certifications"), "")),
                    "%" + c.getCertifications().trim().toLowerCase(Locale.ROOT) + "%"));
        }

        if (!pPreds.isEmpty()) {
            profileSub.select(p.get("user").get("id")).where(pPreds.toArray(new Predicate[0]));
            predicates.add(candidate.get("id").in(profileSub));
        }

        return predicates;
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

        String requestedKey = request.getStageKey() != null ? request.getStageKey().trim() : null;
        boolean sameStageUpdate = request.getStage() == app.getStage()
                && (requestedKey == null || requestedKey.isBlank() || requestedKey.equals(app.getCurrentStageKey()));

        if (!sameStageUpdate) {
            if (app.getStage() == ApplicationStage.HIRED) {
                throw ApiException.badRequest("Cannot change stage of an already HIRED candidate");
            }
            if (app.getStage() == ApplicationStage.REJECTED) {
                throw ApiException.badRequest("Cannot change stage of an already REJECTED candidate");
            }

            if (request.getStage() == ApplicationStage.REJECTED) {
                app.setStage(ApplicationStage.REJECTED);
                app.setCurrentStageKey("rejected");
            } else {
                List<PipelineStageConfig> stages = deserializePipelineStages(app.getJob().getPipelineStages());
                int currentIdx = resolveStageIndex(stages, app.getCurrentStageKey(), app.getStage());
                int targetIdx = (requestedKey != null && !requestedKey.isBlank())
                        ? findStageIndexByKey(stages, requestedKey)
                        : findFirstStageIndexByMappedStage(stages, request.getStage());

                if (targetIdx == -1) {
                    throw ApiException.badRequest("Target stage does not exist in this job's configured selection pipeline");
                }
                if (currentIdx == -1) {
                    throw ApiException.badRequest("Current application stage could not be resolved in the pipeline");
                }

                if (targetIdx < currentIdx) {
                    throw ApiException.badRequest("Cannot move candidate backwards in the selection pipeline");
                }
                if (targetIdx > currentIdx + 1) {
                    PipelineStageConfig nextStage = stages.get(currentIdx + 1);
                    throw ApiException.badRequest(
                            "Cannot skip mandatory pipeline stages. Next stage is '" + nextStage.getLabel() + "'."
                    );
                }

                if (targetIdx == currentIdx + 1) {
                    PipelineStageConfig currentStage = stages.get(currentIdx);
                    PipelineStageConfig targetStage = stages.get(targetIdx);
                    validateStageCompletionRequirements(app, currentStage);
                    validateTargetStagePrerequisites(app, targetStage);
                    app.setCurrentStageKey(targetStage.getKey());
                    app.setStage(targetStage.getMappedStage());
                }
            }
        }

        if (request.getHrNotes() != null) {
            app.setHrNotes(request.getHrNotes());
        }
        JobApplication saved = applicationRepository.save(app);

        auditService.log(companyId, actor.getId(), actor.getEmail(), "APPLICATION_STAGE_UPDATED",
                "JOB_APPLICATION", saved.getId().toString(),
                "Stage set to " + saved.getStage().name() + " (" + saved.getCurrentStageKey() + ")", null);
        return toApplicationResponse(saved);
    }

    private void validatePipelineStages(List<PipelineStageConfig> stages) {
        if (stages == null || stages.size() < 2) {
            throw ApiException.badRequest("Selection pipeline must contain at least 2 stages");
        }
        Set<String> keys = new HashSet<>();
        for (int i = 0; i < stages.size(); i++) {
            PipelineStageConfig st = stages.get(i);
            if (st.getKey() == null || st.getKey().isBlank()) {
                throw ApiException.badRequest("Each pipeline stage must have a non-empty key");
            }
            if (st.getLabel() == null || st.getLabel().isBlank()) {
                throw ApiException.badRequest("Each pipeline stage must have a non-empty label");
            }
            if (st.getMappedStage() == null) {
                throw ApiException.badRequest("Each pipeline stage must have a mapped stage");
            }
            if (!keys.add(st.getKey().trim())) {
                throw ApiException.badRequest("Duplicate pipeline stage key: " + st.getKey());
            }
            if (i == 0 && st.getMappedStage() != ApplicationStage.APPLIED) {
                throw ApiException.badRequest("Applied must always remain the first stage in the selection pipeline");
            }
            if (i == stages.size() - 1 && st.getMappedStage() != ApplicationStage.HIRED) {
                throw ApiException.badRequest("Hired must always remain the last stage in the selection pipeline");
            }
            if (i > 0 && st.getMappedStage() == ApplicationStage.APPLIED) {
                throw ApiException.badRequest("Applied must always remain the first stage and cannot be moved or duplicated");
            }
            if (i < stages.size() - 1 && st.getMappedStage() == ApplicationStage.HIRED) {
                throw ApiException.badRequest("Hired must always remain the last stage and cannot be moved or duplicated");
            }
        }
    }

    private void reconcileApplicationsWithPipeline(JobOpening job) {
        List<PipelineStageConfig> stages = deserializePipelineStages(job.getPipelineStages());
        if (stages.isEmpty()) return;

        List<JobApplication> apps = applicationRepository.findAllByJobId(job.getId());
        for (JobApplication app : apps) {
            if (app.getStage() == ApplicationStage.REJECTED || app.getStage() == ApplicationStage.HIRED) {
                continue;
            }
            int byKey = app.getCurrentStageKey() != null ? findStageIndexByKey(stages, app.getCurrentStageKey()) : -1;
            if (byKey >= 0) {
                PipelineStageConfig matched = stages.get(byKey);
                if (app.getStage() != matched.getMappedStage()) {
                    app.setStage(matched.getMappedStage());
                    applicationRepository.save(app);
                }
            } else {
                int byMapped = findFirstStageIndexByMappedStage(stages, app.getStage());
                PipelineStageConfig fallback = byMapped >= 0 ? stages.get(byMapped) : stages.get(0);
                app.setCurrentStageKey(fallback.getKey());
                app.setStage(fallback.getMappedStage());
                applicationRepository.save(app);
            }
        }
    }

    private int resolveStageIndex(List<PipelineStageConfig> stages, String currentStageKey, ApplicationStage stage) {
        if (currentStageKey != null && !currentStageKey.isBlank()) {
            int byKey = findStageIndexByKey(stages, currentStageKey);
            if (byKey != -1) return byKey;
        }
        return findFirstStageIndexByMappedStage(stages, stage);
    }

    private int findStageIndexByKey(List<PipelineStageConfig> stages, String key) {
        for (int i = 0; i < stages.size(); i++) {
            if (stages.get(i).getKey().equals(key)) {
                return i;
            }
        }
        return -1;
    }

    private int findFirstStageIndexByMappedStage(List<PipelineStageConfig> stages, ApplicationStage mappedStage) {
        for (int i = 0; i < stages.size(); i++) {
            if (stages.get(i).getMappedStage() == mappedStage) {
                return i;
            }
        }
        return -1;
    }

    private void validateStageCompletionRequirements(JobApplication app, PipelineStageConfig currentStage) {
        if (currentStage.getMappedStage() == ApplicationStage.INTERVIEW) {
            List<Interview> allInterviews = interviewRepository.findAllByApplicationIdOrderByScheduledAtAsc(app.getId());
            List<Interview> stageInterviews = allInterviews.stream()
                    .filter(i -> i.getStageKey() == null || i.getStageKey().equals(currentStage.getKey()))
                    .toList();

            boolean hasCompletedPassed = stageInterviews.stream().anyMatch(i ->
                    i.getStatus() == InterviewStatus.COMPLETED
                            && i.getFeedback() != null
                            && !i.getFeedback().isBlank()
                            && i.getOutcome() != InterviewOutcome.FAILED
            );

            if (!hasCompletedPassed) {
                boolean hasFailed = stageInterviews.stream().anyMatch(i ->
                        i.getStatus() == InterviewStatus.COMPLETED && i.getOutcome() == InterviewOutcome.FAILED
                );
                if (hasFailed) {
                    throw ApiException.badRequest(
                            "Candidate did not pass the interview evaluation for '" + currentStage.getLabel() + "' and cannot advance."
                    );
                }
                boolean hasPending = stageInterviews.stream().anyMatch(i ->
                        i.getStatus() == InterviewStatus.SCHEDULED
                                || i.getStatus() == InterviewStatus.IN_PROGRESS
                                || i.getStatus() == InterviewStatus.RESCHEDULED
                );
                if (hasPending) {
                    throw ApiException.badRequest(
                            "Interview for '" + currentStage.getLabel() + "' must be marked as Completed with a Passed evaluation before advancing."
                    );
                }
                boolean hasNoShow = stageInterviews.stream().anyMatch(i -> i.getStatus() == InterviewStatus.NO_SHOW);
                if (hasNoShow) {
                    throw ApiException.badRequest(
                            "Candidate was marked No Show for '" + currentStage.getLabel() + "'. Reschedule and complete an interview with Passed evaluation before advancing."
                    );
                }
                boolean hasCancelled = stageInterviews.stream().anyMatch(i -> i.getStatus() == InterviewStatus.CANCELLED);
                if (hasCancelled) {
                    throw ApiException.badRequest(
                            "Cancelled interviews do not satisfy '" + currentStage.getLabel() + "'. Schedule and complete an interview with Passed evaluation before advancing."
                    );
                }
                boolean hasCompletedMissingEval = stageInterviews.stream().anyMatch(i -> i.getStatus() == InterviewStatus.COMPLETED);
                if (hasCompletedMissingEval) {
                    throw ApiException.badRequest(
                            "Interview for '" + currentStage.getLabel() + "' is Completed but missing evaluation feedback or Passed outcome."
                    );
                }
                throw ApiException.badRequest(
                        "An interview must be scheduled, completed, and evaluated for '" + currentStage.getLabel() + "' before advancing."
                );
            }
        }
    }

    private void validateTargetStagePrerequisites(JobApplication app, PipelineStageConfig targetStage) {
        if (targetStage.getMappedStage() == ApplicationStage.OFFERED) {
            if (offerLetterRepository.findByApplicationId(app.getId()).isEmpty()) {
                throw ApiException.badRequest(
                        "Cannot move candidate to Offered without generating and publishing an offer letter first."
                );
            }
        } else if (targetStage.getMappedStage() == ApplicationStage.HIRED) {
            OfferLetter offer = offerLetterRepository.findByApplicationId(app.getId()).orElse(null);
            if (offer == null || offer.getStatus() != OfferStatus.ACCEPTED) {
                throw ApiException.badRequest(
                        "Candidate can only be marked as Hired after accepting a published offer letter."
                );
            }
        }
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

        String stageKey = (request.getStageKey() != null && !request.getStageKey().isBlank())
                ? request.getStageKey().trim()
                : app.getCurrentStageKey();
        if (stageKey == null || stageKey.isBlank()) {
            List<PipelineStageConfig> stages = deserializePipelineStages(app.getJob().getPipelineStages());
            int idx = findFirstStageIndexByMappedStage(stages, ApplicationStage.INTERVIEW);
            stageKey = idx >= 0 ? stages.get(idx).getKey() : "interview";
        }

        String finalStageKey = stageKey;
        String normalizedTitle = request.getTitle().trim();
        boolean duplicateActive = interviewRepository.findAllByApplicationIdOrderByScheduledAtAsc(app.getId()).stream()
                .anyMatch(existing -> {
                    boolean active = existing.getStatus() == InterviewStatus.SCHEDULED
                            || existing.getStatus() == InterviewStatus.IN_PROGRESS
                            || existing.getStatus() == InterviewStatus.RESCHEDULED;
                    if (!active) return false;
                    boolean sameStage = existing.getStageKey() != null && existing.getStageKey().equals(finalStageKey);
                    boolean sameSlot = existing.getTitle().equalsIgnoreCase(normalizedTitle)
                            && existing.getScheduledAt().equals(request.getScheduledAt());
                    return sameStage || sameSlot;
                });
        if (duplicateActive) {
            throw ApiException.conflict(
                    "An active interview is already scheduled for this candidate and stage. Reschedule or complete the existing interview first."
            );
        }

        User scheduler = userRepository.findById(actor.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));

        // Lock company row to prevent concurrent double-booking race conditions
        companyRepository.findByIdForUpdate(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));

        int duration = request.getDurationMinutes() != null && request.getDurationMinutes() > 0
                ? request.getDurationMinutes()
                : 45;
        validateNoInterviewerConflict(
                companyId,
                request.getScheduledAt(),
                duration,
                request.getInterviewerName(),
                request.getInterviewerEmail(),
                scheduler.getId(),
                null
        );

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
                .durationMinutes(duration)
                .meetingLink(request.getMeetingLink())
                .location(request.getLocation())
                .interviewerName(request.getInterviewerName())
                .interviewerEmail(request.getInterviewerEmail())
                .instructions(request.getInstructions())
                .status(InterviewStatus.SCHEDULED)
                .stageKey(stageKey)
                .build());

        auditService.log(companyId, actor.getId(), actor.getEmail(), "INTERVIEW_SCHEDULED",
                "INTERVIEW", interview.getId().toString(), "Scheduled interview: " + interview.getTitle(), null);

        candidateNotificationService.notifyInterviewScheduled(interview);

        return toInterviewResponse(interview);
    }

    @Transactional(readOnly = true)
    public InterviewAvailabilityResponse checkInterviewAvailability(
            Instant scheduledAt,
            Integer durationMinutes,
            String interviewerName,
            String interviewerEmail,
            UUID excludeInterviewId,
            UserPrincipal actor
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        int duration = durationMinutes != null && durationMinutes > 0 ? durationMinutes : 45;
        UUID schedulerId = actor != null ? actor.getId() : null;
        Interview conflict = findInterviewerConflict(
                companyId, scheduledAt, duration, interviewerName, interviewerEmail, schedulerId, excludeInterviewId
        );
        if (conflict == null) {
            return InterviewAvailabilityResponse.builder()
                    .available(true)
                    .suggestedSlots(List.of())
                    .build();
        }
        int conflictDur = conflict.getDurationMinutes() != null && conflict.getDurationMinutes() > 0
                ? conflict.getDurationMinutes()
                : 45;
        Instant conflictEnd = conflict.getScheduledAt().plusSeconds(conflictDur * 60L);

        List<Instant> suggestions = new ArrayList<>();
        Instant probe = conflictEnd;
        for (int i = 0; i < 12 && suggestions.size() < 3; i++) {
            if (findInterviewerConflict(companyId, probe, duration, interviewerName, interviewerEmail, schedulerId, excludeInterviewId) == null) {
                suggestions.add(probe);
                probe = probe.plusSeconds(Math.max(duration, 30) * 60L);
            } else {
                probe = probe.plusSeconds(30 * 60L);
            }
        }

        return InterviewAvailabilityResponse.builder()
                .available(false)
                .conflictMessage("This interviewer already has an interview scheduled during the selected time slot. Please choose another time.")
                .conflictingInterviewTitle(conflict.getTitle())
                .conflictingStart(conflict.getScheduledAt())
                .conflictingEnd(conflictEnd)
                .suggestedSlots(suggestions)
                .build();
    }

    private void validateNoInterviewerConflict(
            UUID companyId,
            Instant scheduledAt,
            int durationMinutes,
            String interviewerName,
            String interviewerEmail,
            UUID schedulerId,
            UUID excludeInterviewId
    ) {
        Interview conflict = findInterviewerConflict(
                companyId, scheduledAt, durationMinutes, interviewerName, interviewerEmail, schedulerId, excludeInterviewId
        );
        if (conflict != null) {
            throw ApiException.conflict(
                    "This interviewer already has an interview scheduled during the selected time slot. Please choose another time."
            );
        }
    }

    private Interview findInterviewerConflict(
            UUID companyId,
            Instant scheduledAt,
            int durationMinutes,
            String interviewerName,
            String interviewerEmail,
            UUID schedulerId,
            UUID excludeInterviewId
    ) {
        if (scheduledAt == null) return null;
        Instant newStart = scheduledAt;
        Instant newEnd = scheduledAt.plusSeconds(Math.max(durationMinutes, 1) * 60L);
        String normEmail = interviewerEmail != null ? interviewerEmail.trim().toLowerCase(Locale.ROOT) : "";
        String normName = interviewerName != null ? interviewerName.trim().toLowerCase(Locale.ROOT) : "";

        List<Interview> activeInterviews = interviewRepository.findAllByCompanyIdAndStatusIn(
                companyId,
                List.of(InterviewStatus.SCHEDULED, InterviewStatus.RESCHEDULED, InterviewStatus.IN_PROGRESS)
        );
        for (Interview existing : activeInterviews) {
            if (excludeInterviewId != null && existing.getId().equals(excludeInterviewId)) {
                continue;
            }
            if (!sameInterviewerOrResource(existing, normEmail, normName, schedulerId)) {
                continue;
            }
            int existingDur = existing.getDurationMinutes() != null && existing.getDurationMinutes() > 0
                    ? existing.getDurationMinutes()
                    : 45;
            Instant existingStart = existing.getScheduledAt();
            Instant existingEnd = existingStart.plusSeconds(existingDur * 60L);
            if (newStart.isBefore(existingEnd) && newEnd.isAfter(existingStart)) {
                return existing;
            }
        }
        return null;
    }

    private boolean sameInterviewerOrResource(
            Interview existing,
            String normEmail,
            String normName,
            UUID schedulerId
    ) {
        String existingEmail = existing.getInterviewerEmail() != null
                ? existing.getInterviewerEmail().trim().toLowerCase(Locale.ROOT)
                : "";
        String existingName = existing.getInterviewerName() != null
                ? existing.getInterviewerName().trim().toLowerCase(Locale.ROOT)
                : "";

        if (!normEmail.isEmpty() && !existingEmail.isEmpty()) {
            return normEmail.equals(existingEmail);
        }
        if (!normName.isEmpty() && !existingName.isEmpty()) {
            return normName.equals(existingName);
        }
        if (!normEmail.isEmpty() || !normName.isEmpty()) {
            // Different or newly specified interviewer vs existing interviewer
            return false;
        }
        // If neither interviewer name nor email is specified on the new booking, check the scheduler
        return schedulerId != null && existing.getScheduledBy() != null
                && schedulerId.equals(existing.getScheduledBy().getId())
                && existingEmail.isEmpty() && existingName.isEmpty();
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

        if (interview.getStatus() == InterviewStatus.COMPLETED
                || interview.getStatus() == InterviewStatus.CANCELLED
                || interview.getStatus() == InterviewStatus.NO_SHOW) {
            throw ApiException.badRequest("Only scheduled, in-progress, or rescheduled interviews can be rescheduled");
        }

        companyRepository.findByIdForUpdate(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));

        int effectiveDuration = request.getDurationMinutes() != null && request.getDurationMinutes() > 0
                ? request.getDurationMinutes()
                : (interview.getDurationMinutes() != null ? interview.getDurationMinutes() : 45);
        String effectiveInterviewerName = request.getInterviewerName() != null
                ? request.getInterviewerName()
                : interview.getInterviewerName();
        String effectiveInterviewerEmail = request.getInterviewerEmail() != null
                ? request.getInterviewerEmail()
                : interview.getInterviewerEmail();
        UUID schedulerId = interview.getScheduledBy() != null ? interview.getScheduledBy().getId() : actor.getId();

        validateNoInterviewerConflict(
                companyId,
                request.getScheduledAt(),
                effectiveDuration,
                effectiveInterviewerName,
                effectiveInterviewerEmail,
                schedulerId,
                interview.getId()
        );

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
        candidateNotificationService.notifyInterviewRescheduled(saved);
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
        candidateNotificationService.notifyInterviewCancelled(saved, reason);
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

        if (request.getRating() != null && (request.getRating() < 1 || request.getRating() > 10)) {
            throw ApiException.badRequest("Interview rating must be between 1 and 10");
        }

        if (request.getStatus() == InterviewStatus.COMPLETED) {
            if (request.getFeedback() == null || request.getFeedback().isBlank()) {
                throw ApiException.badRequest("Evaluation feedback is required when marking an interview as completed");
            }
            interview.setOutcome(request.getOutcome() != null ? request.getOutcome() : InterviewOutcome.PASSED);
        } else {
            interview.setOutcome(null);
        }

        interview.setStatus(request.getStatus());
        interview.setFeedback(request.getFeedback());
        interview.setRating(request.getRating());
        Interview saved = interviewRepository.save(interview);

        auditService.log(companyId, actor.getId(), actor.getEmail(), "INTERVIEW_FEEDBACK_RECORDED",
                "INTERVIEW", saved.getId().toString(),
                "Status: " + request.getStatus().name() + (saved.getOutcome() != null ? ", Outcome: " + saved.getOutcome().name() : ""),
                null);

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

        String offerCurrency = normalizeCurrency(request.getSalaryCurrency());
        SalaryFrequency offerFrequency = request.getSalaryFrequency() != null ? request.getSalaryFrequency() : SalaryFrequency.YEARLY;
        String formattedOfferSalary = request.getSalaryAmount() != null
                ? formatSalaryRange(request.getSalaryAmount(), null, offerCurrency, offerFrequency, request.getSalaryOffered())
                : request.getSalaryOffered().trim();

        OfferLetter offer = offerLetterRepository.save(OfferLetter.builder()
                .company(app.getCompany())
                .application(app)
                .issuedBy(issuer)
                .positionTitle(request.getPositionTitle().trim())
                .salaryOffered(formattedOfferSalary)
                .salaryAmount(request.getSalaryAmount())
                .salaryCurrency(offerCurrency)
                .salaryFrequency(offerFrequency)
                .startDate(request.getStartDate())
                .terms(HtmlSanitizer.sanitize(request.getTerms()))
                .offerType("GENERATED")
                .versionNumber(1)
                .status(OfferStatus.PENDING)
                .sentAt(Instant.now())
                .build());

        List<PipelineStageConfig> stages = deserializePipelineStages(app.getJob().getPipelineStages());
        int offeredIdx = findFirstStageIndexByMappedStage(stages, ApplicationStage.OFFERED);
        app.setStage(ApplicationStage.OFFERED);
        app.setCurrentStageKey(offeredIdx >= 0 ? stages.get(offeredIdx).getKey() : "offered");
        applicationRepository.save(app);

        auditService.log(companyId, actor.getId(), actor.getEmail(), "OFFER_SENT",
                "OFFER_LETTER", offer.getId().toString(), "Sent offer for " + offer.getPositionTitle(), null);

        candidateNotificationService.notifyOfferIssued(offer, false);

        return toOfferResponse(offer);
    }

    private byte[] validatePdfOfferFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Please select a PDF offer letter to upload");
        }
        if (file.getSize() > MAX_RESUME_SIZE_BYTES) {
            throw ApiException.badRequest("Offer letter PDF size must not exceed 5 MB");
        }
        String originalFilename = file.getOriginalFilename() != null ? file.getOriginalFilename().trim() : "";
        if (!originalFilename.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            throw ApiException.badRequest("Only PDF (.pdf) files are allowed for manual offer letter upload");
        }
        String contentType = file.getContentType();
        if (contentType != null && !contentType.isBlank()) {
            String normalizedMime = contentType.toLowerCase(Locale.ROOT).split(";")[0].trim();
            if (!"application/pdf".equals(normalizedMime) && !"application/octet-stream".equals(normalizedMime)) {
                throw ApiException.badRequest("Invalid MIME type (" + normalizedMime + "). Please upload a valid PDF file.");
            }
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("Failed to read uploaded offer letter PDF");
        }
        validateFileSignature(bytes, ".pdf");
        return bytes;
    }

    @Transactional
    public OfferResponse uploadOfferLetter(
            UUID applicationId,
            MultipartFile file,
            String positionTitle,
            String salaryOffered,
            LocalDate startDate,
            String notes,
            UserPrincipal actor
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        JobApplication app = applicationRepository.findByIdAndCompanyId(applicationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Application not found"));

        if (app.getStage() != ApplicationStage.SELECTED) {
            throw ApiException.badRequest("Only candidates in SELECTED stage can receive an offer letter");
        }
        if (offerLetterRepository.findByApplicationId(app.getId()).isPresent()) {
            throw ApiException.conflict("An offer letter has already been issued for this candidate. Use Replace to issue an updated PDF.");
        }

        byte[] pdfBytes = validatePdfOfferFile(file);
        String originalFilename = file.getOriginalFilename() != null && !file.getOriginalFilename().isBlank()
                ? file.getOriginalFilename().trim()
                : "Offer_Letter.pdf";

        User issuer = userRepository.findById(actor.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));

        JobOpening job = app.getJob();
        String effectiveTitle = (positionTitle != null && !positionTitle.isBlank())
                ? positionTitle.trim()
                : job.getTitle();
        String fallbackSalary = (job.getSalaryMin() != null || job.getSalaryMax() != null || job.getSalaryRange() != null)
                ? formatSalaryRange(job.getSalaryMin(), job.getSalaryMax(), job.getSalaryCurrency(), job.getSalaryFrequency(), job.getSalaryRange())
                : "As per Offer Letter";
        String effectiveSalary = (salaryOffered != null && !salaryOffered.isBlank())
                ? salaryOffered.trim()
                : (fallbackSalary != null && !fallbackSalary.isBlank() ? fallbackSalary : "As per Offer Letter");
        LocalDate effectiveStartDate = startDate != null ? startDate : LocalDate.now().plusDays(14);

        OfferLetter offer = offerLetterRepository.save(OfferLetter.builder()
                .company(app.getCompany())
                .application(app)
                .issuedBy(issuer)
                .positionTitle(effectiveTitle)
                .salaryOffered(effectiveSalary)
                .salaryCurrency(normalizeCurrency(job.getSalaryCurrency()))
                .salaryFrequency(job.getSalaryFrequency() != null ? job.getSalaryFrequency() : SalaryFrequency.YEARLY)
                .startDate(effectiveStartDate)
                .terms(notes != null && !notes.isBlank() ? HtmlSanitizer.sanitize(notes) : null)
                .offerType("UPLOADED")
                .fileData(pdfBytes)
                .fileName(originalFilename)
                .fileContentType("application/pdf")
                .fileSizeBytes(file.getSize())
                .uploadedAt(Instant.now())
                .versionNumber(1)
                .status(OfferStatus.PENDING)
                .sentAt(Instant.now())
                .build());

        List<PipelineStageConfig> stages = deserializePipelineStages(job.getPipelineStages());
        int offeredIdx = findFirstStageIndexByMappedStage(stages, ApplicationStage.OFFERED);
        app.setStage(ApplicationStage.OFFERED);
        app.setCurrentStageKey(offeredIdx >= 0 ? stages.get(offeredIdx).getKey() : "offered");
        applicationRepository.save(app);

        auditService.log(companyId, actor.getId(), actor.getEmail(), "OFFER_UPLOADED_AND_SENT",
                "OFFER_LETTER", offer.getId().toString(),
                "Uploaded and sent offer letter (" + originalFilename + ") for " + app.getCandidate().getEmail(), null);

        candidateNotificationService.notifyOfferIssued(offer, false);
        return toOfferResponse(offer);
    }

    @Transactional
    public OfferResponse replaceOfferLetter(
            UUID offerId,
            MultipartFile file,
            String reason,
            UserPrincipal actor
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        OfferLetter offer = offerLetterRepository.findByIdAndCompanyId(offerId, companyId)
                .orElseThrow(() -> ApiException.notFound("Offer letter not found"));

        if (offer.getStatus() == OfferStatus.ACCEPTED) {
            throw ApiException.conflict("Cannot replace an already accepted offer letter.");
        }

        byte[] pdfBytes = validatePdfOfferFile(file);
        String originalFilename = file.getOriginalFilename() != null && !file.getOriginalFilename().isBlank()
                ? file.getOriginalFilename().trim()
                : "Offer_Letter.pdf";
        int nextVersion = (offer.getVersionNumber() != null ? offer.getVersionNumber() : 1) + 1;
        String previousFile = offer.getFileName();

        offer.setOfferType("UPLOADED");
        offer.setFileData(pdfBytes);
        offer.setFileName(originalFilename);
        offer.setFileContentType("application/pdf");
        offer.setFileSizeBytes(file.getSize());
        offer.setUploadedAt(Instant.now());
        offer.setVersionNumber(nextVersion);
        offer.setStatus(OfferStatus.PENDING);
        offer.setSentAt(Instant.now());
        offer.setRespondedAt(null);
        offer.setRejectionReason(null);
        offer.setViewedAt(null);

        OfferLetter saved = offerLetterRepository.save(offer);

        auditService.log(companyId, actor.getId(), actor.getEmail(), "OFFER_REPLACED",
                "OFFER_LETTER", saved.getId().toString(),
                "Replaced offer letter v" + nextVersion + " (" + originalFilename + ", prev: " + previousFile + ")"
                        + (reason != null && !reason.isBlank() ? " Reason: " + reason.trim() : ""),
                null);

        candidateNotificationService.notifyOfferIssued(saved, true);
        return toOfferResponse(saved);
    }

    @Transactional
    public OfferResponse resendOfferNotification(UUID offerId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OfferLetter offer = offerLetterRepository.findByIdAndCompanyId(offerId, companyId)
                .orElseThrow(() -> ApiException.notFound("Offer letter not found"));
        if (offer.getStatus() != OfferStatus.PENDING) {
            throw ApiException.badRequest("Only pending offer letters can be resent");
        }
        offer.setSentAt(Instant.now());
        OfferLetter saved = offerLetterRepository.save(offer);
        auditService.log(companyId, actor.getId(), actor.getEmail(), "OFFER_RESENT",
                "OFFER_LETTER", saved.getId().toString(), "Resent offer letter notification", null);
        candidateNotificationService.notifyOfferIssued(saved, false);
        return toOfferResponse(saved);
    }

    @Transactional(readOnly = true)
    public ResumeFilePayload downloadCompanyOfferLetter(UUID offerId) {
        UUID companyId = TenantContext.requireCompanyId();
        OfferLetter offer = offerLetterRepository.findByIdAndCompanyId(offerId, companyId)
                .orElseThrow(() -> ApiException.notFound("Offer letter not found"));
        return buildOfferFilePayload(offer);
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
    private static final Set<String> ALLOWED_RESUME_EXTENSIONS = Set.of(".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png");
    private static final Set<String> ALLOWED_RESUME_MIME_TYPES = Set.of(
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "image/jpeg",
            "image/jpg",
            "image/png",
            "application/octet-stream"
    );

    public record ResumeFilePayload(byte[] data, String filename, String contentType) {}

    public static void validateDocumentFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Please select a file to upload");
        }
        if (file.getSize() > MAX_RESUME_SIZE_BYTES) {
            throw ApiException.badRequest("File size must not exceed 5 MB");
        }
        String originalFilename = file.getOriginalFilename() != null ? file.getOriginalFilename().trim() : "";
        String lowerName = originalFilename.toLowerCase(Locale.ROOT);
        boolean validExt = ALLOWED_RESUME_EXTENSIONS.stream().anyMatch(lowerName::endsWith);
        if (!validExt) {
            throw ApiException.badRequest("Unsupported file format. Please upload a PDF, JPG, JPEG, PNG, DOC, or DOCX file.");
        }
        String contentType = file.getContentType();
        if (contentType != null && !contentType.isBlank()) {
            String normalizedMime = contentType.toLowerCase(Locale.ROOT).split(";")[0].trim();
            if (!ALLOWED_RESUME_MIME_TYPES.contains(normalizedMime)) {
                throw ApiException.badRequest("Unsupported file MIME type (" + normalizedMime + "). Allowed formats: PDF, JPG, JPEG, PNG, DOC, DOCX.");
            }
        }
        try {
            validateFileSignature(file.getBytes(), lowerName);
        } catch (IOException e) {
            throw ApiException.badRequest("Unable to read uploaded file content");
        }
    }

    private static void validateFileSignature(byte[] bytes, String lowerName) {
        if (bytes == null || bytes.length < 4) {
            throw ApiException.badRequest("Uploaded file appears empty or corrupted");
        }
        if (lowerName.endsWith(".pdf")) {
            boolean isPdf = bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F';
            if (!isPdf) {
                throw ApiException.badRequest("Invalid PDF file signature. Please upload a valid PDF document.");
            }
        } else if (lowerName.endsWith(".png")) {
            boolean isPng = (bytes[0] & 0xFF) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G';
            if (!isPng) {
                throw ApiException.badRequest("Invalid PNG image signature. Please upload a valid PNG file.");
            }
        } else if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) {
            boolean isJpg = (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF;
            if (!isJpg) {
                throw ApiException.badRequest("Invalid JPEG image signature. Please upload a valid JPG/JPEG file.");
            }
        } else if (lowerName.endsWith(".docx")) {
            boolean isZip = (bytes[0] & 0xFF) == 0x50 && (bytes[1] & 0xFF) == 0x4B
                    && (bytes[2] & 0xFF) == 0x03 && (bytes[3] & 0xFF) == 0x04;
            if (!isZip) {
                throw ApiException.badRequest("Invalid DOCX file signature. Please upload a valid Word (.docx) document.");
            }
        } else if (lowerName.endsWith(".doc")) {
            boolean isOle = (bytes[0] & 0xFF) == 0xD0 && (bytes[1] & 0xFF) == 0xCF
                    && (bytes[2] & 0xFF) == 0x11 && (bytes[3] & 0xFF) == 0xE0;
            if (!isOle) {
                throw ApiException.badRequest("Invalid DOC file signature. Please upload a valid Word (.doc) document.");
            }
        }
    }

    public static String resolveContentType(String filename, String rawContentType) {
        String lower = filename != null ? filename.toLowerCase(Locale.ROOT) : "";
        if (lower.endsWith(".pdf")) return "application/pdf";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        if (lower.endsWith(".doc")) return "application/msword";
        return rawContentType != null && !rawContentType.isBlank() ? rawContentType : "application/octet-stream";
    }

    private static final java.util.regex.Pattern EMAIL_PATTERN =
            java.util.regex.Pattern.compile("^[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}$");
    private static final java.util.regex.Pattern PHONE_PATTERN =
            java.util.regex.Pattern.compile("^\\d{10}$");
    private static final java.util.regex.Pattern ALPHA_NAME_PATTERN =
            java.util.regex.Pattern.compile("^[\\p{L}\\s.'\\-]+$");
    private static final java.util.regex.Pattern PIN_CODE_PATTERN =
            java.util.regex.Pattern.compile("^\\d{6}$");
    private static final java.util.regex.Pattern HAS_LETTER_PATTERN =
            java.util.regex.Pattern.compile(".*\\p{L}.*");

    private boolean isValidEmail(String email) {
        return email != null && EMAIL_PATTERN.matcher(email.trim()).matches();
    }

    private boolean isValidName(String name) {
        if (name == null || name.isBlank()) return false;
        String trimmed = name.trim();
        return ALPHA_NAME_PATTERN.matcher(trimmed).matches() && HAS_LETTER_PATTERN.matcher(trimmed).matches();
    }

    private boolean isValidPhone(String phone) {
        if (phone == null || phone.isBlank()) return false;
        return PHONE_PATTERN.matcher(phone.trim()).matches();
    }

    private boolean isValidPostalCode(String postalCode) {
        return postalCode != null && PIN_CODE_PATTERN.matcher(postalCode.trim()).matches();
    }

    private boolean isValidSkills(String skillsRaw) {
        if (skillsRaw == null || skillsRaw.isBlank()) return false;
        String[] tokens = skillsRaw.split(",");
        boolean hasAny = false;
        for (String token : tokens) {
            String trimmed = token.trim();
            if (trimmed.isEmpty()) continue;
            hasAny = true;
            if (!HAS_LETTER_PATTERN.matcher(trimmed).matches()) {
                return false;
            }
        }
        return hasAny;
    }

    private boolean isValidUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) return true;
        try {
            java.net.URI uri = java.net.URI.create(rawUrl.trim());
            String scheme = uri.getScheme();
            return scheme != null
                    && (scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))
                    && uri.getHost() != null
                    && !uri.getHost().isBlank();
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private boolean looksLikeRawPdf(String text) {
        if (text == null) return false;
        return text.contains("%PDF-") || text.contains("ReportLab") || text.contains("1 0 obj") || text.contains("/BaseFont");
    }

    @Transactional
    public CandidateProfileResponse updateCandidateProfile(CandidateProfileRequest request, UserPrincipal principal) {
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));

        String fullName = request.getFullName() != null ? request.getFullName().trim() : "";
        if (!isValidName(fullName)) {
            throw ApiException.badRequest("Please enter a valid name without numbers.");
        }
        String email = request.getEmail() != null && !request.getEmail().isBlank()
                ? request.getEmail().trim().toLowerCase(Locale.ROOT)
                : user.getEmail();
        if (!isValidEmail(email)) {
            throw ApiException.badRequest("Please enter a valid email address.");
        }
        if (!email.equalsIgnoreCase(user.getEmail()) && userRepository.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("This email address is already registered to another account");
        }
        String phone = request.getPhone() != null ? request.getPhone().trim() : "";
        if (!isValidPhone(phone)) {
            throw ApiException.badRequest("Please enter a valid 10-digit mobile number.");
        }
        String address = request.getAddress() != null ? request.getAddress().trim() : "";
        if (address.isEmpty()) {
            throw ApiException.badRequest("Complete Address is required.");
        }
        String city = request.getCity() != null ? request.getCity().trim() : "";
        if (!city.isEmpty() && !isValidName(city)) {
            throw ApiException.badRequest("Please enter a valid city name without numbers.");
        }
        String state = request.getState() != null ? request.getState().trim() : "";
        if (!state.isEmpty() && !isValidName(state)) {
            throw ApiException.badRequest("Please enter a valid state name without numbers.");
        }
        String postalCode = request.getPostalCode() != null ? request.getPostalCode().trim() : "";
        if (!postalCode.isEmpty() && !isValidPostalCode(postalCode)) {
            throw ApiException.badRequest("Please enter a valid 6-digit Indian PIN code.");
        }
        String skills = request.getSkills() != null ? request.getSkills().trim() : "";
        String primarySkills = request.getPrimarySkills() != null ? request.getPrimarySkills().trim() : "";
        boolean hasSkills = !skills.isEmpty() || !primarySkills.isEmpty();
        if (!hasSkills) {
            throw ApiException.badRequest("Please enter valid skill names.");
        }
        if ((!skills.isEmpty() && !isValidSkills(skills)) || (!primarySkills.isEmpty() && !isValidSkills(primarySkills))) {
            throw ApiException.badRequest("Please enter valid skill names.");
        }
        if (request.getEducationalQualification() == null || request.getEducationalQualification().isBlank()) {
            throw ApiException.badRequest("Education qualification is required.");
        }
        if (request.getExperienceYears() != null && request.getExperienceYears() < 0) {
            throw ApiException.badRequest("Experience years must be a non-negative number.");
        }
        if (request.getRelevantExperienceYears() != null && request.getRelevantExperienceYears() < 0) {
            throw ApiException.badRequest("Relevant experience years must be a non-negative number.");
        }
        if (request.getGraduationYear() != null) {
            int maxGradYear = java.time.Year.now().getValue() + 6;
            if (request.getGraduationYear() < 1950 || request.getGraduationYear() > maxGradYear) {
                throw ApiException.badRequest("Please enter a valid 4-digit graduation year between 1950 and " + maxGradYear + ".");
            }
        }
        if (!isValidUrl(request.getLinkedinUrl())) {
            throw ApiException.badRequest("Please enter a valid LinkedIn URL (starting with http:// or https://).");
        }
        if (!isValidUrl(request.getPortfolioUrl())) {
            throw ApiException.badRequest("Please enter a valid Portfolio URL (starting with http:// or https://).");
        }

        user.setFullName(fullName);
        user.setEmail(email);
        user.setPhone(phone);
        userRepository.save(user);

        CandidateProfile profile = candidateProfileRepository.findByUserId(user.getId())
                .orElseGet(() -> CandidateProfile.builder().user(user).build());

        profile.setHeadline(request.getHeadline());
        profile.setSummary(looksLikeRawPdf(request.getSummary()) ? null : request.getSummary());
        profile.setSkills(request.getSkills());
        profile.setPrimarySkills(request.getPrimarySkills());
        profile.setExperienceYears(request.getExperienceYears());
        profile.setRelevantExperienceYears(request.getRelevantExperienceYears());
        profile.setCurrentDesignation(request.getCurrentDesignation());
        profile.setPreferredRole(request.getPreferredRole());
        profile.setCurrentCompany(request.getCurrentCompany());
        profile.setEmploymentTypePreference(request.getEmploymentTypePreference());
        profile.setCurrentCtc(request.getCurrentCtc());
        profile.setExpectedCtc(request.getExpectedCtc());
        profile.setCtcNegotiable(request.getCtcNegotiable());
        profile.setNoticePeriod(request.getNoticePeriod());
        profile.setNoticePeriodDays(request.getNoticePeriodDays());
        profile.setEarliestJoiningDate(request.getEarliestJoiningDate());
        profile.setServingNoticePeriod(request.getServingNoticePeriod());
        profile.setEducationalQualification(request.getEducationalQualification().trim());
        profile.setSpecialization(request.getSpecialization());
        profile.setCertifications(request.getCertifications());
        profile.setLocation(request.getLocation());
        profile.setAddress(address);
        profile.setCity(request.getCity() != null ? request.getCity().trim() : null);
        profile.setState(request.getState() != null ? request.getState().trim() : null);
        profile.setCountry(request.getCountry() != null ? request.getCountry().trim() : null);
        profile.setPostalCode(request.getPostalCode() != null ? request.getPostalCode().trim() : null);
        if (request.getResumeFilename() != null && profile.getResumeData() == null) {
            profile.setResumeFilename(request.getResumeFilename());
        }
        profile.setResumeUrl(request.getResumeUrl() != null ? request.getResumeUrl().trim() : null);
        profile.setLinkedinUrl(request.getLinkedinUrl() != null && !request.getLinkedinUrl().isBlank()
                ? request.getLinkedinUrl().trim()
                : null);
        profile.setPortfolioUrl(request.getPortfolioUrl() != null && !request.getPortfolioUrl().isBlank()
                ? request.getPortfolioUrl().trim()
                : null);
        profile.setGraduationYear(request.getGraduationYear());

        CandidateProfile saved = candidateProfileRepository.save(profile);
        return toCandidateProfileResponse(user, saved);
    }

    @Transactional
    public CandidateProfileResponse uploadCandidateResume(MultipartFile file, UserPrincipal principal) {
        validateDocumentFile(file);
        String originalFilename = file.getOriginalFilename() != null ? file.getOriginalFilename().trim() : "resume.pdf";

        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));
        CandidateProfile profile = candidateProfileRepository.findByUserId(user.getId())
                .orElseGet(() -> CandidateProfile.builder().user(user).build());

        byte[] fileBytes;
        try {
            fileBytes = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("Failed to read uploaded resume file");
        }
        profile.setResumeData(fileBytes);
        profile.setResumeFilename(originalFilename);
        profile.setResumeContentType(resolveContentType(originalFilename, file.getContentType()));
        profile.setResumeSizeBytes(file.getSize());
        profile.setResumeUploadedAt(Instant.now());

        CandidateProfile saved = candidateProfileRepository.save(profile);
        return toCandidateProfileResponse(user, saved);
    }

    private boolean isBlank(String val) {
        return val == null || val.isBlank();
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
        return resolveApplicationResumePayload(app);
    }

    @Transactional(readOnly = true)
    public ResumeFilePayload getCandidateApplicationResumeFile(UUID applicationId, UserPrincipal principal) {
        JobApplication app = applicationRepository.findById(applicationId)
                .orElseThrow(() -> ApiException.notFound("Application not found"));
        if (!app.getCandidate().getId().equals(principal.getId())) {
            throw ApiException.forbidden("You can only access resumes for your own applications");
        }
        return resolveApplicationResumePayload(app);
    }

    private ResumeFilePayload resolveApplicationResumePayload(JobApplication app) {

        if (app.getResumeData() != null && app.getResumeData().length > 0) {
            String filename = app.getResumeSnapshotFilename() != null ? app.getResumeSnapshotFilename() : "resume.pdf";
            return new ResumeFilePayload(
                    app.getResumeData(),
                    filename,
                    resolveContentType(filename, app.getResumeContentType())
            );
        }

        CandidateProfile profile = candidateProfileRepository.findByUserId(app.getCandidate().getId()).orElse(null);
        if (profile != null && profile.getResumeData() != null && profile.getResumeData().length > 0) {
            String filename = profile.getResumeFilename() != null
                    ? profile.getResumeFilename()
                    : (app.getResumeSnapshotFilename() != null ? app.getResumeSnapshotFilename() : "resume.pdf");
            return new ResumeFilePayload(
                    profile.getResumeData(),
                    filename,
                    resolveContentType(filename, profile.getResumeContentType())
            );
        }

        CandidateResume central = resolveCentralizedResume(app);
        if (central != null && central.getFileData() != null && central.getFileData().length > 0) {
            return new ResumeFilePayload(
                    central.getFileData(),
                    central.getFileName() != null ? central.getFileName() : "resume.pdf",
                    resolveContentType(central.getFileName(), central.getContentType())
            );
        }

        throw ApiException.notFound("Candidate has not uploaded a resume file");
    }

    private CandidateResume resolveCentralizedResume(JobApplication app) {
        UUID companyId = app.getCompany().getId();
        UUID candidateRecordId = app.getCandidateRecord() != null ? app.getCandidateRecord().getId() : null;
        if (candidateRecordId == null && app.getCandidate() != null && app.getCandidate().getEmail() != null) {
            candidateRecordId = candidateRepository.findByCompanyIdAndEmailIgnoreCase(companyId, app.getCandidate().getEmail())
                    .map(Candidate::getId)
                    .orElse(null);
        }
        if (candidateRecordId == null) {
            return null;
        }
        List<CandidateResume> resumes = candidateResumeRepository.findAllByCandidateIdAndCompanyIdOrderByUploadedAtDesc(
                candidateRecordId, companyId);
        if (resumes.isEmpty()) {
            return null;
        }
        return resumes.stream().filter(CandidateResume::isPrimary).findFirst().orElse(resumes.get(0));
    }

    @Transactional
    public List<JobResponse> listPublishedJobs() {
        closeExpiredPublishedJobs();
        return jobOpeningRepository.findAllByStatusOrderByPublishedAtDesc(JobStatus.PUBLISHED).stream()
                .map(this::toJobResponse)
                .toList();
    }

    @Transactional
    public ApplicationResponse applyForJob(UUID jobId, ApplyJobRequest request, UserPrincipal principal) {
        return applyForJob(jobId, request, null, principal);
    }

    @Transactional
    public ApplicationResponse applyForJob(UUID jobId, ApplyJobRequest request, MultipartFile resumeFile, UserPrincipal principal) {
        JobOpening job = jobOpeningRepository.findById(jobId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));
        if (isDeadlineExpired(job.getApplicationDeadline())) {
            closeIfExpired(job);
            throw ApiException.badRequest("This job opening is closed because the application deadline has passed");
        }
        if (job.getStatus() != JobStatus.PUBLISHED) {
            throw ApiException.badRequest("This job opening is not accepting applications");
        }
        if (applicationRepository.existsByJobIdAndCandidateId(jobId, principal.getId())) {
            throw ApiException.conflict("You have already applied for this job");
        }

        User candidate = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("Candidate user not found"));
        CandidateProfile profile = candidateProfileRepository.findByUserId(candidate.getId()).orElse(null);

        byte[] appResumeData = null;
        String appResumeFilename = null;
        String appResumeContentType = null;
        Long appResumeSizeBytes = null;
        Instant appResumeUploadedAt = null;

        if (resumeFile != null && !resumeFile.isEmpty()) {
            validateDocumentFile(resumeFile);
            try {
                appResumeData = resumeFile.getBytes();
            } catch (IOException e) {
                throw ApiException.badRequest("Failed to read uploaded resume file");
            }
            appResumeFilename = resumeFile.getOriginalFilename() != null ? resumeFile.getOriginalFilename().trim() : "resume.pdf";
            appResumeContentType = resolveContentType(appResumeFilename, resumeFile.getContentType());
            appResumeSizeBytes = resumeFile.getSize();
            appResumeUploadedAt = Instant.now();

            // Populate profile resume only if the candidate doesn't already have one (never overwrite existing profile resume)
            if (profile == null) {
                profile = candidateProfileRepository.save(CandidateProfile.builder()
                        .user(candidate)
                        .resumeData(appResumeData)
                        .resumeFilename(appResumeFilename)
                        .resumeContentType(appResumeContentType)
                        .resumeSizeBytes(appResumeSizeBytes)
                        .resumeUploadedAt(appResumeUploadedAt)
                        .build());
            } else if (profile.getResumeData() == null || profile.getResumeData().length == 0) {
                profile.setResumeData(appResumeData);
                profile.setResumeFilename(appResumeFilename);
                profile.setResumeContentType(appResumeContentType);
                profile.setResumeSizeBytes(appResumeSizeBytes);
                profile.setResumeUploadedAt(appResumeUploadedAt);
                candidateProfileRepository.save(profile);
            }
        } else if (profile != null && profile.getResumeData() != null && profile.getResumeData().length > 0) {
            appResumeData = profile.getResumeData();
            appResumeFilename = profile.getResumeFilename();
            appResumeContentType = profile.getResumeContentType();
            appResumeSizeBytes = profile.getResumeSizeBytes();
            appResumeUploadedAt = profile.getResumeUploadedAt();
        }

        List<ApplicationFormField> formFields = deserializeFormFields(job.getApplicationFormSchema());
        Map<String, String> submittedResponses = request != null && request.getFormResponses() != null
                ? new LinkedHashMap<>(request.getFormResponses())
                : new LinkedHashMap<>();
        for (ApplicationFormField field : formFields) {
            if (field.getType() != null && field.getType().equalsIgnoreCase("file") && appResumeData != null) {
                String val = submittedResponses.get(field.getKey());
                if ((val == null || val.isBlank()) && appResumeFilename != null) {
                    submittedResponses.put(field.getKey(), appResumeFilename);
                }
            }
            if (field.isRequired()) {
                String val = submittedResponses.get(field.getKey());
                if ((val == null || val.isBlank()) && !(field.getType() != null && field.getType().equalsIgnoreCase("file") && appResumeData != null)) {
                    throw ApiException.badRequest("Required application field is missing: " + field.getLabel());
                }
            }
        }

        List<PipelineStageConfig> pipelineStages = deserializePipelineStages(job.getPipelineStages());
        PipelineStageConfig firstStage = pipelineStages.get(0);

        JobApplication app = applicationRepository.save(JobApplication.builder()
                .company(job.getCompany())
                .job(job)
                .candidate(candidate)
                .stage(firstStage.getMappedStage())
                .currentStageKey(firstStage.getKey())
                .coverLetter(request != null ? request.getCoverLetter() : null)
                .resumeSnapshotUrl(profile != null ? profile.getResumeUrl() : null)
                .resumeSnapshotFilename(appResumeFilename != null ? appResumeFilename : (profile != null ? profile.getResumeFilename() : null))
                .resumeData(appResumeData)
                .resumeContentType(appResumeContentType)
                .resumeSizeBytes(appResumeSizeBytes)
                .resumeUploadedAt(appResumeUploadedAt)
                .formResponses(serializeFormResponses(submittedResponses))
                .appliedAt(Instant.now())
                .build());

        auditService.log(job.getCompany().getId(), candidate.getId(), candidate.getEmail(),
                "CANDIDATE_APPLIED", "JOB_APPLICATION", app.getId().toString(),
                "Applied to job: " + job.getTitle(), null);

        return toCandidateApplicationResponse(app);
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> listCandidateApplications(UserPrincipal principal) {
        return applicationRepository.findAllByCandidateIdOrderByAppliedAtDesc(principal.getId()).stream()
                .map(this::toCandidateApplicationResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<InterviewResponse> listCandidateInterviews(UserPrincipal principal) {
        return interviewRepository.findAllByApplicationCandidateIdOrderByScheduledAtAsc(principal.getId()).stream()
                .map(this::toCandidateInterviewResponse)
                .toList();
    }

    private boolean isOfferCurrentlyActive(OfferLetter o) {
        if (o == null || o.getStatus() != OfferStatus.ACCEPTED) {
            return false;
        }
        var membershipOpt = membershipRepository.findBySourceOfferId(o.getId());
        if (membershipOpt.isPresent()) {
            var m = membershipOpt.get();
            if (m.getStatus() == com.enterprise.platform.company.MembershipStatus.INACTIVE
                    || "EXITED".equalsIgnoreCase(m.getEmploymentStatus())
                    || "LEFT".equalsIgnoreCase(m.getEmploymentStatus())) {
                return false;
            }
            return true;
        }
        var onboardingOpt = onboardingRecordRepository.findByOfferId(o.getId());
        return onboardingOpt.map(ob -> ob.getStatus() != com.enterprise.platform.onboarding.OnboardingStatus.CANCELLED)
                .orElse(true);
    }

    @Transactional(readOnly = true)
    public List<OfferResponse> listCandidateOffers(UserPrincipal principal) {
        List<OfferLetter> all = offerLetterRepository.findAllByApplicationCandidateIdOrderBySentAtDesc(principal.getId());
        OfferLetter activeAccepted = all.stream()
                .filter(this::isOfferCurrentlyActive)
                .findFirst()
                .orElse(null);
        return all.stream()
                .map(o -> {
                    OfferResponse resp = toOfferResponse(o);
                    boolean isActive = isOfferCurrentlyActive(o);
                    resp.setActiveAcceptedOffer(isActive);
                    if (o.getStatus() == OfferStatus.PENDING && activeAccepted != null && !activeAccepted.getId().equals(o.getId())) {
                        resp.setBlockedByOtherActiveOffer(true);
                        resp.setActiveOfferCompanyName(activeAccepted.getCompany().getName());
                    }
                    return resp;
                })
                .toList();
    }

    @Transactional
    public ResumeFilePayload downloadCandidateOfferLetter(UUID offerId, UserPrincipal principal) {
        OfferLetter offer = offerLetterRepository.findById(offerId)
                .orElseThrow(() -> ApiException.notFound("Offer letter not found"));

        if (!offer.getApplication().getCandidate().getId().equals(principal.getId())) {
            throw ApiException.forbidden("You can only download your own offer letters");
        }

        if (offer.getViewedAt() == null) {
            offer.setViewedAt(Instant.now());
            offerLetterRepository.save(offer);
        }

        return buildOfferFilePayload(offer);
    }

    private ResumeFilePayload buildOfferFilePayload(OfferLetter offer) {
        if ("UPLOADED".equalsIgnoreCase(offer.getOfferType())
                && offer.getFileData() != null
                && offer.getFileData().length > 0) {
            String filename = offer.getFileName() != null && !offer.getFileName().isBlank()
                    ? offer.getFileName()
                    : "Offer_Letter.pdf";
            String contentType = offer.getFileContentType() != null && !offer.getFileContentType().isBlank()
                    ? offer.getFileContentType()
                    : "application/pdf";
            return new ResumeFilePayload(offer.getFileData(), filename, contentType);
        }

        StringBuilder sb = new StringBuilder();
        sb.append(offer.getCompany().getName()).append("\n");
        sb.append("============================================================\n");
        sb.append("OFFER OF EMPLOYMENT\n\n");
        sb.append("Candidate: ").append(offer.getApplication().getCandidate().getFullName()).append("\n");
        sb.append("Email: ").append(offer.getApplication().getCandidate().getEmail()).append("\n");
        sb.append("Position: ").append(offer.getPositionTitle()).append("\n");
        sb.append("Compensation: ").append(offer.getSalaryOffered()).append("\n");
        sb.append("Start Date: ").append(offer.getStartDate()).append("\n");
        sb.append("Status: ").append(offer.getStatus().name()).append("\n");
        sb.append("Issued At: ").append(offer.getSentAt()).append("\n");
        if (offer.getRespondedAt() != null) {
            sb.append("Responded At: ").append(offer.getRespondedAt()).append("\n");
        }
        if (offer.getRejectionReason() != null && !offer.getRejectionReason().isBlank()) {
            sb.append("Rejection Reason: ").append(offer.getRejectionReason()).append("\n");
        }
        sb.append("------------------------------------------------------------\n\n");
        if (offer.getTerms() != null && !offer.getTerms().isBlank()) {
            sb.append(HtmlSanitizer.toPlainText(offer.getTerms())).append("\n");
        }

        String safeTitle = offer.getPositionTitle().replaceAll("[^a-zA-Z0-9_-]+", "_");
        String filename = "Offer_Letter_" + safeTitle + ".txt";
        return new ResumeFilePayload(
                sb.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8),
                filename,
                "text/plain; charset=UTF-8"
        );
    }

    @Transactional
    public OfferResponse respondToOffer(
            UUID offerId,
            OfferStatus decision,
            String rejectionReason,
            UserPrincipal principal
    ) {
        if (decision != OfferStatus.ACCEPTED
                && decision != OfferStatus.DECLINED
                && decision != OfferStatus.REJECTED) {
            throw ApiException.badRequest("Offer decision must be ACCEPTED or REJECTED");
        }

        OfferLetter offer = offerLetterRepository.findById(offerId)
                .orElseThrow(() -> ApiException.notFound("Offer letter not found"));

        if (!offer.getApplication().getCandidate().getId().equals(principal.getId())) {
            throw ApiException.forbidden("You can only respond to your own offer letters");
        }
        if (offer.getStatus() != OfferStatus.PENDING) {
            throw ApiException.badRequest("Offer letter has already been responded to");
        }

        boolean isRejected = decision == OfferStatus.DECLINED || decision == OfferStatus.REJECTED;
        if (isRejected && (rejectionReason == null || rejectionReason.isBlank())) {
            throw ApiException.badRequest("Please provide a rejection reason before submitting");
        }

        OfferStatus finalStatus = isRejected ? OfferStatus.REJECTED : OfferStatus.ACCEPTED;
        if (finalStatus == OfferStatus.ACCEPTED) {
            // Serialize concurrent offer acceptance attempts for this candidate
            userRepository.findByIdForUpdate(principal.getId())
                    .orElseThrow(() -> ApiException.notFound("Candidate user not found"));
            OfferLetter activeOther = offerLetterRepository
                    .findAllByApplicationCandidateIdOrderBySentAtDesc(principal.getId())
                    .stream()
                    .filter(other -> !other.getId().equals(offer.getId()))
                    .filter(this::isOfferCurrentlyActive)
                    .findFirst()
                    .orElse(null);
            if (activeOther != null) {
                throw ApiException.conflict("You already have an active accepted offer or employment with "
                        + activeOther.getCompany().getName()
                        + ". You can accept a new offer only after completing offboarding.");
            }
        }

        offer.setStatus(finalStatus);
        offer.setRespondedAt(Instant.now());
        if (isRejected) {
            offer.setRejectionReason(rejectionReason.trim());
        }
        OfferLetter saved = offerLetterRepository.save(offer);

        JobApplication app = offer.getApplication();
        if (finalStatus == OfferStatus.ACCEPTED) {
            List<PipelineStageConfig> stages = deserializePipelineStages(app.getJob().getPipelineStages());
            int hiredIdx = findFirstStageIndexByMappedStage(stages, ApplicationStage.HIRED);
            app.setStage(ApplicationStage.HIRED);
            app.setCurrentStageKey(hiredIdx >= 0 ? stages.get(hiredIdx).getKey() : "hired");
        } else {
            app.setStage(ApplicationStage.REJECTED);
            app.setCurrentStageKey("rejected");
        }
        applicationRepository.save(app);

        auditService.log(offer.getCompany().getId(), principal.getId(), principal.getEmail(),
                "OFFER_" + finalStatus.name(), "OFFER_LETTER", saved.getId().toString(),
                "Candidate responded to offer: " + finalStatus.name(), null);

        if (finalStatus == OfferStatus.ACCEPTED) {
            List<OfferLetter> otherPendingSameCompany = offerLetterRepository
                    .findAllByCompanyIdAndApplicationCandidateIdAndStatusAndIdNot(
                            offer.getCompany().getId(), principal.getId(), OfferStatus.PENDING, offer.getId());
            for (OfferLetter other : otherPendingSameCompany) {
                other.setStatus(OfferStatus.DECLINED);
                other.setRespondedAt(Instant.now());
                other.setRejectionReason("Automatically closed: candidate accepted another offer from this company");
                offerLetterRepository.save(other);

                JobApplication otherApp = other.getApplication();
                otherApp.setStage(ApplicationStage.REJECTED);
                otherApp.setCurrentStageKey("rejected");
                applicationRepository.save(otherApp);

                auditService.log(offer.getCompany().getId(), principal.getId(), principal.getEmail(),
                        "OFFER_AUTO_DECLINED", "OFFER_LETTER", other.getId().toString(),
                        "Auto-declined duplicate company offer after candidate accepted offer " + saved.getId(), null);
            }

            onboardingService.triggerOnboardingForAcceptedOffer(
                    offer.getCompany(),
                    app.getCandidate(),
                    app.getId(),
                    offer.getId(),
                    offer.getPositionTitle(),
                    offer.getStartDate()
            );

            // Notify HR (offer issuer) that the candidate accepted the offer and is ready for Employee Conversion
            onboardingService.createNotification(
                    offer.getCompany(),
                    null,
                    offer.getIssuedBy(),
                    "Offer Accepted — Ready for Employee Conversion",
                    app.getCandidate().getFullName() + " accepted the offer for " + offer.getPositionTitle()
                            + ". Open Employee Conversion to create their official employee account.",
                    "OFFER_ACCEPTED"
            );
        }

        return toOfferResponse(saved);
    }

    // =========================================================================
    // Mappers
    // =========================================================================

    private String normalizeCurrency(String currency) {
        if (currency == null || currency.isBlank()) {
            return "INR";
        }
        return currency.trim().toUpperCase(Locale.ROOT);
    }

    private String formatSalaryRange(
            BigDecimal min,
            BigDecimal max,
            String currency,
            SalaryFrequency frequency,
            String fallbackRange) {
        if (min == null && max == null) {
            return fallbackRange != null && !fallbackRange.isBlank() ? fallbackRange.trim() : null;
        }
        String code = normalizeCurrency(currency);
        String symbol = switch (code) {
            case "USD" -> "$";
            case "EUR" -> "€";
            case "GBP" -> "£";
            default -> "₹";
        };
        Locale locale = "INR".equals(code) ? Locale.forLanguageTag("en-IN") : Locale.US;
        NumberFormat nf = NumberFormat.getNumberInstance(locale);
        nf.setMaximumFractionDigits(0);

        String rangePart;
        if (min != null && max != null && min.compareTo(max) != 0) {
            rangePart = symbol + nf.format(min) + " – " + symbol + nf.format(max);
        } else {
            BigDecimal single = min != null ? min : max;
            rangePart = symbol + nf.format(single);
        }

        String freqSuffix = switch (frequency != null ? frequency : SalaryFrequency.YEARLY) {
            case HOURLY -> " / hour";
            case DAILY -> " / day";
            case MONTHLY -> " / month";
            case YEARLY -> " / year";
        };
        return rangePart + freqSuffix;
    }

    private JobResponse toJobResponse(JobOpening j) {
        return toJobResponse(j, 0L, 0L, Map.of());
    }

    private JobResponse toJobResponse(
            JobOpening j,
            long applicationCount,
            long newApplications,
            Map<ApplicationStage, Long> stageCounts) {
        String effectiveSalaryRange = (j.getSalaryMin() != null || j.getSalaryMax() != null)
                ? formatSalaryRange(j.getSalaryMin(), j.getSalaryMax(), j.getSalaryCurrency(), j.getSalaryFrequency(), j.getSalaryRange())
                : j.getSalaryRange();
        return JobResponse.builder()
                .id(j.getId())
                .companyId(j.getCompany().getId())
                .companyName(j.getCompany().getName())
                .companyIndustry(j.getCompany().getIndustry())
                .companySize(j.getCompany().getSize())
                .companyDomain(j.getCompany().getDomain())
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
                .salaryRange(effectiveSalaryRange)
                .salaryMin(j.getSalaryMin())
                .salaryMax(j.getSalaryMax())
                .salaryCurrency(normalizeCurrency(j.getSalaryCurrency()))
                .salaryFrequency(j.getSalaryFrequency() != null ? j.getSalaryFrequency() : SalaryFrequency.YEARLY)
                .status(j.getStatus())
                .publishedAt(j.getPublishedAt())
                .createdAt(j.getCreatedAt())
                .applicationCount(applicationCount)
                .newApplications(newApplications)
                .newApplicationsToday(newApplications)
                .stageCounts(stageCounts)
                .applicationFormFields(deserializeFormFields(j.getApplicationFormSchema()))
                .pipelineStages(deserializePipelineStages(j.getPipelineStages()))
                .build();
    }

    private CandidateProfileResponse toCandidateProfileResponse(User u, CandidateProfile p) {
        boolean hasFile = p != null && p.getResumeData() != null && p.getResumeData().length > 0;
        String cleanSummary = (p != null && !looksLikeRawPdf(p.getSummary())) ? p.getSummary() : null;

        List<String> completedSections = new ArrayList<>();
        List<String> incompleteSections = new ArrayList<>();
        int pct = 0;

        boolean basicDone = !isBlank(u.getFullName()) && isValidEmail(u.getEmail());
        if (basicDone) { pct += 25; completedSections.add("Basic Information"); }
        else { incompleteSections.add("Basic Information"); }

        boolean contactDone = isValidPhone(u.getPhone()) && p != null && !isBlank(p.getAddress());
        if (contactDone) { pct += 20; completedSections.add("Contact Information"); }
        else { incompleteSections.add("Contact Information"); }

        boolean summaryDone = !isBlank(cleanSummary);
        if (summaryDone) { pct += 10; completedSections.add("Professional Summary"); }
        else { incompleteSections.add("Professional Summary"); }

        boolean skillsDone = p != null && (!isBlank(p.getSkills()) || !isBlank(p.getPrimarySkills()));
        if (skillsDone) { pct += 15; completedSections.add("Skills"); }
        else { incompleteSections.add("Skills"); }

        boolean eduDone = p != null && !isBlank(p.getEducationalQualification());
        if (eduDone) { pct += 15; completedSections.add("Education"); }
        else { incompleteSections.add("Education"); }

        boolean expDone = p != null && (p.getExperienceYears() != null || !isBlank(p.getCurrentDesignation()) || !isBlank(p.getCurrentCompany()));
        if (expDone) { pct += 10; completedSections.add("Work Experience"); }
        else { incompleteSections.add("Work Experience"); }

        if (hasFile) { pct += 5; completedSections.add("Resume"); }
        else { incompleteSections.add("Resume"); }

        List<String> missingMandatory = new ArrayList<>();
        if (isBlank(u.getFullName())) missingMandatory.add("Full Name");
        if (!isValidEmail(u.getEmail())) missingMandatory.add("Email Address");
        if (!isValidPhone(u.getPhone())) missingMandatory.add("Phone Number");
        if (p == null || isBlank(p.getAddress())) missingMandatory.add("Complete Address");
        if (!skillsDone) missingMandatory.add("Skills");
        if (!eduDone) missingMandatory.add("Education");
        if (!hasFile) missingMandatory.add("Resume");

        return CandidateProfileResponse.builder()
                .userId(u.getId())
                .fullName(u.getFullName())
                .email(u.getEmail())
                .phone(u.getPhone())
                .address(p != null ? p.getAddress() : null)
                .city(p != null ? p.getCity() : null)
                .state(p != null ? p.getState() : null)
                .country(p != null ? p.getCountry() : null)
                .postalCode(p != null ? p.getPostalCode() : null)
                .headline(p != null ? p.getHeadline() : null)
                .summary(cleanSummary)
                .skills(p != null ? p.getSkills() : null)
                .primarySkills(p != null ? p.getPrimarySkills() : null)
                .experienceYears(p != null ? p.getExperienceYears() : null)
                .relevantExperienceYears(p != null ? p.getRelevantExperienceYears() : null)
                .currentDesignation(p != null ? p.getCurrentDesignation() : null)
                .preferredRole(p != null ? p.getPreferredRole() : null)
                .currentCompany(p != null ? p.getCurrentCompany() : null)
                .employmentTypePreference(p != null ? p.getEmploymentTypePreference() : null)
                .currentCtc(p != null ? p.getCurrentCtc() : null)
                .expectedCtc(p != null ? p.getExpectedCtc() : null)
                .ctcNegotiable(p != null ? p.getCtcNegotiable() : null)
                .noticePeriod(p != null ? p.getNoticePeriod() : null)
                .noticePeriodDays(p != null ? p.getNoticePeriodDays() : null)
                .earliestJoiningDate(p != null ? p.getEarliestJoiningDate() : null)
                .servingNoticePeriod(p != null ? p.getServingNoticePeriod() : null)
                .educationalQualification(p != null ? p.getEducationalQualification() : null)
                .specialization(p != null ? p.getSpecialization() : null)
                .certifications(p != null ? p.getCertifications() : null)
                .location(p != null ? p.getLocation() : null)
                .resumeFilename(p != null ? p.getResumeFilename() : null)
                .resumeUrl(p != null ? p.getResumeUrl() : null)
                .resumeContentType(p != null ? p.getResumeContentType() : null)
                .resumeSizeBytes(p != null ? p.getResumeSizeBytes() : null)
                .resumeUploadedAt(p != null ? p.getResumeUploadedAt() : null)
                .hasUploadedResume(hasFile)
                .linkedinUrl(p != null ? p.getLinkedinUrl() : null)
                .portfolioUrl(p != null ? p.getPortfolioUrl() : null)
                .graduationYear(p != null ? p.getGraduationYear() : null)
                .profileCompletionPercent(pct)
                .profileComplete(missingMandatory.isEmpty())
                .completedSections(completedSections)
                .incompleteSections(incompleteSections)
                .missingMandatoryFields(missingMandatory)
                .build();
    }

    private ApplicationResponse toCandidateApplicationResponse(JobApplication a) {
        ApplicationResponse full = toApplicationResponse(a);
        full.setHrNotes(null);
        if (full.getInterviews() != null) {
            full.getInterviews().forEach(i -> {
                i.setFeedback(null);
                i.setRating(null);
                i.setOutcome(null);
            });
        }
        return full;
    }

    private InterviewResponse toCandidateInterviewResponse(Interview i) {
        InterviewResponse full = toInterviewResponse(i);
        full.setFeedback(null);
        full.setRating(null);
        full.setOutcome(null);
        return full;
    }

    private ApplicationResponse toApplicationResponse(JobApplication a) {
        CandidateProfile profile = candidateProfileRepository.findByUserId(a.getCandidate().getId()).orElse(null);
        List<Interview> interviews = interviewRepository.findAllByApplicationIdOrderByScheduledAtAsc(a.getId());
        OfferLetter offer = offerLetterRepository.findByApplicationId(a.getId()).orElse(null);
        return toApplicationResponse(a, profile, interviews, offer);
    }

    private ApplicationResponse toApplicationResponse(
            JobApplication a,
            CandidateProfile profile,
            List<Interview> interviews,
            OfferLetter offer
    ) {
        boolean hasAppFile = a.getResumeData() != null && a.getResumeData().length > 0;
        boolean hasProfileFile = profile != null && profile.getResumeData() != null && profile.getResumeData().length > 0;
        CandidateResume central = (!hasAppFile && !hasProfileFile) ? resolveCentralizedResume(a) : null;
        boolean hasCentralFile = central != null && central.getFileData() != null && central.getFileData().length > 0;
        boolean hasFile = hasAppFile || hasProfileFile || hasCentralFile;
        String resumeFilename = hasAppFile && a.getResumeSnapshotFilename() != null
                ? a.getResumeSnapshotFilename()
                : (hasProfileFile && profile.getResumeFilename() != null
                        ? profile.getResumeFilename()
                        : (hasCentralFile ? central.getFileName() : a.getResumeSnapshotFilename()));
        String resumeContentType = hasAppFile
                ? resolveContentType(resumeFilename, a.getResumeContentType())
                : (hasProfileFile
                        ? resolveContentType(resumeFilename, profile.getResumeContentType())
                        : (hasCentralFile ? resolveContentType(resumeFilename, central.getContentType()) : null));
        Long resumeSizeBytes = hasAppFile
                ? a.getResumeSizeBytes()
                : (hasProfileFile ? profile.getResumeSizeBytes() : (hasCentralFile ? central.getFileSizeBytes() : null));
        Instant resumeUploadedAt = hasAppFile
                ? a.getResumeUploadedAt()
                : (hasProfileFile ? profile.getResumeUploadedAt() : (hasCentralFile ? central.getUploadedAt() : null));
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
                .candidatePrimarySkills(profile != null ? profile.getPrimarySkills() : null)
                .candidateExperienceYears(profile != null ? profile.getExperienceYears() : null)
                .candidateRelevantExperienceYears(profile != null ? profile.getRelevantExperienceYears() : null)
                .candidateCurrentDesignation(profile != null ? profile.getCurrentDesignation() : null)
                .candidatePreferredRole(profile != null ? profile.getPreferredRole() : null)
                .candidateCurrentCompany(profile != null ? profile.getCurrentCompany() : null)
                .candidateEmploymentTypePreference(profile != null ? profile.getEmploymentTypePreference() : null)
                .candidateCurrentCtc(profile != null ? profile.getCurrentCtc() : null)
                .candidateExpectedCtc(profile != null ? profile.getExpectedCtc() : null)
                .candidateCtcNegotiable(profile != null ? profile.getCtcNegotiable() : null)
                .candidateNoticePeriod(profile != null ? profile.getNoticePeriod() : null)
                .candidateNoticePeriodDays(profile != null ? profile.getNoticePeriodDays() : null)
                .candidateEarliestJoiningDate(profile != null ? profile.getEarliestJoiningDate() : null)
                .candidateServingNoticePeriod(profile != null ? profile.getServingNoticePeriod() : null)
                .candidateEducationalQualification(profile != null ? profile.getEducationalQualification() : null)
                .candidateSpecialization(profile != null ? profile.getSpecialization() : null)
                .candidateCertifications(profile != null ? profile.getCertifications() : null)
                .candidateLocation(profile != null ? profile.getLocation() : null)
                .candidateLinkedinUrl(profile != null ? profile.getLinkedinUrl() : null)
                .stage(a.getStage())
                .currentStageKey(a.getCurrentStageKey())
                .coverLetter(a.getCoverLetter())
                .resumeSnapshotUrl(a.getResumeSnapshotUrl() != null ? a.getResumeSnapshotUrl() : (profile != null ? profile.getResumeUrl() : null))
                .resumeFilename(resumeFilename)
                .resumeContentType(resumeContentType)
                .resumeSizeBytes(resumeSizeBytes)
                .resumeUploadedAt(resumeUploadedAt)
                .hasUploadedResume(hasFile)
                .hrNotes(a.getHrNotes())
                .appliedAt(a.getAppliedAt())
                .interviews(interviews.stream().map(this::toInterviewResponse).toList())
                .offerStatus(offer != null ? offer.getStatus() : null)
                .offer(offer != null ? toOfferResponse(offer) : null)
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
                .stageKey(i.getStageKey())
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
                .outcome(i.getOutcome())
                .build();
    }

    private OfferResponse toOfferResponse(OfferLetter o) {
        return OfferResponse.builder()
                .id(o.getId())
                .applicationId(o.getApplication().getId())
                .companyId(o.getCompany().getId())
                .jobId(o.getApplication().getJob().getId())
                .jobTitle(o.getApplication().getJob().getTitle())
                .candidateId(o.getApplication().getCandidate().getId())
                .companyName(o.getCompany().getName())
                .candidateName(o.getApplication().getCandidate().getFullName())
                .candidateEmail(o.getApplication().getCandidate().getEmail())
                .positionTitle(o.getPositionTitle())
                .salaryOffered(o.getSalaryOffered())
                .salaryAmount(o.getSalaryAmount())
                .salaryCurrency(normalizeCurrency(o.getSalaryCurrency()))
                .salaryFrequency(o.getSalaryFrequency() != null ? o.getSalaryFrequency() : SalaryFrequency.YEARLY)
                .startDate(o.getStartDate())
                .terms(o.getTerms())
                .status(o.getStatus())
                .sentAt(o.getSentAt())
                .respondedAt(o.getRespondedAt())
                .rejectionReason(o.getRejectionReason())
                .offerType(o.getOfferType() != null ? o.getOfferType() : "GENERATED")
                .fileName(o.getFileName())
                .fileContentType(o.getFileContentType())
                .fileSizeBytes(o.getFileSizeBytes())
                .uploadedAt(o.getUploadedAt())
                .hasUploadedFile(o.getFileData() != null && o.getFileData().length > 0)
                .versionNumber(o.getVersionNumber() != null ? o.getVersionNumber() : 1)
                .viewedAt(o.getViewedAt())
                .build();
    }
}
