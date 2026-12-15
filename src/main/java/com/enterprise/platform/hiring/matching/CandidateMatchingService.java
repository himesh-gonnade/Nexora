package com.enterprise.platform.hiring.matching;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.*;
import com.enterprise.platform.hiring.matching.dto.MatchingDtos.*;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CandidateMatchingService {

    private final JobOpeningRepository jobOpeningRepository;
    private final JobApplicationRepository applicationRepository;
    private final CandidateProfileRepository candidateProfileRepository;
    private final MatchingRunRepository matchingRunRepository;
    private final CandidateMatchRepository candidateMatchRepository;
    private final CompanyRepository companyRepository;
    private final UserRepository userRepository;
    private final SemanticMatchingEngine matchingEngine;
    private final AuditService auditService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Transactional(readOnly = true)
    public List<JobMatchingOverviewDto> listJobsForMatching() {
        UUID companyId = TenantContext.requireCompanyId();
        List<JobOpening> jobs = jobOpeningRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);

        return jobs.stream().map(job -> {
            int applicants = applicationRepository.findAllByJobId(job.getId()).size();
            Optional<MatchingRun> latest = matchingRunRepository
                    .findFirstByCompanyIdAndJobIdOrderByRunVersionDesc(companyId, job.getId());
            return JobMatchingOverviewDto.builder()
                    .jobId(job.getId())
                    .jobTitle(job.getTitle())
                    .departmentName(job.getDepartment() != null ? job.getDepartment().getName() : "Unassigned")
                    .jobStatus(job.getStatus().name())
                    .applicantCount(applicants)
                    .analyzedCount(latest.map(MatchingRun::getAnalyzedCount).orElse(0))
                    .lastAnalysisDate(latest.map(MatchingRun::getCreatedAt).orElse(null))
                    .analysisStatus(latest.map(r -> r.getAnalyzedCount() < applicants ? "OUTDATED" : "ANALYZED")
                            .orElse("NOT_ANALYZED"))
                    .latestRunId(latest.map(MatchingRun::getId).orElse(null))
                    .latestRunVersion(latest.map(MatchingRun::getRunVersion).orElse(null))
                    .build();
        }).toList();
    }

    @Transactional
    public MatchingRunResultsDto runMatchingForJob(UUID jobId, RunMatchingRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        JobOpening job = jobOpeningRepository.findByIdAndCompanyId(jobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));

        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        User triggeredBy = userRepository.findById(actor.getId()).orElse(null);

        MatchingWeights weights = request != null && request.getWeights() != null
                ? request.getWeights()
                : MatchingWeights.builder().build();
        List<String> customCriteria = request != null && request.getCustomCriteria() != null
                ? request.getCustomCriteria()
                : List.of();
        boolean force = request != null && request.isForceReanalyze();

        List<JobApplication> applications = applicationRepository.findAllByJobId(jobId);
        String weightsJson = toJson(weights);
        String reqHash = computeRequirementsHash(job, applications, weightsJson, customCriteria);

        Optional<MatchingRun> previousOpt = matchingRunRepository
                .findFirstByCompanyIdAndJobIdOrderByRunVersionDesc(companyId, jobId);
        if (!force && previousOpt.isPresent() && reqHash.equals(previousOpt.get().getJobRequirementsHash())) {
            throw ApiException.conflict(
                    "An identical analysis already exists for the current job requirements, criteria weights, and applicants. Enable re-analysis to force a new run.");
        }

        Map<UUID, Double> previousScoresByApp = new HashMap<>();
        int nextVersion = 1;
        if (previousOpt.isPresent()) {
            MatchingRun prev = previousOpt.get();
            nextVersion = prev.getRunVersion() + 1;
            candidateMatchRepository.findAllByRunIdAndCompanyIdOrderByOverallScoreDesc(prev.getId(), companyId)
                    .forEach(m -> previousScoresByApp.put(m.getApplication().getId(), m.getOverallScore()));
        }

        MatchingRun run = matchingRunRepository.save(MatchingRun.builder()
                .company(company)
                .job(job)
                .runVersion(nextVersion)
                .engineVersion(SemanticMatchingEngine.ENGINE_VERSION)
                .criteriaWeightsJson(weightsJson)
                .jobRequirementsHash(reqHash)
                .status("COMPLETED")
                .totalApplicants(applications.size())
                .analyzedCount(applications.size())
                .triggeredBy(triggeredBy)
                .build());

        List<CandidateMatch> savedMatches = new ArrayList<>();
        for (JobApplication app : applications) {
            CandidateProfile profile = candidateProfileRepository.findByUserId(app.getCandidate().getId()).orElse(null);
            SemanticMatchingEngine.EvaluationResult eval = matchingEngine.evaluate(job, app, profile, weights,
                    customCriteria);

            Double prevScore = previousScoresByApp.get(app.getId());
            Double delta = prevScore != null ? Math.round((eval.overallScore() - prevScore) * 10.0) / 10.0 : null;

            CandidateMatch match = candidateMatchRepository.save(CandidateMatch.builder()
                    .company(company)
                    .run(run)
                    .job(job)
                    .application(app)
                    .candidateUser(app.getCandidate())
                    .overallScore(eval.overallScore())
                    .matchCategory(eval.matchCategory())
                    .technicalSkillsScore(eval.technicalSkillsScore())
                    .experienceScore(eval.experienceScore())
                    .educationScore(eval.educationScore())
                    .projectsScore(eval.projectsScore())
                    .responsibilitiesScore(eval.responsibilitiesScore())
                    .preferredSkillsScore(eval.preferredSkillsScore())
                    .noticePeriodScore(eval.noticePeriodScore())
                    .salaryCompatibility(eval.salaryCompatibility())
                    .noticePeriodCompatibility(eval.noticePeriodCompatibility())
                    .matchedSkillsJson(toJson(eval.matchedSkills()))
                    .missingMandatorySkillsJson(toJson(eval.missingMandatorySkills()))
                    .partiallyMatchedSkillsJson(toJson(eval.partiallyMatchedSkills()))
                    .relevantProjectsJson(toJson(eval.relevantProjects()))
                    .experienceAlignment(eval.experienceAlignment())
                    .educationAlignment(eval.educationAlignment())
                    .responsibilityAlignment(eval.responsibilityAlignment())
                    .resumeEvidenceJson(toJson(eval.evidence()))
                    .aiExplanation(eval.aiExplanation())
                    .suggestedNextAction(eval.suggestedNextAction())
                    .previousScore(prevScore)
                    .scoreDelta(delta)
                    .build());
            savedMatches.add(match);
        }

        savedMatches.sort(Comparator.comparingDouble(CandidateMatch::getOverallScore).reversed());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "AI_MATCHING_RUN_COMPLETED", "AI_MATCHING_RUN", run.getId().toString(),
                "Analyzed " + applications.size() + " applicants for job " + job.getTitle() + " (v" + nextVersion + ")",
                null);

        return MatchingRunResultsDto.builder()
                .run(toRunDto(run))
                .matches(savedMatches.stream().map(this::toMatchDto).toList())
                .build();
    }

    @Transactional(readOnly = true)
    public MatchingRunResultsDto getLatestRunResults(UUID jobId) {
        UUID companyId = TenantContext.requireCompanyId();
        jobOpeningRepository.findByIdAndCompanyId(jobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));
        MatchingRun run = matchingRunRepository.findFirstByCompanyIdAndJobIdOrderByRunVersionDesc(companyId, jobId)
                .orElseThrow(() -> ApiException.notFound("No AI matching analysis has been run for this job yet"));
        List<CandidateMatch> matches = candidateMatchRepository
                .findAllByRunIdAndCompanyIdOrderByOverallScoreDesc(run.getId(), companyId);
        return MatchingRunResultsDto.builder()
                .run(toRunDto(run))
                .matches(matches.stream().map(this::toMatchDto).toList())
                .build();
    }

    @Transactional(readOnly = true)
    public MatchingRunResultsDto getRunResults(UUID runId) {
        UUID companyId = TenantContext.requireCompanyId();
        MatchingRun run = matchingRunRepository.findByIdAndCompanyId(runId, companyId)
                .orElseThrow(() -> ApiException.notFound("Matching run not found"));
        List<CandidateMatch> matches = candidateMatchRepository.findAllByRunIdAndCompanyIdOrderByOverallScoreDesc(runId,
                companyId);
        return MatchingRunResultsDto.builder()
                .run(toRunDto(run))
                .matches(matches.stream().map(this::toMatchDto).toList())
                .build();
    }

    @Transactional(readOnly = true)
    public List<MatchingRunDto> listRunHistory(UUID jobId) {
        UUID companyId = TenantContext.requireCompanyId();
        jobOpeningRepository.findByIdAndCompanyId(jobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));
        return matchingRunRepository.findAllByCompanyIdAndJobIdOrderByRunVersionDesc(companyId, jobId)
                .stream().map(this::toRunDto).toList();
    }

    @Transactional(readOnly = true)
    public CandidateMatchDto getMatchDetail(UUID matchId) {
        UUID companyId = TenantContext.requireCompanyId();
        CandidateMatch match = candidateMatchRepository.findByIdAndCompanyId(matchId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate match not found"));
        return toMatchDto(match);
    }

    @Transactional(readOnly = true)
    public List<CandidateMatchDto> compareCandidates(CompareCandidatesRequest request) {
        UUID companyId = TenantContext.requireCompanyId();
        return request.getMatchIds().stream()
                .map(id -> candidateMatchRepository.findByIdAndCompanyId(id, companyId)
                        .orElseThrow(() -> ApiException.notFound("Candidate match not found: " + id)))
                .map(this::toMatchDto)
                .toList();
    }

    @Transactional
    public CandidateMatchDto performHrAction(UUID matchId, MatchingHrActionRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CandidateMatch match = candidateMatchRepository.findByIdAndCompanyId(matchId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate match not found"));

        if (request.getAssignedRecruiterId() != null) {
            User recruiter = userRepository.findById(request.getAssignedRecruiterId())
                    .orElseThrow(() -> ApiException.notFound("Recruiter user not found"));
            match.setAssignedRecruiter(recruiter);
        }
        if (request.getInternalNotes() != null) {
            match.setInternalNotes(request.getInternalNotes());
        }
        if (request.getTargetStage() != null) {
            JobApplication app = match.getApplication();
            app.setStage(request.getTargetStage());
            app.setCurrentStageKey(request.getTargetStage().name().toLowerCase(Locale.ROOT));
            applicationRepository.save(app);
            auditService.log(companyId, actor.getId(), actor.getEmail(),
                    "AI_MATCH_ATS_STAGE_UPDATED", "JOB_APPLICATION", app.getId().toString(),
                    "Moved candidate to " + request.getTargetStage().name() + " from AI Matching", null);
        }

        CandidateMatch saved = candidateMatchRepository.save(match);
        return toMatchDto(saved);
    }

    @Transactional
    public CandidateMatchDto overrideRecommendation(UUID matchId, OverrideRecommendationRequest request,
            UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CandidateMatch match = candidateMatchRepository.findByIdAndCompanyId(matchId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate match not found"));

        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        match.setOverrideDecision(request.getOverrideDecision().trim());
        match.setOverrideReason(request.getOverrideReason().trim());
        match.setOverriddenBy(actorUser);
        match.setOverriddenAt(Instant.now());

        CandidateMatch saved = candidateMatchRepository.save(match);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "AI_RECOMMENDATION_OVERRIDDEN", "AI_CANDIDATE_MATCH", saved.getId().toString(),
                "Override: " + saved.getOverrideDecision() + " | Reason: " + saved.getOverrideReason(), null);
        return toMatchDto(saved);
    }

    private MatchingRunDto toRunDto(MatchingRun r) {
        return MatchingRunDto.builder()
                .id(r.getId())
                .jobId(r.getJob().getId())
                .jobTitle(r.getJob().getTitle())
                .runVersion(r.getRunVersion())
                .engineVersion(r.getEngineVersion())
                .weights(fromJson(r.getCriteriaWeightsJson(), new TypeReference<>() {
                }, MatchingWeights.builder().build()))
                .status(r.getStatus())
                .totalApplicants(r.getTotalApplicants())
                .analyzedCount(r.getAnalyzedCount())
                .triggeredByName(r.getTriggeredBy() != null ? r.getTriggeredBy().getFullName() : null)
                .createdAt(r.getCreatedAt())
                .build();
    }

    private CandidateMatchDto toMatchDto(CandidateMatch m) {
        CandidateProfile prof = candidateProfileRepository.findByUserId(m.getCandidateUser().getId()).orElse(null);
        return CandidateMatchDto.builder()
                .id(m.getId())
                .runId(m.getRun().getId())
                .jobId(m.getJob().getId())
                .applicationId(m.getApplication().getId())
                .candidateUserId(m.getCandidateUser().getId())
                .candidateName(m.getCandidateUser().getFullName())
                .candidateEmail(m.getCandidateUser().getEmail())
                .designation(prof != null ? prof.getCurrentDesignation() : null)
                .experienceYears(prof != null ? prof.getExperienceYears() : null)
                .relevantExperienceYears(prof != null ? prof.getRelevantExperienceYears() : null)
                .expectedCtc(prof != null ? prof.getExpectedCtc() : null)
                .noticePeriod(prof != null ? prof.getNoticePeriod() : null)
                .currentAtsStage(m.getApplication().getStage())
                .hasUploadedResume(prof != null && prof.getResumeData() != null && prof.getResumeData().length > 0)
                .overallScore(m.getOverallScore())
                .matchCategory(m.getMatchCategory())
                .technicalSkillsScore(m.getTechnicalSkillsScore())
                .experienceScore(m.getExperienceScore())
                .educationScore(m.getEducationScore())
                .projectsScore(m.getProjectsScore())
                .responsibilitiesScore(m.getResponsibilitiesScore())
                .preferredSkillsScore(m.getPreferredSkillsScore())
                .noticePeriodScore(m.getNoticePeriodScore())
                .salaryCompatibility(m.getSalaryCompatibility())
                .noticePeriodCompatibility(m.getNoticePeriodCompatibility())
                .matchedSkills(fromJson(m.getMatchedSkillsJson(), new TypeReference<>() {
                }, List.of()))
                .missingMandatorySkills(fromJson(m.getMissingMandatorySkillsJson(), new TypeReference<>() {
                }, List.of()))
                .partiallyMatchedSkills(fromJson(m.getPartiallyMatchedSkillsJson(), new TypeReference<>() {
                }, List.of()))
                .relevantProjects(fromJson(m.getRelevantProjectsJson(), new TypeReference<>() {
                }, List.of()))
                .experienceAlignment(m.getExperienceAlignment())
                .educationAlignment(m.getEducationAlignment())
                .responsibilityAlignment(m.getResponsibilityAlignment())
                .resumeEvidence(fromJson(m.getResumeEvidenceJson(), new TypeReference<>() {
                }, List.of()))
                .aiExplanation(m.getAiExplanation())
                .suggestedNextAction(m.getSuggestedNextAction())
                .previousScore(m.getPreviousScore())
                .scoreDelta(m.getScoreDelta())
                .overrideDecision(m.getOverrideDecision())
                .overrideReason(m.getOverrideReason())
                .overriddenByName(m.getOverriddenBy() != null ? m.getOverriddenBy().getFullName() : null)
                .overriddenAt(m.getOverriddenAt())
                .assignedRecruiterId(m.getAssignedRecruiter() != null ? m.getAssignedRecruiter().getId() : null)
                .assignedRecruiterName(m.getAssignedRecruiter() != null ? m.getAssignedRecruiter().getFullName() : null)
                .internalNotes(m.getInternalNotes())
                .createdAt(m.getCreatedAt())
                .build();
    }

    private String computeRequirementsHash(JobOpening job, List<JobApplication> apps, String weightsJson,
            List<String> customCriteria) {
        String raw = String.join("|",
                Optional.ofNullable(job.getTitle()).orElse(""),
                Optional.ofNullable(job.getRequiredSkills()).orElse(""),
                Optional.ofNullable(job.getRequirements()).orElse(""),
                Optional.ofNullable(job.getResponsibilities()).orElse(""),
                Optional.ofNullable(job.getEducationalQualifications()).orElse(""),
                Optional.ofNullable(job.getExperienceRequirements()).orElse(""),
                Optional.ofNullable(job.getSalaryRange()).orElse(""),
                weightsJson,
                String.join(",", customCriteria),
                String.valueOf(apps.size()));
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(raw.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : digest)
                sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            return String.valueOf(raw.hashCode());
        }
    }

    private String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "[]";
        }
    }

    private <T> T fromJson(String json, TypeReference<T> ref, T fallback) {
        if (json == null || json.isBlank())
            return fallback;
        try {
            return objectMapper.readValue(json, ref);
        } catch (Exception e) {
            return fallback;
        }
    }
}
