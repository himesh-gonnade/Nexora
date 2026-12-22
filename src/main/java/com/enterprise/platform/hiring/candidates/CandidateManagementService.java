package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.common.PageResponse;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.HiringService;
import com.enterprise.platform.hiring.*;
import com.enterprise.platform.hiring.candidates.dto.CandidateDtos.*;
import com.enterprise.platform.hiring.matching.SemanticMatchingEngine;
import com.enterprise.platform.hiring.matching.dto.MatchingDtos.MatchingWeights;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CandidateManagementService {

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}$");
    private static final Pattern PHONE_PATTERN = Pattern.compile("^[+0-9()\\-\\s]{7,25}$");

    private final CandidateRepository candidateRepository;
    private final CandidateExperienceRepository experienceRepository;
    private final CandidateEducationRepository educationRepository;
    private final CandidateProjectRepository projectRepository;
    private final CandidateSkillRepository skillRepository;
    private final CandidateResumeRepository resumeRepository;
    private final CandidateNoteRepository noteRepository;
    private final CandidateTagRepository tagRepository;
    private final TalentPoolRepository talentPoolRepository;
    private final TalentPoolCandidateRepository talentPoolCandidateRepository;
    private final CandidateActivityLogRepository activityLogRepository;
    private final CandidateImportJobRepository importJobRepository;
    private final CandidateImportRowRepository importRowRepository;
    private final CandidateFieldDefinitionRepository fieldDefinitionRepository;
    private final CandidateTableConfigRepository tableConfigRepository;

    private final JobOpeningRepository jobOpeningRepository;
    private final JobApplicationRepository jobApplicationRepository;
    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final ResumeParserService resumeParserService;
    private final SemanticMatchingEngine matchingEngine;
    private final AuditService auditService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    // =========================================================================
    // Listing, Search & Filters
    // =========================================================================

    @Transactional(readOnly = true)
    private List<Candidate> filterCandidates(
            UUID companyId,
            String sortBy, String sortDir,
            String search, String designation, String skills,
            Double minExperience, Double maxExperience,
            String currentCompany, Double minCurrentCtc, Double maxCurrentCtc,
            Double minExpectedCtc, Double maxExpectedCtc,
            String noticePeriod, String location, String education,
            String source, String status, UUID talentPoolId
    ) {
        Set<UUID> poolCandidateIds = talentPoolId != null
                ? talentPoolCandidateRepository.findAllByTalentPoolIdAndCompanyId(talentPoolId, companyId)
                        .stream().map(tpc -> tpc.getCandidate().getId()).collect(Collectors.toSet())
                : null;

        return candidateRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .filter(c -> poolCandidateIds == null || poolCandidateIds.contains(c.getId()))
                .filter(c -> status == null || status.isBlank() ? !"ARCHIVED".equalsIgnoreCase(c.getStatus()) : c.getStatus().equalsIgnoreCase(status))
                .filter(c -> search == null || search.isBlank() || matchesSearch(c, search))
                .filter(c -> designation == null || designation.isBlank() || containsIgnoreCase(c.getCurrentDesignation(), designation))
                .filter(c -> skills == null || skills.isBlank() || matchesAllSkills(c.getSkillsSummary(), skills))
                .filter(c -> minExperience == null || (c.getTotalExperienceYears() != null && c.getTotalExperienceYears() >= minExperience))
                .filter(c -> maxExperience == null || (c.getTotalExperienceYears() != null && c.getTotalExperienceYears() <= maxExperience))
                .filter(c -> currentCompany == null || currentCompany.isBlank() || containsIgnoreCase(c.getCurrentCompany(), currentCompany))
                .filter(c -> minCurrentCtc == null || (c.getCurrentCtc() != null && c.getCurrentCtc() >= minCurrentCtc))
                .filter(c -> maxCurrentCtc == null || (c.getCurrentCtc() != null && c.getCurrentCtc() <= maxCurrentCtc))
                .filter(c -> minExpectedCtc == null || (c.getExpectedCtc() != null && c.getExpectedCtc() >= minExpectedCtc))
                .filter(c -> maxExpectedCtc == null || (c.getExpectedCtc() != null && c.getExpectedCtc() <= maxExpectedCtc))
                .filter(c -> noticePeriod == null || noticePeriod.isBlank() || containsIgnoreCase(c.getNoticePeriod(), noticePeriod))
                .filter(c -> location == null || location.isBlank() || containsIgnoreCase(c.getLocation(), location))
                .filter(c -> education == null || education.isBlank() || containsIgnoreCase(c.getHighestEducation(), education))
                .filter(c -> source == null || source.isBlank() || c.getSource().equalsIgnoreCase(source))
                .sorted(buildComparator(sortBy, sortDir))
                .toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<CandidateDto> searchCandidates(
            int page, int size, String sortBy, String sortDir,
            String search, String designation, String skills,
            Double minExperience, Double maxExperience,
            String currentCompany, Double minCurrentCtc, Double maxCurrentCtc,
            Double minExpectedCtc, Double maxExpectedCtc,
            String noticePeriod, String location, String education,
            String source, String status, UUID talentPoolId
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        List<Candidate> all = filterCandidates(
                companyId, sortBy, sortDir, search, designation, skills,
                minExperience, maxExperience, currentCompany, minCurrentCtc, maxCurrentCtc,
                minExpectedCtc, maxExpectedCtc, noticePeriod, location, education,
                source, status, talentPoolId
        );

        int safeSize = Math.max(1, Math.min(size, 100));
        int safePage = Math.max(0, page);
        int fromIdx = Math.min(safePage * safeSize, all.size());
        int toIdx = Math.min(fromIdx + safeSize, all.size());
        List<CandidateDto> content = all.subList(fromIdx, toIdx).stream().map(this::toDto).toList();
        int totalPages = (int) Math.ceil((double) all.size() / safeSize);

        return PageResponse.<CandidateDto>builder()
                .content(content)
                .page(safePage)
                .size(safeSize)
                .totalElements(all.size())
                .totalPages(totalPages)
                .last(safePage >= Math.max(0, totalPages - 1))
                .build();
    }

    @Transactional(readOnly = true)
    public byte[] exportCandidatesCsv(
            List<UUID> candidateIds,
            String sortBy, String sortDir,
            String search, String designation, String skills,
            Double minExperience, Double maxExperience,
            String currentCompany, Double minCurrentCtc, Double maxCurrentCtc,
            Double minExpectedCtc, Double maxExpectedCtc,
            String noticePeriod, String location, String education,
            String source, String status, UUID talentPoolId
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        List<Candidate> list;
        if (candidateIds != null && !candidateIds.isEmpty()) {
            Set<UUID> idSet = new HashSet<>(candidateIds);
            list = candidateRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                    .filter(c -> idSet.contains(c.getId()))
                    .sorted(buildComparator(sortBy, sortDir))
                    .toList();
        } else {
            list = filterCandidates(
                    companyId, sortBy, sortDir, search, designation, skills,
                    minExperience, maxExperience, currentCompany, minCurrentCtc, maxCurrentCtc,
                    minExpectedCtc, maxExpectedCtc, noticePeriod, location, education,
                    source, status, talentPoolId
            );
        }

        if (list.isEmpty()) {
            throw ApiException.badRequest("No candidates available to export");
        }

        StringBuilder sb = new StringBuilder();
        sb.append("Full Name,Email,Phone,Current Company,Current Designation,Total Experience,Skills,Current CTC,Expected CTC,Notice Period,Highest Education,Location,LinkedIn URL,Portfolio URL,Source,Status\n");
        for (Candidate c : list) {
            sb.append(csv(c.getFullName())).append(',')
                    .append(csv(c.getEmail())).append(',')
                    .append(csv(c.getPhone())).append(',')
                    .append(csv(c.getCurrentCompany())).append(',')
                    .append(csv(c.getCurrentDesignation())).append(',')
                    .append(c.getTotalExperienceYears() != null ? c.getTotalExperienceYears() : "").append(',')
                    .append(csv(c.getSkillsSummary())).append(',')
                    .append(c.getCurrentCtc() != null ? c.getCurrentCtc() : "").append(',')
                    .append(c.getExpectedCtc() != null ? c.getExpectedCtc() : "").append(',')
                    .append(csv(c.getNoticePeriod())).append(',')
                    .append(csv(c.getHighestEducation())).append(',')
                    .append(csv(c.getLocation())).append(',')
                    .append(csv(c.getLinkedinUrl())).append(',')
                    .append(csv(c.getPortfolioUrl())).append(',')
                    .append(csv(c.getSource())).append(',')
                    .append(csv(c.getStatus())).append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    // =========================================================================
    // Create, Edit, Archive & Profile Details
    // =========================================================================

    private User requireCompanyRecruiter(UUID userId, UUID companyId) {
        CompanyMembership membership = membershipRepository.findByUserIdAndCompanyIdWithRoles(userId, companyId)
                .orElseThrow(() -> ApiException.badRequest("Assigned recruiter does not belong to this company"));
        if (membership.getStatus() != MembershipStatus.ACTIVE || "EXITED".equalsIgnoreCase(membership.getEmploymentStatus())) {
            throw ApiException.badRequest("Assigned recruiter does not have an active membership in this company");
        }
        User user = membership.getUser();
        if (user.getUserType() != UserType.COMPANY_USER) {
            throw ApiException.badRequest("Assigned recruiter must be an internal company user");
        }
        return user;
    }

    @Transactional
    public CandidateDto createCandidate(CreateCandidateRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        if (candidateRepository.existsByCompanyIdAndEmailIgnoreCase(companyId, email)) {
            throw ApiException.conflict("A candidate with email '" + email + "' already exists in your company database");
        }

        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        User recruiter = request.getAssignedRecruiterId() != null
                ? requireCompanyRecruiter(request.getAssignedRecruiterId(), companyId)
                : null;

        Candidate candidate = candidateRepository.save(Candidate.builder()
                .company(company)
                .fullName(request.getFullName().trim())
                .email(email)
                .phone(trimOrNull(request.getPhone()))
                .currentCompany(trimOrNull(request.getCurrentCompany()))
                .currentDesignation(trimOrNull(request.getCurrentDesignation()))
                .totalExperienceYears(request.getTotalExperienceYears())
                .relevantExperienceYears(request.getRelevantExperienceYears())
                .skillsSummary(trimOrNull(request.getSkillsSummary()))
                .currentCtc(request.getCurrentCtc())
                .expectedCtc(request.getExpectedCtc())
                .ctcNegotiable(request.getCtcNegotiable())
                .noticePeriod(trimOrNull(request.getNoticePeriod()))
                .noticePeriodDays(request.getNoticePeriodDays())
                .highestEducation(trimOrNull(request.getHighestEducation()))
                .specialization(trimOrNull(request.getSpecialization()))
                .location(trimOrNull(request.getLocation()))
                .nativeLocation(trimOrNull(request.getNativeLocation()))
                .linkedinUrl(trimOrNull(request.getLinkedinUrl()))
                .portfolioUrl(trimOrNull(request.getPortfolioUrl()))
                .resumeUrl(validateResumeUrl(request.getResumeUrl()))
                .previousCompany(trimOrNull(request.getPreviousCompany()))
                .employmentType(trimOrNull(request.getEmploymentType()))
                .source(request.getSource() != null && !request.getSource().isBlank() ? request.getSource().trim() : "Manual Entry")
                .applicationDate(request.getApplicationDate() != null
                        ? request.getApplicationDate().atTime(12, 0).toInstant(ZoneOffset.UTC)
                        : Instant.now())
                .status("ACTIVE")
                .recruitmentStatus(request.getRecruitmentStatus() != null && !request.getRecruitmentStatus().isBlank() ? request.getRecruitmentStatus().trim() : "New")
                .assignedRecruiter(recruiter)
                .summary(trimOrNull(request.getSummary()))
                .screeningRemarks(trimOrNull(request.getScreeningRemarks()))
                .customFieldsJson(request.getCustomFields() != null ? toJson(request.getCustomFields()) : null)
                .createdBy(actorUser)
                .updatedBy(actorUser)
                .build());

        syncSkillsFromSummary(candidate, company, candidate.getSkillsSummary());

        if (request.getExperiences() != null) {
            for (CandidateExperienceDto e : request.getExperiences()) {
                experienceRepository.save(CandidateExperience.builder()
                        .company(company).candidate(candidate)
                        .companyName(e.getCompanyName()).designation(e.getDesignation())
                        .startDate(e.getStartDate()).endDate(e.getEndDate())
                        .current(e.isCurrent()).description(e.getDescription()).build());
            }
        }
        if (request.getEducations() != null) {
            for (CandidateEducationDto ed : request.getEducations()) {
                educationRepository.save(CandidateEducation.builder()
                        .company(company).candidate(candidate)
                        .degree(ed.getDegree()).institution(ed.getInstitution())
                        .specialization(ed.getSpecialization()).graduationYear(ed.getGraduationYear())
                        .grade(ed.getGrade()).build());
            }
        }
        saveProjects(company, candidate, request.getProjects());
        if (request.getTags() != null) {
            for (String tag : request.getTags()) {
                if (tag != null && !tag.isBlank() && !tagRepository.existsByCandidateIdAndTagNameIgnoreCase(candidate.getId(), tag.trim())) {
                    tagRepository.save(CandidateTag.builder().company(company).candidate(candidate).tagName(tag.trim()).build());
                }
            }
        }

        if (request.getStagedResumeToken() != null) {
            ResumeParserService.StagedResume staged = resumeParserService.consumeStagedResume(request.getStagedResumeToken(), companyId);
            if (staged != null) {
                resumeRepository.save(CandidateResume.builder()
                        .company(company).candidate(candidate)
                        .fileName(staged.fileName()).contentType(staged.contentType())
                        .fileSizeBytes(staged.size()).fileData(staged.data())
                        .extractedText(staged.extractedText()).primary(true)
                        .uploadedBy(actorUser).uploadedAt(Instant.now()).build());
            }
        }

        logCandidateActivity(company, candidate, actor, "CANDIDATE_CREATED", "Created candidate profile (" + candidate.getSource() + ")");
        auditService.log(companyId, actor.getId(), actor.getEmail(), "CANDIDATE_CREATED", "CANDIDATE", candidate.getId().toString(),
                "Created candidate " + candidate.getEmail(), null);

        return toDto(candidate);
    }

    @Transactional(readOnly = true)
    public CandidateDetailDto getCandidateDetail(UUID candidateId) {
        UUID companyId = TenantContext.requireCompanyId();
        Candidate c = candidateRepository.findByIdAndCompanyId(candidateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate not found"));

        List<CandidateApplicationSummaryDto> apps = findApplicationsForCandidate(c, companyId).stream()
                .map(a -> CandidateApplicationSummaryDto.builder()
                        .applicationId(a.getId())
                        .jobId(a.getJob().getId())
                        .jobTitle(a.getJob().getTitle())
                        .stage(a.getStage())
                        .currentStageKey(a.getCurrentStageKey())
                        .appliedAt(a.getAppliedAt())
                        .build())
                .toList();

        List<TalentPoolDto> pools = talentPoolCandidateRepository.findAllByCandidateIdAndCompanyId(candidateId, companyId)
                .stream()
                .map(tpc -> toPoolDto(tpc.getTalentPool(), companyId))
                .toList();

        return CandidateDetailDto.builder()
                .candidate(toDto(c))
                .experiences(experienceRepository.findAllByCandidateIdAndCompanyIdOrderByCurrentDescStartDateDesc(candidateId, companyId)
                        .stream().map(this::toExpDto).toList())
                .educations(educationRepository.findAllByCandidateIdAndCompanyIdOrderByGraduationYearDesc(candidateId, companyId)
                        .stream().map(this::toEduDto).toList())
                .projects(projectRepository.findAllByCandidateIdAndCompanyIdOrderByCreatedAtAsc(candidateId, companyId)
                        .stream().map(this::toProjectDto).toList())
                .skills(skillRepository.findAllByCandidateIdAndCompanyIdOrderByPrimaryDescSkillNameAsc(candidateId, companyId)
                        .stream().map(this::toSkillDto).toList())
                .resumes(resumeRepository.findAllMetadataByCandidateIdAndCompanyIdOrderByUploadedAtDesc(candidateId, companyId)
                        .stream().map(this::toResumeDto).toList())
                .notes(noteRepository.findAllByCandidateIdAndCompanyIdOrderByCreatedAtDesc(candidateId, companyId)
                        .stream().map(this::toNoteDto).toList())
                .activityLogs(activityLogRepository.findAllByCandidateIdAndCompanyIdOrderByCreatedAtDesc(candidateId, companyId)
                        .stream().map(this::toActivityDto).toList())
                .applications(apps)
                .talentPools(pools)
                .build();
    }

    @Transactional
    public CandidateDto updateCandidate(UUID candidateId, CreateCandidateRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Candidate c = candidateRepository.findByIdAndCompanyId(candidateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate not found"));

        c.setFullName(request.getFullName().trim());
        c.setPhone(trimOrNull(request.getPhone()));
        c.setCurrentCompany(trimOrNull(request.getCurrentCompany()));
        c.setCurrentDesignation(trimOrNull(request.getCurrentDesignation()));
        c.setTotalExperienceYears(request.getTotalExperienceYears());
        c.setRelevantExperienceYears(request.getRelevantExperienceYears());
        c.setSkillsSummary(trimOrNull(request.getSkillsSummary()));
        c.setCurrentCtc(request.getCurrentCtc());
        c.setExpectedCtc(request.getExpectedCtc());
        c.setCtcNegotiable(request.getCtcNegotiable());
        c.setNoticePeriod(trimOrNull(request.getNoticePeriod()));
        c.setNoticePeriodDays(request.getNoticePeriodDays());
        c.setHighestEducation(trimOrNull(request.getHighestEducation()));
        c.setSpecialization(trimOrNull(request.getSpecialization()));
        c.setLocation(trimOrNull(request.getLocation()));
        c.setNativeLocation(trimOrNull(request.getNativeLocation()));
        c.setLinkedinUrl(trimOrNull(request.getLinkedinUrl()));
        c.setPortfolioUrl(trimOrNull(request.getPortfolioUrl()));
        if (request.getResumeUrl() != null) {
            c.setResumeUrl(validateResumeUrl(request.getResumeUrl()));
        }
        c.setPreviousCompany(trimOrNull(request.getPreviousCompany()));
        c.setEmploymentType(trimOrNull(request.getEmploymentType()));
        if (request.getSource() != null && !request.getSource().isBlank()) {
            c.setSource(request.getSource().trim());
        }
        if (request.getApplicationDate() != null) {
            c.setApplicationDate(request.getApplicationDate().atTime(12, 0).toInstant(ZoneOffset.UTC));
        }
        if (request.getRecruitmentStatus() != null) {
            c.setRecruitmentStatus(request.getRecruitmentStatus().isBlank() ? "New" : request.getRecruitmentStatus().trim());
        }
        c.setSummary(trimOrNull(request.getSummary()));
        if (request.getScreeningRemarks() != null) {
            c.setScreeningRemarks(trimOrNull(request.getScreeningRemarks()));
        }
        if (request.getCustomFields() != null) {
            c.setCustomFieldsJson(request.getCustomFields().isEmpty() ? null : toJson(request.getCustomFields()));
        }
        if (request.getAssignedRecruiterId() != null) {
            c.setAssignedRecruiter(requireCompanyRecruiter(request.getAssignedRecruiterId(), companyId));
        }
        c.setUpdatedBy(userRepository.findById(actor.getId()).orElse(null));
        Candidate saved = candidateRepository.save(c);
        if (request.getSkillsSummary() != null) {
            syncSkillsFromSummary(saved, saved.getCompany(), saved.getSkillsSummary());
        }
        if (request.getProjects() != null) {
            projectRepository.deleteAllByCandidateIdAndCompanyId(saved.getId(), companyId);
            saveProjects(saved.getCompany(), saved, request.getProjects());
        }
        logCandidateActivity(c.getCompany(), saved, actor, "CANDIDATE_UPDATED", "Updated candidate profile");
        return toDto(saved);
    }

    @Transactional
    public CandidateDto archiveCandidate(UUID candidateId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Candidate c = candidateRepository.findByIdAndCompanyId(candidateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate not found"));
        c.setStatus("ARCHIVED");
        Candidate saved = candidateRepository.save(c);
        logCandidateActivity(c.getCompany(), saved, actor, "CANDIDATE_DELETED", "Deleted/archived candidate record");
        return toDto(saved);
    }

    @Transactional
    public CandidateDto updateCandidateStatus(UUID candidateId, String recruitmentStatus, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Candidate c = candidateRepository.findByIdAndCompanyId(candidateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate not found"));
        String nextStatus = (recruitmentStatus == null || recruitmentStatus.isBlank()) ? "New" : recruitmentStatus.trim();
        String prevStatus = c.getRecruitmentStatus() != null ? c.getRecruitmentStatus() : "New";
        c.setRecruitmentStatus(nextStatus);
        c.setUpdatedBy(userRepository.findById(actor.getId()).orElse(null));
        Candidate saved = candidateRepository.save(c);
        logCandidateActivity(c.getCompany(), saved, actor, "CANDIDATE_STATUS_UPDATED",
                "Updated recruitment status from '" + prevStatus + "' to '" + nextStatus + "'");
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<CandidateFieldDefinitionDto> listFieldDefinitions() {
        UUID companyId = TenantContext.requireCompanyId();
        return fieldDefinitionRepository.findAllByCompanyIdAndDeletedFalseOrderByDisplayOrderAscCreatedAtAsc(companyId)
                .stream()
                .map(this::toFieldDefDto)
                .toList();
    }

    @Transactional
    public CandidateFieldDefinitionDto createFieldDefinition(SaveCandidateFieldDefinitionRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        String rawName = (req.getFieldName() != null && !req.getFieldName().isBlank())
                ? req.getFieldName().trim()
                : req.getDisplayLabel().trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "_").replaceAll("^_+|_+$", "");
        if (rawName.isBlank()) {
            throw ApiException.badRequest("Valid field name is required");
        }
        if (fieldDefinitionRepository.existsByCompanyIdAndFieldNameIgnoreCaseAndDeletedFalse(companyId, rawName)) {
            throw ApiException.conflict("A custom field with name '" + rawName + "' already exists");
        }
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        int nextOrder = req.getDisplayOrder() != null ? req.getDisplayOrder()
                : fieldDefinitionRepository.findAllByCompanyIdAndDeletedFalseOrderByDisplayOrderAscCreatedAtAsc(companyId).size();
        CandidateFieldDefinition saved = fieldDefinitionRepository.save(CandidateFieldDefinition.builder()
                .company(company)
                .fieldName(rawName)
                .displayLabel(req.getDisplayLabel().trim())
                .fieldType(req.getFieldType() != null && !req.getFieldType().isBlank() ? req.getFieldType().trim().toUpperCase(Locale.ROOT) : "TEXT")
                .required(req.isRequired())
                .defaultValue(trimOrNull(req.getDefaultValue()))
                .optionsJson(req.getOptions() != null ? toJson(req.getOptions()) : null)
                .visible(req.getVisible() == null || req.getVisible())
                .displayOrder(nextOrder)
                .deleted(false)
                .createdBy(actorUser)
                .build());
        return toFieldDefDto(saved);
    }

    @Transactional
    public CandidateFieldDefinitionDto updateFieldDefinition(UUID fieldId, SaveCandidateFieldDefinitionRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CandidateFieldDefinition def = fieldDefinitionRepository.findByIdAndCompanyIdAndDeletedFalse(fieldId, companyId)
                .orElseThrow(() -> ApiException.notFound("Field definition not found"));
        def.setDisplayLabel(req.getDisplayLabel().trim());
        if (req.getFieldType() != null && !req.getFieldType().isBlank()) {
            def.setFieldType(req.getFieldType().trim().toUpperCase(Locale.ROOT));
        }
        def.setRequired(req.isRequired());
        def.setDefaultValue(trimOrNull(req.getDefaultValue()));
        if (req.getOptions() != null) {
            def.setOptionsJson(toJson(req.getOptions()));
        }
        if (req.getVisible() != null) {
            def.setVisible(req.getVisible());
        }
        if (req.getDisplayOrder() != null) {
            def.setDisplayOrder(req.getDisplayOrder());
        }
        return toFieldDefDto(fieldDefinitionRepository.save(def));
    }

    @Transactional
    public void deleteFieldDefinition(UUID fieldId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CandidateFieldDefinition def = fieldDefinitionRepository.findByIdAndCompanyIdAndDeletedFalse(fieldId, companyId)
                .orElseThrow(() -> ApiException.notFound("Field definition not found"));
        def.setDeleted(true);
        def.setVisible(false);
        fieldDefinitionRepository.save(def);
    }

    @Transactional(readOnly = true)
    public List<CandidateTableColumnDto> getTableConfig(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        return tableConfigRepository.findByCompanyIdAndUserId(companyId, actor.getId())
                .map(cfg -> {
                    try {
                        return objectMapper.readValue(cfg.getColumnsJson(), new TypeReference<List<CandidateTableColumnDto>>() {});
                    } catch (Exception e) {
                        return List.<CandidateTableColumnDto>of();
                    }
                })
                .orElse(List.of());
    }

    @Transactional
    public List<CandidateTableColumnDto> saveTableConfig(SaveCandidateTableConfigRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        User user = userRepository.findById(actor.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));
        CandidateTableConfig cfg = tableConfigRepository.findByCompanyIdAndUserId(companyId, actor.getId())
                .orElseGet(() -> CandidateTableConfig.builder().company(company).user(user).build());
        cfg.setColumnsJson(toJson(req.getColumns()));
        tableConfigRepository.save(cfg);
        return req.getColumns();
    }

    private CandidateFieldDefinitionDto toFieldDefDto(CandidateFieldDefinition def) {
        List<String> opts = List.of();
        if (def.getOptionsJson() != null && !def.getOptionsJson().isBlank()) {
            try {
                opts = objectMapper.readValue(def.getOptionsJson(), new TypeReference<>() {});
            } catch (Exception ignored) {
                opts = List.of();
            }
        }
        return CandidateFieldDefinitionDto.builder()
                .id(def.getId())
                .fieldName(def.getFieldName())
                .displayLabel(def.getDisplayLabel())
                .fieldType(def.getFieldType())
                .required(def.isRequired())
                .defaultValue(def.getDefaultValue())
                .options(opts)
                .visible(def.isVisible())
                .displayOrder(def.getDisplayOrder())
                .createdAt(def.getCreatedAt())
                .build();
    }

    @Transactional
    public void bulkAssignRecruiter(BulkAssignRecruiterRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        User recruiter = requireCompanyRecruiter(request.getRecruiterId(), companyId);
        for (UUID id : request.getCandidateIds()) {
            candidateRepository.findByIdAndCompanyId(id, companyId).ifPresent(c -> {
                c.setAssignedRecruiter(recruiter);
                candidateRepository.save(c);
                logCandidateActivity(c.getCompany(), c, actor, "RECRUITER_ASSIGNED", "Assigned recruiter " + recruiter.getFullName());
            });
        }
    }

    @Transactional
    public CandidateResumeDto uploadCandidateResume(UUID candidateId, MultipartFile file, UserPrincipal actor) {
        HiringService.validateDocumentFile(file);
        UUID companyId = TenantContext.requireCompanyId();
        Candidate c = candidateRepository.findByIdAndCompanyId(candidateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate not found"));

        byte[] data;
        try {
            data = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("Failed to read uploaded resume");
        }
        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename().trim() : "resume.pdf";
        String contentType = HiringService.resolveContentType(fileName, file.getContentType());

        resumeRepository.findAllByCandidateIdAndCompanyIdOrderByUploadedAtDesc(candidateId, companyId)
                .forEach(r -> {
                    r.setPrimary(false);
                    resumeRepository.save(r);
                });

        CandidateResume saved = resumeRepository.save(CandidateResume.builder()
                .company(c.getCompany()).candidate(c)
                .fileName(fileName)
                .contentType(contentType)
                .fileSizeBytes(file.getSize())
                .fileData(data)
                .extractedText(null)
                .primary(true)
                .uploadedBy(userRepository.findById(actor.getId()).orElse(null))
                .uploadedAt(Instant.now())
                .build());

        logCandidateActivity(c.getCompany(), c, actor, "RESUME_UPLOADED", "Uploaded resume: " + fileName);
        return toResumeDto(saved);
    }

    @Transactional(readOnly = true)
    public CandidateResume downloadResume(UUID resumeId) {
        UUID companyId = TenantContext.requireCompanyId();
        return resumeRepository.findByIdAndCompanyId(resumeId, companyId)
                .orElseThrow(() -> ApiException.notFound("Resume not found"));
    }

    @Transactional
    public CandidateNoteDto addNote(UUID candidateId, String noteText, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Candidate c = candidateRepository.findByIdAndCompanyId(candidateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate not found"));
        CandidateNote saved = noteRepository.save(CandidateNote.builder()
                .company(c.getCompany()).candidate(c)
                .noteText(noteText.trim())
                .createdBy(userRepository.findById(actor.getId()).orElse(null))
                .build());
        logCandidateActivity(c.getCompany(), c, actor, "NOTE_ADDED", "Added internal note");
        return toNoteDto(saved);
    }

    @Transactional
    public List<String> addTag(UUID candidateId, String tagName, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Candidate c = candidateRepository.findByIdAndCompanyId(candidateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate not found"));
        if (!tagRepository.existsByCandidateIdAndTagNameIgnoreCase(candidateId, tagName.trim())) {
            tagRepository.save(CandidateTag.builder().company(c.getCompany()).candidate(c).tagName(tagName.trim()).build());
            logCandidateActivity(c.getCompany(), c, actor, "TAG_ADDED", "Added tag: " + tagName.trim());
        }
        return tagRepository.findAllByCandidateIdAndCompanyIdOrderByTagNameAsc(candidateId, companyId)
                .stream().map(CandidateTag::getTagName).toList();
    }

    // =========================================================================
    // ATS Job Association (Separate Candidate & JobApplication)
    // =========================================================================

    @Transactional
    public CandidateApplicationSummaryDto associateWithJob(UUID candidateId, AssociateJobRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Candidate c = candidateRepository.findByIdAndCompanyId(candidateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate not found"));
        JobOpening job = jobOpeningRepository.findByIdAndCompanyId(request.getJobId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));

        User candidateUser = resolveOrCreateCandidateUser(c);
        if (jobApplicationRepository.existsByJobIdAndCandidateId(job.getId(), candidateUser.getId())) {
            throw ApiException.conflict("Candidate is already associated with job '" + job.getTitle() + "'");
        }

        JobApplication app = jobApplicationRepository.save(JobApplication.builder()
                .company(c.getCompany())
                .job(job)
                .candidate(candidateUser)
                .candidateRecord(c)
                .stage(ApplicationStage.APPLIED)
                .currentStageKey("applied")
                .coverLetter(request.getCoverLetter())
                .appliedAt(Instant.now())
                .build());

        logCandidateActivity(c.getCompany(), c, actor, "ASSOCIATED_WITH_JOB", "Associated with job opening: " + job.getTitle());
        auditService.log(companyId, actor.getId(), actor.getEmail(), "CANDIDATE_ASSOCIATED_WITH_JOB", "JOB_APPLICATION", app.getId().toString(),
                "Associated candidate " + c.getEmail() + " with job " + job.getTitle(), null);

        return CandidateApplicationSummaryDto.builder()
                .applicationId(app.getId())
                .jobId(job.getId())
                .jobTitle(job.getTitle())
                .stage(app.getStage())
                .currentStageKey(app.getCurrentStageKey())
                .appliedAt(app.getAppliedAt())
                .build();
    }

    // =========================================================================
    // Talent Pools & AI Talent Pool Matching
    // =========================================================================

    @Transactional(readOnly = true)
    public List<TalentPoolDto> listTalentPools() {
        UUID companyId = TenantContext.requireCompanyId();
        return talentPoolRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .map(tp -> toPoolDto(tp, companyId)).toList();
    }

    @Transactional
    public TalentPoolDto createTalentPool(CreateTalentPoolRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        TalentPool saved = talentPoolRepository.save(TalentPool.builder()
                .company(company)
                .name(request.getName().trim())
                .description(request.getDescription())
                .specialization(request.getSpecialization())
                .createdBy(userRepository.findById(actor.getId()).orElse(null))
                .build());
        return toPoolDto(saved, companyId);
    }

    @Transactional
    public void addCandidateToPool(UUID poolId, UUID candidateId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        TalentPool pool = talentPoolRepository.findByIdAndCompanyId(poolId, companyId)
                .orElseThrow(() -> ApiException.notFound("Talent pool not found"));
        Candidate candidate = candidateRepository.findByIdAndCompanyId(candidateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate not found"));

        if (!talentPoolCandidateRepository.existsByTalentPoolIdAndCandidateId(poolId, candidateId)) {
            talentPoolCandidateRepository.save(TalentPoolCandidate.builder()
                    .company(pool.getCompany()).talentPool(pool).candidate(candidate)
                    .addedBy(userRepository.findById(actor.getId()).orElse(null)).build());
            logCandidateActivity(pool.getCompany(), candidate, actor, "ADDED_TO_TALENT_POOL", "Added to pool: " + pool.getName());
        }
    }

    @Transactional
    public void removeCandidateFromPool(UUID poolId, UUID candidateId) {
        UUID companyId = TenantContext.requireCompanyId();
        talentPoolCandidateRepository.findByTalentPoolIdAndCandidateIdAndCompanyId(poolId, candidateId, companyId)
                .ifPresent(talentPoolCandidateRepository::delete);
    }

    @Transactional(readOnly = true)
    public List<TalentPoolMatchResultDto> analyzeTalentPoolForJob(UUID jobId, UUID talentPoolId) {
        UUID companyId = TenantContext.requireCompanyId();
        JobOpening job = jobOpeningRepository.findByIdAndCompanyId(jobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Job opening not found"));

        List<Candidate> poolCandidates = talentPoolId != null
                ? talentPoolCandidateRepository.findAllByTalentPoolIdAndCompanyId(talentPoolId, companyId)
                        .stream().map(TalentPoolCandidate::getCandidate).toList()
                : candidateRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                        .filter(c -> "ACTIVE".equalsIgnoreCase(c.getStatus())).toList();

        MatchingWeights weights = MatchingWeights.builder().build();
        List<TalentPoolMatchResultDto> results = new ArrayList<>();

        for (Candidate c : poolCandidates) {
            CandidateResumeRepository.MetadataView primaryResume = resumeRepository
                .findPrimaryMetadataByCandidateIdInAndCompanyId(List.of(c.getId()), companyId)
                .stream().findFirst().orElse(null);
            CandidateProfile syntheticProfile = CandidateProfile.builder()
                    .skills(c.getSkillsSummary())
                    .primarySkills(c.getSkillsSummary())
                    .experienceYears(c.getTotalExperienceYears() != null ? c.getTotalExperienceYears().intValue() : null)
                    .relevantExperienceYears(c.getRelevantExperienceYears() != null ? c.getRelevantExperienceYears().intValue() : null)
                    .currentDesignation(c.getCurrentDesignation())
                    .expectedCtc(c.getExpectedCtc())
                    .ctcNegotiable(c.getCtcNegotiable())
                    .noticePeriod(c.getNoticePeriod())
                    .noticePeriodDays(c.getNoticePeriodDays())
                    .educationalQualification(c.getHighestEducation())
                    .specialization(c.getSpecialization())
                    .summary(c.getSummary())
                    .resumeData(null)
                    .build();
            JobApplication syntheticApp = JobApplication.builder().job(job).company(job.getCompany()).build();
            SemanticMatchingEngine.EvaluationResult eval = matchingEngine.evaluate(job, syntheticApp, syntheticProfile, weights, List.of());

            boolean alreadyApplied = c.getUser() != null && jobApplicationRepository.existsByJobIdAndCandidateId(job.getId(), c.getUser().getId());

            results.add(TalentPoolMatchResultDto.builder()
                    .candidateId(c.getId())
                    .fullName(c.getFullName())
                    .email(c.getEmail())
                    .currentDesignation(c.getCurrentDesignation())
                    .totalExperienceYears(c.getTotalExperienceYears())
                    .skillsSummary(c.getSkillsSummary())
                    .expectedCtc(c.getExpectedCtc())
                    .noticePeriod(c.getNoticePeriod())
                    .overallScore(eval.overallScore())
                    .matchCategory(eval.matchCategory())
                    .salaryCompatibility(eval.salaryCompatibility())
                    .noticePeriodCompatibility(eval.noticePeriodCompatibility())
                    .matchedSkills(eval.matchedSkills())
                    .missingMandatorySkills(eval.missingMandatorySkills())
                    .evidence(eval.evidence())
                    .aiExplanation(eval.aiExplanation())
                    .alreadyAppliedToJob(alreadyApplied)
                    .build());
        }

        results.sort(Comparator.comparingDouble(TalentPoolMatchResultDto::getOverallScore).reversed());
        return results;
    }

    // =========================================================================
    // 5-Step Bulk Excel / CSV Import
    // =========================================================================

    @Transactional
    public ImportUploadResponse uploadImportFile(MultipartFile file, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Please select a .csv or .xlsx file");
        }
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename().trim() : "candidates.csv";
        String fileType = fileName.toLowerCase(Locale.ROOT).endsWith(".xlsx") ? "XLSX" : "CSV";

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("Failed to read uploaded import file");
        }

        TabularFileHelper.ParsedTable table = TabularFileHelper.parse(fileName, bytes);
        Map<String, String> suggested = TabularFileHelper.suggestColumnMapping(table.headers());

        CandidateImportJob job = importJobRepository.save(CandidateImportJob.builder()
                .company(company)
                .fileName(fileName)
                .fileType(fileType)
                .status("UPLOADED")
                .totalRows(table.rows().size())
                .columnMappingJson(toJson(suggested))
                .createdBy(userRepository.findById(actor.getId()).orElse(null))
                .build());

        for (int i = 0; i < table.rows().size(); i++) {
            importRowRepository.save(CandidateImportRow.builder()
                    .company(company)
                    .importJob(job)
                    .rowNumber(i + 1)
                    .rawDataJson(toJson(table.rows().get(i)))
                    .rowStatus("PENDING")
                    .build());
        }

        return ImportUploadResponse.builder()
                .importJobId(job.getId())
                .fileName(fileName)
                .fileType(fileType)
                .totalRows(table.rows().size())
                .detectedHeaders(table.headers())
                .suggestedMapping(suggested)
                .build();
    }

    @Transactional
    public ImportPreviewResponse validateImportWithMapping(UUID importJobId, ImportColumnMappingRequest request) {
        UUID companyId = TenantContext.requireCompanyId();
        CandidateImportJob job = importJobRepository.findByIdAndCompanyId(importJobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Import job not found"));

        job.setColumnMappingJson(toJson(request.getColumnMapping()));
        List<CandidateImportRow> rows = importRowRepository.findAllByImportJobIdAndCompanyIdOrderByRowNumberAsc(importJobId, companyId);

        Set<String> seenEmails = new HashSet<>();
        Set<String> seenPhones = new HashSet<>();
        int valid = 0, invalid = 0, duplicate = 0;

        for (CandidateImportRow row : rows) {
            Map<String, String> raw = fromJsonMap(row.getRawDataJson());
            Map<String, String> mapped = new LinkedHashMap<>();
            for (Map.Entry<String, String> mapEntry : request.getColumnMapping().entrySet()) {
                String target = mapEntry.getValue();
                if (target != null && !target.isBlank()) {
                    mapped.put(target, raw.getOrDefault(mapEntry.getKey(), "").trim());
                }
            }
            row.setMappedDataJson(toJson(mapped));
            validateSingleImportRow(row, mapped, companyId, seenEmails, seenPhones);
            importRowRepository.save(row);

            switch (row.getRowStatus()) {
                case "VALID" -> valid++;
                case "DUPLICATE" -> duplicate++;
                default -> invalid++;
            }
        }

        job.setStatus("VALIDATED");
        job.setValidRows(valid);
        job.setInvalidRows(invalid);
        job.setDuplicateRows(duplicate);
        importJobRepository.save(job);

        return toPreviewResponse(job, rows);
    }

    @Transactional
    public ImportPreviewResponse updateImportRow(UUID importJobId, UUID rowId, UpdateImportRowRequest request) {
        UUID companyId = TenantContext.requireCompanyId();
        CandidateImportJob job = importJobRepository.findByIdAndCompanyId(importJobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Import job not found"));
        CandidateImportRow targetRow = importRowRepository.findByIdAndCompanyId(rowId, companyId)
                .orElseThrow(() -> ApiException.notFound("Import row not found"));

        targetRow.setMappedDataJson(toJson(request.getMappedData()));
        importRowRepository.save(targetRow);

        List<CandidateImportRow> allRows = importRowRepository.findAllByImportJobIdAndCompanyIdOrderByRowNumberAsc(importJobId, companyId);
        Set<String> seenEmails = new HashSet<>();
        Set<String> seenPhones = new HashSet<>();
        int valid = 0, invalid = 0, duplicate = 0;

        for (CandidateImportRow row : allRows) {
            Map<String, String> mapped = fromJsonMap(row.getMappedDataJson());
            validateSingleImportRow(row, mapped, companyId, seenEmails, seenPhones);
            importRowRepository.save(row);
            switch (row.getRowStatus()) {
                case "VALID" -> valid++;
                case "DUPLICATE" -> duplicate++;
                default -> invalid++;
            }
        }
        job.setValidRows(valid);
        job.setInvalidRows(invalid);
        job.setDuplicateRows(duplicate);
        importJobRepository.save(job);
        return toPreviewResponse(job, allRows);
    }

    @Transactional
    public ImportSummaryResponse executeImport(UUID importJobId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CandidateImportJob job = importJobRepository.findByIdAndCompanyId(importJobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Import job not found"));
        Company company = job.getCompany();
        User actorUser = userRepository.findById(actor.getId()).orElse(null);

        List<CandidateImportRow> rows = importRowRepository.findAllByImportJobIdAndCompanyIdOrderByRowNumberAsc(importJobId, companyId);
        int imported = 0;

        for (CandidateImportRow row : rows) {
            if (!"VALID".equals(row.getRowStatus())) continue;
            Map<String, String> data = fromJsonMap(row.getMappedDataJson());
            String email = data.getOrDefault("email", "").trim().toLowerCase(Locale.ROOT);
            if (candidateRepository.existsByCompanyIdAndEmailIgnoreCase(companyId, email)) {
                row.setRowStatus("DUPLICATE");
                row.setErrorMessage("Duplicate email in database");
                importRowRepository.save(row);
                continue;
            }

            Map<String, String> customFields = new LinkedHashMap<>();
            data.forEach((k, v) -> {
                if (k.startsWith("custom:") && v != null && !v.isBlank()) {
                    customFields.put(k.substring("custom:".length()), v);
                }
            });

            Candidate created = candidateRepository.save(Candidate.builder()
                    .company(company)
                    .fullName(data.getOrDefault("fullName", "").trim())
                    .email(email)
                    .phone(trimOrNull(data.get("phone")))
                    .currentCompany(trimOrNull(data.get("currentCompany")))
                    .currentDesignation(trimOrNull(data.get("currentDesignation")))
                    .totalExperienceYears(parseDoubleOrNull(data.get("totalExperienceYears")))
                    .relevantExperienceYears(parseDoubleOrNull(data.get("relevantExperienceYears")))
                    .skillsSummary(trimOrNull(data.get("skillsSummary")))
                    .currentCtc(parseDoubleOrNull(data.get("currentCtc")))
                    .expectedCtc(parseDoubleOrNull(data.get("expectedCtc")))
                    .noticePeriod(trimOrNull(data.get("noticePeriod")))
                    .highestEducation(trimOrNull(data.get("highestEducation")))
                    .location(trimOrNull(data.get("location")))
                    .nativeLocation(trimOrNull(data.get("nativeLocation")))
                    .linkedinUrl(trimOrNull(data.get("linkedinUrl")))
                    .portfolioUrl(trimOrNull(data.get("portfolioUrl")))
                    .resumeUrl(validateResumeUrl(data.get("resumeUrl")))
                    .previousCompany(trimOrNull(data.get("previousCompany")))
                    .employmentType(trimOrNull(data.get("employmentType")))
                    .screeningRemarks(trimOrNull(data.get("screeningRemarks")))
                    .summary(trimOrNull(data.get("summary")))
                    .recruitmentStatus(trimOrNull(data.get("recruitmentStatus")) != null ? data.get("recruitmentStatus").trim() : "New")
                    .applicationDate(parseInstantDateOrNow(data.get("applicationDate")))
                    .source(trimOrNull(data.get("source")) != null ? data.get("source").trim() : "BULK_IMPORT_" + job.getFileType())
                    .status("ACTIVE")
                    .customFieldsJson(customFields.isEmpty() ? null : toJson(customFields))
                    .createdBy(actorUser)
                    .updatedBy(actorUser)
                    .build());

            syncSkillsFromSummary(created, company, created.getSkillsSummary());
            logCandidateActivity(company, created, actor, "CANDIDATE_IMPORTED", "Imported via " + job.getFileName());

            row.setRowStatus("IMPORTED");
            row.setCreatedCandidateId(created.getId());
            importRowRepository.save(row);
            imported++;
        }

        job.setImportedRows(imported);
        job.setStatus(job.getInvalidRows() > 0 || job.getDuplicateRows() > 0 ? "PARTIAL" : "COMPLETED");
        CandidateImportJob saved = importJobRepository.save(job);

        auditService.log(companyId, actor.getId(), actor.getEmail(), "CANDIDATE_BULK_IMPORT", "CANDIDATE_IMPORT_JOB",
                saved.getId().toString(), "Imported " + imported + "/" + saved.getTotalRows() + " candidates", null);

        return ImportSummaryResponse.builder()
                .importJobId(saved.getId())
                .fileName(saved.getFileName())
                .status(saved.getStatus())
                .totalRows(saved.getTotalRows())
                .importedRows(saved.getImportedRows())
                .invalidRows(saved.getInvalidRows())
                .duplicateRows(saved.getDuplicateRows())
                .createdAt(saved.getCreatedAt())
                .build();
    }

    @Transactional(readOnly = true)
    public byte[] downloadImportErrorReport(UUID importJobId) {
        UUID companyId = TenantContext.requireCompanyId();
        importJobRepository.findByIdAndCompanyId(importJobId, companyId)
                .orElseThrow(() -> ApiException.notFound("Import job not found"));
        List<CandidateImportRow> rows = importRowRepository.findAllByImportJobIdAndCompanyIdOrderByRowNumberAsc(importJobId, companyId);
        StringBuilder sb = new StringBuilder();
        sb.append("Row Number,Status,Error Message,Raw Data\n");
        for (CandidateImportRow r : rows) {
            if (!"IMPORTED".equals(r.getRowStatus()) && !"VALID".equals(r.getRowStatus())) {
                sb.append(r.getRowNumber()).append(',')
                        .append(csv(r.getRowStatus())).append(',')
                        .append(csv(r.getErrorMessage())).append(',')
                        .append(csv(r.getRawDataJson())).append('\n');
            }
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    @Transactional(readOnly = true)
    public List<ImportJobDto> listImportHistory() {
        UUID companyId = TenantContext.requireCompanyId();
        return importJobRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .map(j -> ImportJobDto.builder()
                        .id(j.getId())
                        .fileName(j.getFileName())
                        .fileType(j.getFileType())
                        .status(j.getStatus())
                        .totalRows(j.getTotalRows())
                        .validRows(j.getValidRows())
                        .invalidRows(j.getInvalidRows())
                        .duplicateRows(j.getDuplicateRows())
                        .importedRows(j.getImportedRows())
                        .createdByName(j.getCreatedBy() != null ? j.getCreatedBy().getFullName() : null)
                        .createdAt(j.getCreatedAt())
                        .build())
                .toList();
    }

    // =========================================================================
    // Private Helpers
    // =========================================================================

    private void validateSingleImportRow(
            CandidateImportRow row, Map<String, String> mapped, UUID companyId,
            Set<String> seenEmails, Set<String> seenPhones
    ) {
        List<String> errors = new ArrayList<>();
        String fullName = mapped.getOrDefault("fullName", "").trim();
        String email = mapped.getOrDefault("email", "").trim().toLowerCase(Locale.ROOT);
        String phone = mapped.getOrDefault("phone", "").trim();

        if (fullName.isEmpty()) errors.add("Full Name is required");
        if (email.isEmpty()) {
            errors.add("Email is required");
        } else if (!EMAIL_PATTERN.matcher(email).matches()) {
            errors.add("Invalid email format");
        }
        if (!phone.isEmpty() && !PHONE_PATTERN.matcher(phone).matches()) {
            errors.add("Invalid phone format");
        }

        validateNumeric(mapped.get("totalExperienceYears"), "Total Experience", errors);
        validateNumeric(mapped.get("currentCtc"), "Current CTC", errors);
        validateNumeric(mapped.get("expectedCtc"), "Expected CTC", errors);

        if (!errors.isEmpty()) {
            row.setRowStatus("INVALID");
            row.setErrorMessage(String.join("; ", errors));
            return;
        }

        boolean dupEmail = !seenEmails.add(email) || candidateRepository.existsByCompanyIdAndEmailIgnoreCase(companyId, email);
        boolean dupPhone = !phone.isEmpty() && (!seenPhones.add(phone) || candidateRepository.findFirstByCompanyIdAndPhone(companyId, phone).isPresent());

        if (dupEmail || dupPhone) {
            row.setRowStatus("DUPLICATE");
            row.setErrorMessage(dupEmail ? "Duplicate email detected" : "Duplicate phone detected");
            return;
        }

        row.setRowStatus("VALID");
        row.setErrorMessage(null);
    }

    private void validateNumeric(String val, String fieldName, List<String> errors) {
        if (val != null && !val.isBlank()) {
            try {
                Double.parseDouble(val.trim());
            } catch (NumberFormatException e) {
                errors.add(fieldName + " must be numeric");
            }
        }
    }

    private User resolveOrCreateCandidateUser(Candidate c) {
        if (c.getUser() != null) return c.getUser();
        User u = userRepository.findByEmailIgnoreCase(c.getEmail()).orElseGet(() ->
                userRepository.save(User.builder()
                        .email(c.getEmail())
                        .passwordHash(passwordEncoder.encode(UUID.randomUUID().toString()))
                        .fullName(c.getFullName())
                        .phone(c.getPhone())
                        .userType(UserType.CANDIDATE)
                        .status(UserStatus.ACTIVE)
                        .emailVerified(false)
                        .build())
        );
        c.setUser(u);
        candidateRepository.save(c);
        return u;
    }

    private List<JobApplication> findApplicationsForCandidate(Candidate c, UUID companyId) {
        if (c.getUser() != null) {
            return jobApplicationRepository.findAllByCandidateIdOrderByAppliedAtDesc(c.getUser().getId())
                    .stream().filter(a -> a.getCompany().getId().equals(companyId)).toList();
        }
        return jobApplicationRepository.findAllByCompanyIdOrderByAppliedAtDesc(companyId).stream()
                .filter(a -> a.getCandidateRecord() != null && a.getCandidateRecord().getId().equals(c.getId()))
                .toList();
    }

    private void syncSkillsFromSummary(Candidate candidate, Company company, String skillsSummary) {
        if (skillsSummary == null || skillsSummary.isBlank()) return;
        for (String s : skillsSummary.split("[,;|]+")) {
            String trimmed = s.trim();
            if (!trimmed.isEmpty()) {
                skillRepository.save(CandidateSkill.builder()
                        .company(company).candidate(candidate).skillName(trimmed).primary(true).build());
            }
        }
    }

    private void logCandidateActivity(Company company, Candidate candidate, UserPrincipal actor, String action, String details) {
        activityLogRepository.save(CandidateActivityLog.builder()
                .company(company)
                .candidate(candidate)
                .actorUserId(actor.getId())
                .actorEmail(actor.getEmail())
                .action(action)
                .details(details)
                .build());
    }

    private boolean matchesSearch(Candidate c, String search) {
        String q = search.toLowerCase(Locale.ROOT);
        return containsIgnoreCase(c.getFullName(), q)
                || containsIgnoreCase(c.getEmail(), q)
                || containsIgnoreCase(c.getPhone(), q)
                || containsIgnoreCase(c.getCurrentCompany(), q)
                || containsIgnoreCase(c.getCurrentDesignation(), q)
                || containsIgnoreCase(c.getSkillsSummary(), q);
    }

    private boolean matchesAllSkills(String skillsSummary, String filterSkills) {
        if (skillsSummary == null) return false;
        String lower = skillsSummary.toLowerCase(Locale.ROOT);
        return Arrays.stream(filterSkills.split("[,;]+"))
                .map(s -> s.trim().toLowerCase(Locale.ROOT))
                .filter(s -> !s.isEmpty())
                .allMatch(lower::contains);
    }

    private boolean containsIgnoreCase(String value, String needle) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(needle.toLowerCase(Locale.ROOT));
    }

    private Comparator<Candidate> buildComparator(String sortBy, String sortDir) {
        Comparator<Candidate> comp = switch (sortBy != null ? sortBy : "createdAt") {
            case "fullName" -> Comparator.comparing(Candidate::getFullName, String.CASE_INSENSITIVE_ORDER);
            case "totalExperienceYears" -> Comparator.comparing(c -> Optional.ofNullable(c.getTotalExperienceYears()).orElse(-1.0));
            case "expectedCtc" -> Comparator.comparing(c -> Optional.ofNullable(c.getExpectedCtc()).orElse(-1.0));
            case "applicationDate" -> Comparator.comparing(c -> Optional.ofNullable(c.getApplicationDate()).orElse(c.getCreatedAt()));
            default -> Comparator.comparing(Candidate::getCreatedAt);
        };
        return "asc".equalsIgnoreCase(sortDir) ? comp : comp.reversed();
    }

    private CandidateDto toDto(Candidate c) {
        UUID companyId = c.getCompany().getId();
        CandidateResumeRepository.MetadataView primaryResume = resumeRepository
                .findPrimaryMetadataByCandidateIdInAndCompanyId(List.of(c.getId()), companyId)
                .stream().findFirst().orElse(null);
        List<String> tags = tagRepository.findAllByCandidateIdAndCompanyIdOrderByTagNameAsc(c.getId(), companyId)
                .stream().map(CandidateTag::getTagName).toList();
        List<UUID> poolIds = talentPoolCandidateRepository.findAllByCandidateIdAndCompanyId(c.getId(), companyId)
                .stream().map(tpc -> tpc.getTalentPool().getId()).toList();
        List<JobApplication> apps = findApplicationsForCandidate(c, companyId).stream()
                .sorted(Comparator.comparing(JobApplication::getAppliedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
        int appCount = apps.size();
        Instant applicationDate = c.getApplicationDate() != null
                ? c.getApplicationDate()
                : apps.stream()
                        .map(JobApplication::getAppliedAt)
                        .filter(Objects::nonNull)
                        .max(Comparator.naturalOrder())
                        .orElse(c.getCreatedAt());
        String resolvedRemarks = c.getScreeningRemarks();
        if (resolvedRemarks == null || resolvedRemarks.isBlank()) {
            resolvedRemarks = apps.stream()
                    .map(JobApplication::getHrNotes)
                    .filter(s -> s != null && !s.isBlank())
                    .findFirst()
                    .orElse(null);
        }
        String recruitmentStatus = resolveRecruitmentStatus(c, apps);

        return CandidateDto.builder()
                .id(c.getId())
                .userId(c.getUser() != null ? c.getUser().getId() : null)
                .fullName(c.getFullName())
                .email(c.getEmail())
                .phone(c.getPhone())
                .currentCompany(c.getCurrentCompany())
                .currentDesignation(c.getCurrentDesignation())
                .totalExperienceYears(c.getTotalExperienceYears())
                .relevantExperienceYears(c.getRelevantExperienceYears())
                .skillsSummary(c.getSkillsSummary())
                .currentCtc(c.getCurrentCtc())
                .expectedCtc(c.getExpectedCtc())
                .ctcNegotiable(c.getCtcNegotiable())
                .noticePeriod(c.getNoticePeriod())
                .noticePeriodDays(c.getNoticePeriodDays())
                .highestEducation(c.getHighestEducation())
                .specialization(c.getSpecialization())
                .location(c.getLocation())
                .nativeLocation(c.getNativeLocation())
                .linkedinUrl(c.getLinkedinUrl())
                .portfolioUrl(c.getPortfolioUrl())
                .resumeUrl(c.getResumeUrl())
                .previousCompany(c.getPreviousCompany())
                .employmentType(c.getEmploymentType())
                .source(c.getSource())
                .status(c.getStatus())
                .recruitmentStatus(recruitmentStatus)
                .assignedRecruiterId(c.getAssignedRecruiter() != null ? c.getAssignedRecruiter().getId() : null)
                .assignedRecruiterName(c.getAssignedRecruiter() != null ? c.getAssignedRecruiter().getFullName() : null)
                .summary(c.getSummary())
                .screeningRemarks(resolvedRemarks)
                .applicationDate(applicationDate)
                .customFields(fromJsonMap(c.getCustomFieldsJson()))
                .hasResume(primaryResume != null)
                .primaryResumeId(primaryResume != null ? primaryResume.getId() : null)
                .primaryResumeFileName(primaryResume != null ? primaryResume.getFileName() : null)
                .createdByName(c.getCreatedBy() != null ? c.getCreatedBy().getFullName() : null)
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .tags(tags)
                .talentPoolIds(poolIds)
                .applicationCount(appCount)
                .build();
    }

    private String validateResumeUrl(String rawUrl) {
        String trimmed = trimOrNull(rawUrl);
        if (trimmed == null) return null;
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (!lower.startsWith("http://") && !lower.startsWith("https://")) {
            throw ApiException.badRequest("Resume URL must start with http:// or https://");
        }
        return trimmed;
    }

    private String resolveRecruitmentStatus(Candidate c, List<JobApplication> apps) {
        if (c.getRecruitmentStatus() != null && !c.getRecruitmentStatus().isBlank()) {
            return c.getRecruitmentStatus().trim();
        }
        if (!apps.isEmpty()) {
            JobApplication latest = apps.get(0);
            if (latest.getStage() != null) {
                return switch (latest.getStage()) {
                    case APPLIED -> (latest.getHrNotes() != null && !latest.getHrNotes().isBlank()) ? "Under Review" : "New";
                    case SCREENING -> "Screening";
                    case INTERVIEW -> "Interview Scheduled";
                    case SELECTED -> "Selected";
                    case OFFERED -> "Offer Released";
                    case HIRED -> "Hired";
                    case REJECTED -> "Rejected";
                };
            }
        }
        String raw = c.getStatus();
        if (raw == null || raw.isBlank() || "ACTIVE".equalsIgnoreCase(raw.trim())) {
            return "New";
        }
        return raw.trim();
    }

    private TalentPoolDto toPoolDto(TalentPool tp, UUID companyId) {
        return TalentPoolDto.builder()
                .id(tp.getId())
                .name(tp.getName())
                .description(tp.getDescription())
                .specialization(tp.getSpecialization())
                .candidateCount(talentPoolCandidateRepository.findAllByTalentPoolIdAndCompanyId(tp.getId(), companyId).size())
                .createdAt(tp.getCreatedAt())
                .build();
    }

    private ImportPreviewResponse toPreviewResponse(CandidateImportJob job, List<CandidateImportRow> rows) {
        return ImportPreviewResponse.builder()
                .importJobId(job.getId())
                .fileName(job.getFileName())
                .status(job.getStatus())
                .totalRows(job.getTotalRows())
                .validRows(job.getValidRows())
                .invalidRows(job.getInvalidRows())
                .duplicateRows(job.getDuplicateRows())
                .rows(rows.stream().map(r -> ImportRowPreviewDto.builder()
                        .rowId(r.getId())
                        .rowNumber(r.getRowNumber())
                        .rowStatus(r.getRowStatus())
                        .errorMessage(r.getErrorMessage())
                        .mappedData(fromJsonMap(r.getMappedDataJson()))
                        .build()).toList())
                .build();
    }

    private CandidateExperienceDto toExpDto(CandidateExperience e) {
        return CandidateExperienceDto.builder()
                .id(e.getId()).companyName(e.getCompanyName()).designation(e.getDesignation())
                .startDate(e.getStartDate()).endDate(e.getEndDate()).current(e.isCurrent())
                .description(e.getDescription()).build();
    }

    private CandidateEducationDto toEduDto(CandidateEducation e) {
        return CandidateEducationDto.builder()
                .id(e.getId()).degree(e.getDegree()).institution(e.getInstitution())
                .specialization(e.getSpecialization()).graduationYear(e.getGraduationYear())
                .grade(e.getGrade()).build();
    }

    private CandidateProjectDto toProjectDto(CandidateProject p) {
        return CandidateProjectDto.builder()
                .id(p.getId())
                .title(p.getTitle())
                .role(p.getRole())
                .techStack(p.getTechStack())
                .duration(p.getDuration())
                .projectUrl(p.getProjectUrl())
                .description(p.getDescription())
                .build();
    }

    private void saveProjects(Company company, Candidate candidate, List<CandidateProjectDto> projects) {
        if (projects == null) {
            return;
        }
        for (CandidateProjectDto p : projects) {
            if (p.getTitle() == null || p.getTitle().isBlank()) {
                continue;
            }
            projectRepository.save(CandidateProject.builder()
                    .company(company)
                    .candidate(candidate)
                    .title(p.getTitle().trim())
                    .role(trimOrNull(p.getRole()))
                    .techStack(trimOrNull(p.getTechStack()))
                    .duration(trimOrNull(p.getDuration()))
                    .projectUrl(trimOrNull(p.getProjectUrl()))
                    .description(trimOrNull(p.getDescription()))
                    .build());
        }
    }

    private CandidateSkillDto toSkillDto(CandidateSkill s) {
        return CandidateSkillDto.builder()
                .id(s.getId()).skillName(s.getSkillName()).proficiency(s.getProficiency())
                .yearsOfExperience(s.getYearsOfExperience()).primary(s.isPrimary()).build();
    }

    private CandidateResumeDto toResumeDto(CandidateResumeRepository.MetadataView r) {
        return CandidateResumeDto.builder()
                .id(r.getId()).fileName(r.getFileName()).contentType(r.getContentType())
                .fileSizeBytes(r.getFileSizeBytes()).primary(r.isPrimary())
                .uploadedByName(r.getUploadedByName())
                .uploadedAt(r.getUploadedAt()).build();
    }

    private CandidateResumeDto toResumeDto(CandidateResume r) {
        return CandidateResumeDto.builder()
                .id(r.getId()).fileName(r.getFileName()).contentType(r.getContentType())
                .fileSizeBytes(r.getFileSizeBytes()).primary(r.isPrimary())
                .uploadedByName(r.getUploadedBy() != null ? r.getUploadedBy().getFullName() : null)
                .uploadedAt(r.getUploadedAt()).build();
    }

    private CandidateNoteDto toNoteDto(CandidateNote n) {
        return CandidateNoteDto.builder()
                .id(n.getId()).noteText(n.getNoteText())
                .createdByName(n.getCreatedBy() != null ? n.getCreatedBy().getFullName() : null)
                .createdAt(n.getCreatedAt()).build();
    }

    private CandidateActivityDto toActivityDto(CandidateActivityLog a) {
        return CandidateActivityDto.builder()
                .id(a.getId()).actorEmail(a.getActorEmail()).action(a.getAction())
                .details(a.getDetails()).createdAt(a.getCreatedAt()).build();
    }

    private String trimOrNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private Double parseDoubleOrNull(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return Double.parseDouble(s.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Instant parseInstantDateOrNow(String s) {
        if (s == null || s.isBlank()) return Instant.now();
        try {
            return LocalDate.parse(s.trim()).atTime(12, 0).toInstant(ZoneOffset.UTC);
        } catch (Exception e) {
            return Instant.now();
        }
    }

    private String csv(String v) {
        if (v == null) return "";
        return "\"" + v.replace("\"", "\"\"") + "\"";
    }

    private String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "{}";
        }
    }

    private Map<String, String> fromJsonMap(String json) {
        if (json == null || json.isBlank()) return new LinkedHashMap<>();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return new LinkedHashMap<>();
        }
    }
}
