package com.enterprise.platform.onboarding;

import com.enterprise.platform.assets.service.AssetService;
import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.*;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.*;
import com.enterprise.platform.onboarding.dto.ConfigurableOnboardingDtos.StageProgressDto;
import com.enterprise.platform.onboarding.dto.OnboardingDtos.*;
import com.enterprise.platform.role.Role;
import com.enterprise.platform.role.RoleRepository;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OnboardingService {

    private final OnboardingRecordRepository onboardingRecordRepository;
    private final OnboardingTaskRepository onboardingTaskRepository;
    private final OnboardingStageRepository onboardingStageRepository;
    private final OnboardingStageTaskRepository onboardingStageTaskRepository;
    private final OnboardingStageProgressRepository stageProgressRepository;
    private final ConfigurableOnboardingService configurableOnboardingService;
    private final OnboardingTemplateRepository templateRepository;
    private final OnboardingTemplateTaskRepository templateTaskRepository;
    private final OnboardingDocumentConfigRepository documentConfigRepository;
    private final OnboardingDocumentRepository documentRepository;
    private final DocumentVerificationRepository documentVerificationRepository;
    private final AgreementRepository agreementRepository;
    private final AgreementSignatureRepository agreementSignatureRepository;
    private final EmployeeOnboardingProfileRepository employeeProfileRepository;
    private final ITProvisioningRepository itProvisioningRepository;
    private final AssetAllocationReferenceRepository assetAllocationRepository;
    private final AssetService assetService;
    private final PayrollOnboardingDetailsRepository payrollRepository;
    private final OrientationSessionRepository orientationSessionRepository;
    private final TrainingAssignmentRepository trainingAssignmentRepository;
    private final OnboardingSettingsRepository settingsRepository;
    private final OnboardingActivityLogRepository activityLogRepository;
    private final OnboardingNotificationRepository notificationRepository;
    private final OnboardingProgressCalculator onboardingProgressCalculator;

    private final JobApplicationRepository jobApplicationRepository;
    private final OfferLetterRepository offerLetterRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final RoleRepository roleRepository;
    private final AuditService auditService;

    // =========================================================================
    // Recruitment -> Offer Accepted Integration
    // =========================================================================

    @Transactional
    public OnboardingRecord triggerOnboardingForAcceptedOffer(
            Company company,
            User candidateUser,
            UUID applicationId,
            UUID offerId,
            String positionTitle,
            LocalDate startDate
    ) {
        Optional<OnboardingRecord> existing = onboardingRecordRepository.findByOfferId(offerId);
        if (existing.isPresent()) {
            return existing.get();
        }

        UUID companyId = company.getId();
        OnboardingSettings settings = getOrCreateSettings(company);
        ensureDefaultDocumentConfigs(company);
        OnboardingTemplate defaultTemplate = ensureDefaultTemplate(company);

        JobApplication application = jobApplicationRepository.findByIdAndCompanyId(applicationId, companyId).orElse(null);
        OfferLetter offer = offerLetterRepository.findByIdAndCompanyId(offerId, companyId).orElse(null);

        Department department = application != null && application.getJob() != null
                ? application.getJob().getDepartment() : null;
        String offeredCtc = offer != null ? offer.getSalaryOffered() : null;

        OnboardingTemplate selectedTemplate = resolveMatchingTemplate(companyId, department, positionTitle, defaultTemplate);

        User coordinator = settings.getDefaultHrOwner();

        OnboardingRecord record = onboardingRecordRepository.save(OnboardingRecord.builder()
                .company(company)
                .candidateUser(candidateUser)
                .applicationId(applicationId)
                .offerId(offerId)
                .positionTitle(positionTitle)
                .department(department)
                .template(selectedTemplate)
                .coordinatorUser(coordinator)
                .offeredCtc(offeredCtc)
                .recruitmentSource("Nexora Recruitment")
                .startDate(startDate)
                .status(settings.isAutoStartOnOfferAccept() ? OnboardingStatus.IN_PROGRESS : OnboardingStatus.NOT_STARTED)
                .lifecycleStage(OnboardingLifecycleStage.PRE_JOINING)
                .activationStatus(EmployeeActivationStatus.NOT_ACTIVATED)
                .build());

        // 1. Initialize Employee Profile
        employeeProfileRepository.save(EmployeeOnboardingProfile.builder()
                .onboarding(record)
                .company(company)
                .user(candidateUser)
                .phone(candidateUser.getPhone())
                .personalEmail(candidateUser.getEmail())
                .build());

        // 2. Generate Tasks from Template
        generateTasksFromTemplate(record, selectedTemplate, settings);

        // 3. Generate Mandatory Document Placeholders
        List<OnboardingDocumentConfig> docConfigs = documentConfigRepository
                .findAllByCompanyIdAndActiveTrueOrderByCategoryAscDocumentNameAsc(companyId);
        for (OnboardingDocumentConfig cfg : docConfigs) {
            if (cfg.isMandatory()) {
                documentRepository.save(OnboardingDocument.builder()
                        .onboarding(record)
                        .company(company)
                        .config(cfg)
                        .category(cfg.getCategory())
                        .documentName(cfg.getDocumentName())
                        .status(OnboardingDocumentStatus.PENDING_UPLOAD)
                        .build());
            }
        }

        // 4. Assign Mandatory Agreements
        List<Agreement> activeAgreements = agreementRepository.findAllByCompanyIdAndActiveTrueOrderByCreatedAtDesc(companyId);
        for (Agreement agr : activeAgreements) {
            if (agr.isMandatory() && !agreementSignatureRepository.existsByOnboardingIdAndAgreementId(record.getId(), agr.getId())) {
                agreementSignatureRepository.save(AgreementSignature.builder()
                        .onboarding(record)
                        .agreement(agr)
                        .company(company)
                        .status(AgreementSignatureStatus.PENDING)
                        .providerName(settings.getESignatureProvider())
                        .expiresAt(agr.getExpiryDays() != null
                                ? Instant.now().plus(Duration.ofDays(agr.getExpiryDays()))
                                : null)
                        .build());
            }
        }

        // 5. Initialize IT Provisioning & Payroll Setup
        itProvisioningRepository.save(ITProvisioning.builder()
                .onboarding(record)
                .company(company)
                .emailStatus("PENDING")
                .ssoStatus("PENDING")
                .idCardStatus("PENDING")
                .build());

        payrollRepository.save(PayrollOnboardingDetails.builder()
                .onboarding(record)
                .company(company)
                .offeredCtc(offeredCtc)
                .status(PayrollSetupStatus.PENDING)
                .build());

        // 6. Notify Candidate & Coordinator
        createNotification(company, record, candidateUser,
                "Welcome to " + company.getName() + " Onboarding",
                "Your offer for " + positionTitle + " has been accepted. Complete your pre-joining tasks and documents.",
                "ONBOARDING_STARTED");
        if (coordinator != null) {
            createNotification(company, record, coordinator,
                    "New Hire Onboarding Started",
                    candidateUser.getFullName() + " accepted offer for " + positionTitle + " (Joining: " + startDate + ").",
                    "NEW_HIRE_ASSIGNED");
        }

        logActivity(company, record, candidateUser.getId(), candidateUser.getEmail(),
                "ONBOARDING_TRIGGERED", "ONBOARDING", record.getId().toString(),
                "Triggered onboarding for " + positionTitle + " using template " + selectedTemplate.getName());
        configurableOnboardingService.evaluateStageProgression(record);

        auditService.log(companyId, candidateUser.getId(), candidateUser.getEmail(),
                "ONBOARDING_TRIGGERED", "ONBOARDING", record.getId().toString(),
                "Triggered onboarding for " + positionTitle, null);

        return record;
    }

    private User requireCompanyUser(UUID userId, UUID companyId, String fieldLabel) {
        CompanyMembership membership = membershipRepository.findByUserIdAndCompanyIdWithRoles(userId, companyId)
                .orElseThrow(() -> ApiException.badRequest(fieldLabel + " does not belong to this company"));
        if (membership.getStatus() != MembershipStatus.ACTIVE || "EXITED".equalsIgnoreCase(membership.getEmploymentStatus())) {
            throw ApiException.badRequest(fieldLabel + " does not have an active membership in this company");
        }
        User user = membership.getUser();
        if (user.getUserType() != UserType.COMPANY_USER) {
            throw ApiException.badRequest(fieldLabel + " must be an internal company user");
        }
        return user;
    }

    @Transactional
    public OnboardingRecordResponse importFromAcceptedOffer(CreateOnboardingFromOfferRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OfferLetter offer = offerLetterRepository.findByIdAndCompanyId(request.getOfferId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Offer letter not found"));
        if (offer.getStatus() != OfferStatus.ACCEPTED) {
            throw ApiException.badRequest("Only candidates with ACCEPTED offers can enter onboarding");
        }
        if (onboardingRecordRepository.existsByOfferId(offer.getId())) {
            throw ApiException.conflict("An onboarding record already exists for this accepted offer");
        }

        OnboardingRecord record = triggerOnboardingForAcceptedOffer(
                offer.getCompany(),
                offer.getApplication().getCandidate(),
                offer.getApplication().getId(),
                offer.getId(),
                offer.getPositionTitle(),
                offer.getStartDate()
        );

        if (request.getCoordinatorUserId() != null) {
            User coord = requireCompanyUser(request.getCoordinatorUserId(), companyId, "Coordinator");
            record.setCoordinatorUser(coord);
        }
        if (request.getReportingManagerId() != null) {
            User mgr = requireCompanyUser(request.getReportingManagerId(), companyId, "Reporting manager");
            record.setReportingManager(mgr);
        }
        if (request.getTemplateId() != null) {
            OnboardingTemplate tpl = templateRepository.findByIdAndCompanyId(request.getTemplateId(), companyId)
                    .orElseThrow(() -> ApiException.notFound("Onboarding template not found"));
            applyTemplateToRecord(record, tpl);
        }
        OnboardingRecord saved = onboardingRecordRepository.save(record);
        return toRecordResponse(saved, onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(saved.getId(), companyId));
    }

    @Transactional
    public OnboardingRecord triggerOnboardingForDirectCandidate(
            Company company,
            User employeeUser,
            UUID candidateRecordId,
            UUID applicationId,
            UUID offerId,
            String positionTitle,
            LocalDate startDate,
            Department department,
            String personalEmail,
            String phone,
            String address
    ) {
        UUID companyId = company.getId();
        OnboardingSettings settings = getOrCreateSettings(company);
        ensureDefaultDocumentConfigs(company);
        OnboardingTemplate defaultTemplate = ensureDefaultTemplate(company);
        OnboardingTemplate selectedTemplate = resolveMatchingTemplate(companyId, department, positionTitle, defaultTemplate);
        User coordinator = settings.getDefaultHrOwner();

        OnboardingRecord record = onboardingRecordRepository.save(OnboardingRecord.builder()
                .company(company)
                .candidateUser(employeeUser)
                .candidateRecordId(candidateRecordId)
                .applicationId(applicationId)
                .offerId(offerId)
                .positionTitle(positionTitle)
                .department(department)
                .template(selectedTemplate)
                .coordinatorUser(coordinator)
                .recruitmentSource("Candidate Module")
                .startDate(startDate)
                .status(settings.isAutoStartOnOfferAccept() ? OnboardingStatus.IN_PROGRESS : OnboardingStatus.NOT_STARTED)
                .lifecycleStage(OnboardingLifecycleStage.PRE_JOINING)
                .activationStatus(EmployeeActivationStatus.READY_FOR_ACTIVATION)
                .build());

        employeeProfileRepository.save(EmployeeOnboardingProfile.builder()
                .onboarding(record)
                .company(company)
                .user(employeeUser)
                .phone(phone)
                .personalEmail(personalEmail)
                .address(address)
                .build());

        generateTasksFromTemplate(record, selectedTemplate, settings);

        List<OnboardingDocumentConfig> docConfigs = documentConfigRepository
                .findAllByCompanyIdAndActiveTrueOrderByCategoryAscDocumentNameAsc(companyId);
        for (OnboardingDocumentConfig cfg : docConfigs) {
            if (cfg.isMandatory()) {
                documentRepository.save(OnboardingDocument.builder()
                        .onboarding(record)
                        .company(company)
                        .config(cfg)
                        .category(cfg.getCategory())
                        .documentName(cfg.getDocumentName())
                        .status(OnboardingDocumentStatus.PENDING_UPLOAD)
                        .build());
            }
        }
        return record;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listAcceptedOffersWithoutOnboarding() {
        UUID companyId = TenantContext.requireCompanyId();
        return offerLetterRepository.findAllByCompanyIdOrderBySentAtDesc(companyId).stream()
                .filter(o -> o.getStatus() == OfferStatus.ACCEPTED && !onboardingRecordRepository.existsByOfferId(o.getId()))
                .map(o -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("offerId", o.getId());
                    m.put("applicationId", o.getApplication().getId());
                    m.put("candidateName", o.getApplication().getCandidate().getFullName());
                    m.put("candidateEmail", o.getApplication().getCandidate().getEmail());
                    m.put("positionTitle", o.getPositionTitle());
                    m.put("salaryOffered", o.getSalaryOffered());
                    m.put("startDate", o.getStartDate());
                    return m;
                })
                .toList();
    }

    // =========================================================================
    // Dashboard & Reports
    // =========================================================================

    @Transactional(readOnly = true)
    public OnboardingDashboardResponse getDashboard(UUID departmentId, String designation, OnboardingStatus status, LocalDate fromDate, LocalDate toDate) {
        UUID companyId = TenantContext.requireCompanyId();
        List<OnboardingRecord> allRecords = onboardingRecordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);

        List<OnboardingRecord> filtered = allRecords.stream()
                .filter(r -> departmentId == null || (r.getDepartment() != null && r.getDepartment().getId().equals(departmentId)))
                .filter(r -> designation == null || designation.isBlank() || r.getPositionTitle().toLowerCase(Locale.ROOT).contains(designation.toLowerCase(Locale.ROOT)))
                .filter(r -> status == null || r.getStatus() == status)
                .filter(r -> fromDate == null || !r.getStartDate().isBefore(fromDate))
                .filter(r -> toDate == null || !r.getStartDate().isAfter(toDate))
                .toList();

        LocalDate today = LocalDate.now();
        List<OnboardingTask> allTasks = onboardingTaskRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        List<OnboardingDocumentRepository.StatusSummaryView> allDocs = documentRepository.findAllStatusSummariesByCompanyId(companyId);

        Set<UUID> filteredIds = filtered.stream().map(OnboardingRecord::getId).collect(Collectors.toSet());
        List<OnboardingTask> scopedTasks = allTasks.stream().filter(t -> filteredIds.contains(t.getOnboarding().getId())).toList();
        List<OnboardingDocumentRepository.StatusSummaryView> scopedDocs = allDocs.stream()
                .filter(d -> filteredIds.contains(d.getOnboardingId())).toList();

        long notStarted = filtered.stream().filter(r -> r.getStatus() == OnboardingStatus.NOT_STARTED || r.getStatus() == OnboardingStatus.PENDING).count();
        long inProgress = filtered.stream().filter(r -> r.getStatus() == OnboardingStatus.IN_PROGRESS).count();
        long completed = filtered.stream().filter(r -> r.getStatus() == OnboardingStatus.COMPLETED).count();
        long onHold = filtered.stream().filter(r -> r.getStatus() == OnboardingStatus.ON_HOLD).count();
        long cancelled = filtered.stream().filter(r -> r.getStatus() == OnboardingStatus.CANCELLED).count();
        long delayed = filtered.stream()
                .filter(r -> r.getStatus() != OnboardingStatus.COMPLETED && r.getStatus() != OnboardingStatus.CANCELLED && r.getStartDate().isBefore(today))
                .count();
        long upcoming = filtered.stream()
                .filter(r -> r.getStatus() != OnboardingStatus.CANCELLED && !r.getStartDate().isBefore(today) && !r.getStartDate().isAfter(today.plusDays(30)))
                .count();
        long pendingApprovals = scopedTasks.stream()
                .filter(t -> t.isApprovalRequired() && t.getApprovedAt() == null && t.getStatus() != OnboardingTaskStatus.COMPLETED)
                .count();
        long pendingDocs = scopedDocs.stream()
                .filter(d -> d.getStatus() == OnboardingDocumentStatus.PENDING_UPLOAD || d.getStatus() == OnboardingDocumentStatus.UPLOADED || d.getStatus() == OnboardingDocumentStatus.UNDER_REVIEW || d.getStatus() == OnboardingDocumentStatus.REUPLOAD_REQUESTED)
                .count();
        long overdueTasks = scopedTasks.stream()
                .filter(t -> t.getStatus() != OnboardingTaskStatus.COMPLETED && t.getDueDate() != null && t.getDueDate().isBefore(today))
                .count();
        long completedTasks = scopedTasks.stream().filter(t -> t.getStatus() == OnboardingTaskStatus.COMPLETED).count();

        List<UpcomingJoiningDto> upcomingJoinings = filtered.stream()
                .filter(r -> r.getStatus() != OnboardingStatus.CANCELLED && !r.getStartDate().isBefore(today))
                .sorted(Comparator.comparing(OnboardingRecord::getStartDate))
                .limit(8)
                .map(r -> UpcomingJoiningDto.builder()
                        .onboardingId(r.getId())
                        .candidateName(r.getCandidateUser().getFullName())
                        .positionTitle(r.getPositionTitle())
                        .departmentName(r.getDepartment() != null ? r.getDepartment().getName() : "Unassigned")
                        .startDate(r.getStartDate())
                        .status(r.getStatus())
                        .joiningConfirmed(r.isJoiningConfirmed())
                        .build())
                .toList();

        List<DepartmentProgressDto> deptProgress = buildDepartmentProgress(filtered, scopedTasks);

        List<ActivityLogDto> recentActivities = activityLogRepository.findTop50ByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .limit(12)
                .map(this::toActivityDto)
                .toList();

        return OnboardingDashboardResponse.builder()
                .totalInOnboarding(filtered.size())
                .notStarted(notStarted)
                .inProgress(inProgress)
                .completed(completed)
                .onHold(onHold)
                .cancelled(cancelled)
                .delayedOnboarding(delayed)
                .upcomingJoiningDates(upcoming)
                .pendingHrApprovals(pendingApprovals)
                .pendingDocuments(pendingDocs)
                .overdueTasks(overdueTasks)
                .totalTasks(scopedTasks.size())
                .completedTasks(completedTasks)
                .upcomingJoinings(upcomingJoinings)
                .departmentProgress(deptProgress)
                .recentActivities(recentActivities)
                .build();
    }

    @Transactional(readOnly = true)
    public OnboardingReportsResponse getReports(LocalDate fromDate, LocalDate toDate, UUID departmentId) {
        UUID companyId = TenantContext.requireCompanyId();
        List<OnboardingRecord> records = onboardingRecordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .filter(r -> departmentId == null || (r.getDepartment() != null && r.getDepartment().getId().equals(departmentId)))
                .filter(r -> fromDate == null || !r.getStartDate().isBefore(fromDate))
                .filter(r -> toDate == null || !r.getStartDate().isAfter(toDate))
                .toList();

        Set<UUID> ids = records.stream().map(OnboardingRecord::getId).collect(Collectors.toSet());
        List<OnboardingTask> tasks = onboardingTaskRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .filter(t -> ids.contains(t.getOnboarding().getId())).toList();
        List<OnboardingDocumentRepository.StatusSummaryView> docs = documentRepository.findAllStatusSummariesByCompanyId(companyId).stream()
                .filter(d -> ids.contains(d.getOnboardingId())).toList();
        List<ITProvisioning> itList = itProvisioningRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .filter(it -> ids.contains(it.getOnboarding().getId())).toList();

        long completedCount = records.stream().filter(r -> r.getStatus() == OnboardingStatus.COMPLETED).count();
        long activatedCount = records.stream().filter(r -> r.getActivationStatus() == EmployeeActivationStatus.ACTIVATED).count();

        double avgDays = records.stream()
                .filter(r -> r.getCompletedAt() != null && r.getCreatedAt() != null)
                .mapToLong(r -> Math.max(1, Duration.between(r.getCreatedAt(), r.getCompletedAt()).toDays()))
                .average()
                .orElse(0.0);

        Map<String, Long> statusBreakdown = records.stream()
                .collect(Collectors.groupingBy(r -> r.getStatus().name(), Collectors.counting()));
        Map<String, Long> docBreakdown = docs.stream()
                .collect(Collectors.groupingBy(d -> d.getStatus().name(), Collectors.counting()));
        Map<String, Long> taskBreakdown = tasks.stream()
                .collect(Collectors.groupingBy(t -> t.getStatus().name(), Collectors.counting()));

        LocalDate today = LocalDate.now();
        long overdueCount = tasks.stream()
                .filter(t -> t.getStatus() != OnboardingTaskStatus.COMPLETED && t.getDueDate() != null && t.getDueDate().isBefore(today))
                .count();
        long itProvisioned = itList.stream()
                .filter(it -> "PROVISIONED".equalsIgnoreCase(it.getEmailStatus()) && "PROVISIONED".equalsIgnoreCase(it.getSsoStatus()))
                .count();

        Map<UUID, List<OnboardingTask>> tasksByRecord = tasks.stream().collect(Collectors.groupingBy(t -> t.getOnboarding().getId()));
        Map<UUID, List<OnboardingDocumentRepository.StatusSummaryView>> docsByRecord = docs.stream()
                .collect(Collectors.groupingBy(OnboardingDocumentRepository.StatusSummaryView::getOnboardingId));
        List<OnboardingRecordResponse> employeeReports = toRecordResponses(companyId, records, tasksByRecord, docsByRecord);

        return OnboardingReportsResponse.builder()
                .totalOnboardings(records.size())
                .completedOnboardings(completedCount)
                .activatedEmployees(activatedCount)
                .averageCompletionDays(Math.round(avgDays * 10.0) / 10.0)
                .statusBreakdown(statusBreakdown)
                .documentStatusBreakdown(docBreakdown)
                .taskStatusBreakdown(taskBreakdown)
                .overdueTaskCount(overdueCount)
                .itProvisionedCount(itProvisioned)
                .itPendingCount(Math.max(0, itList.size() - itProvisioned))
                .departmentReports(buildDepartmentProgress(records, tasks))
                .employeeReports(employeeReports)
                .build();
    }

    // =========================================================================
    // New Hires Management & Employee Activation
    // =========================================================================

    @Transactional
    public List<OnboardingRecordResponse> listCompanyOnboardings() {
        UUID companyId = TenantContext.requireCompanyId();
        List<OnboardingRecord> records = onboardingRecordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        if (records.isEmpty()) {
            return List.of();
        }
        records.forEach(this::ensureOnboardingInitialized);
        Map<UUID, List<OnboardingTask>> tasksByRecord = onboardingTaskRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .collect(Collectors.groupingBy(t -> t.getOnboarding().getId()));
        Map<UUID, List<OnboardingDocumentRepository.StatusSummaryView>> docsByRecord = documentRepository.findAllStatusSummariesByCompanyId(companyId).stream()
                .collect(Collectors.groupingBy(OnboardingDocumentRepository.StatusSummaryView::getOnboardingId));
        return toRecordResponses(companyId, records, tasksByRecord, docsByRecord);
    }

    @Transactional
    public OnboardingRecordResponse getOnboardingRecord(UUID onboardingId) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        ensureOnboardingInitialized(record);
        configurableOnboardingService.evaluateStageProgression(record);
        return toRecordResponse(record, onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId));
    }

    @Transactional
    public OnboardingRecordResponse updateOnboardingHire(UUID onboardingId, UpdateOnboardingHireRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));

        if (request.getStartDate() != null) {
            if (request.getStartDate().isBefore(LocalDate.now().minusYears(1))) {
                throw ApiException.badRequest("Joining date is invalid");
            }
            record.setStartDate(request.getStartDate());
        }
        if (request.getDepartmentId() != null) {
            Department dept = departmentRepository.findByIdAndCompanyId(request.getDepartmentId(), companyId)
                    .orElseThrow(() -> ApiException.notFound("Department not found"));
            record.setDepartment(dept);
        }
        if (request.getCoordinatorUserId() != null) {
            User coord = requireCompanyUser(request.getCoordinatorUserId(), companyId, "Coordinator");
            record.setCoordinatorUser(coord);
        }
        if (request.getReportingManagerId() != null) {
            User mgr = requireCompanyUser(request.getReportingManagerId(), companyId, "Reporting manager");
            record.setReportingManager(mgr);
        }
        if (request.getTemplateId() != null && (record.getTemplate() == null || !record.getTemplate().getId().equals(request.getTemplateId()))) {
            OnboardingTemplate tpl = templateRepository.findByIdAndCompanyId(request.getTemplateId(), companyId)
                    .orElseThrow(() -> ApiException.notFound("Onboarding template not found"));
            applyTemplateToRecord(record, tpl);
        }
        if (request.getStatus() != null) {
            if (request.getStatus() == OnboardingStatus.ON_HOLD) {
                record.setHoldReason(request.getReason());
            } else if (request.getStatus() == OnboardingStatus.CANCELLED) {
                record.setCancellationReason(request.getReason());
            } else if (request.getStatus() == OnboardingStatus.COMPLETED) {
                record.setCompletedAt(Instant.now());
            }
            record.setStatus(request.getStatus());
        }
        if (request.getLifecycleStage() != null) {
            record.setLifecycleStage(request.getLifecycleStage());
        }
        if (Boolean.TRUE.equals(request.getJoiningConfirmed()) && !record.isJoiningConfirmed()) {
            record.setJoiningConfirmed(true);
            record.setJoiningConfirmedAt(Instant.now());
            record.setLifecycleStage(OnboardingLifecycleStage.JOINING_CONFIRMED);
        }

        OnboardingRecord saved = onboardingRecordRepository.save(record);
        if (request.getStatus() == null) {
            recalculateRecordStatus(saved, companyId);
        }
        if (request.getStatus() == OnboardingStatus.CANCELLED) {
            assetService.releaseAllocationsOnOnboardingCancel(saved, actor);
        }
        logActivity(saved.getCompany(), saved, actor.getId(), actor.getEmail(),
                "ONBOARDING_UPDATED", "ONBOARDING", saved.getId().toString(),
                "Updated onboarding record (status=" + saved.getStatus() + ", stage=" + saved.getLifecycleStage() + ")");
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ONBOARDING_UPDATED", "ONBOARDING", saved.getId().toString(),
                "Updated onboarding for " + saved.getCandidateUser().getEmail(), null);

        return toRecordResponse(saved, onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(saved.getId(), companyId));
    }

    @Transactional
    public OnboardingRecordResponse activateEmployee(UUID onboardingId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));

        if (record.getStatus() == OnboardingStatus.CANCELLED || record.getStatus() == OnboardingStatus.ON_HOLD) {
            throw ApiException.badRequest("Cannot activate employee when onboarding is " + record.getStatus());
        }
        if (record.getActivationStatus() == EmployeeActivationStatus.ACTIVATED) {
            return toRecordResponse(record, onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId));
        }

        OnboardingSettings settings = getOrCreateSettings(record.getCompany());
        List<OnboardingTask> tasks = onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId);

        if (!settings.isAllowActivationWithNonCriticalTasks()) {
            boolean allDone = tasks.stream().allMatch(t -> t.getStatus() == OnboardingTaskStatus.COMPLETED);
            if (!allDone) {
                throw ApiException.badRequest("All onboarding tasks must be completed before employee activation per company policy");
            }
        } else {
            boolean criticalPending = tasks.stream()
                    .anyMatch(t -> t.getPriority() == TaskPriority.CRITICAL && t.getStatus() != OnboardingTaskStatus.COMPLETED);
            if (criticalPending) {
                throw ApiException.badRequest("Critical onboarding tasks must be completed before employee activation");
            }
        }

        // Link or create Core HR CompanyMembership without duplicating User or Membership
        User candidateUser = record.getCandidateUser();
        CompanyMembership membership = membershipRepository.findByUserIdAndCompanyIdWithRoles(candidateUser.getId(), companyId)
                .orElseGet(() -> {
                    Set<Role> defaultRoles = new HashSet<>();
                    roleRepository.findByCodeAndCompanyId("EMPLOYEE", companyId).ifPresent(defaultRoles::add);
                    return membershipRepository.save(CompanyMembership.builder()
                            .user(candidateUser)
                            .company(record.getCompany())
                            .department(record.getDepartment())
                            .status(MembershipStatus.ACTIVE)
                            .defaultCompany(false)
                            .joinedAt(Instant.now())
                            .roles(defaultRoles)
                            .build());
                });

        record.setActivatedMembership(membership);
        record.setActivationStatus(EmployeeActivationStatus.ACTIVATED);
        record.setActivatedAt(Instant.now());
        record.setJoiningConfirmed(true);
        if (record.getJoiningConfirmedAt() == null) {
            record.setJoiningConfirmedAt(Instant.now());
        }
        record.setLifecycleStage(OnboardingLifecycleStage.ACTIVATED);
        record.setAccountStatus("ACTIVE");
        record.setRecruitmentStatus("HIRED");
        record.setEmploymentStatus(record.getStartDate() != null && !record.getStartDate().isAfter(LocalDate.now()) ? "ACTIVE" : "PRE_JOINING");
        if ("NOT_APPLICABLE".equals(record.getProbationStatus())) {
            record.setProbationStatus("IN_PROGRESS");
        }
        OnboardingRecord saved = onboardingRecordRepository.save(record);
        configurableOnboardingService.evaluateStageProgression(saved);
        assetService.confirmReservedAllocationsForOnboarding(saved, membership, actor);

        createNotification(saved.getCompany(), saved, candidateUser,
                "Employee Profile Activated",
                "Your employee profile at " + saved.getCompany().getName() + " is now active.",
                "EMPLOYEE_ACTIVATED");

        logActivity(saved.getCompany(), saved, actor.getId(), actor.getEmail(),
                "EMPLOYEE_ACTIVATED", "ONBOARDING", saved.getId().toString(),
                "Activated Core HR employee membership " + membership.getId());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "EMPLOYEE_ACTIVATED", "COMPANY_MEMBERSHIP", membership.getId().toString(),
                "Activated employee from onboarding " + saved.getId(), null);

        return toRecordResponse(saved, tasks);
    }

    @Transactional
    public void deleteOnboarding(UUID onboardingId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        // Deleting onboarding does NOT delete JobApplication, OfferLetter, or CompanyMembership
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ONBOARDING_DELETED", "ONBOARDING", record.getId().toString(),
                "Deleted onboarding record for " + record.getCandidateUser().getEmail(), null);

        employeeProfileRepository.findByOnboardingIdAndCompanyId(onboardingId, companyId)
                .ifPresent(employeeProfileRepository::delete);
        itProvisioningRepository.findByOnboardingIdAndCompanyId(onboardingId, companyId)
                .ifPresent(itProvisioningRepository::delete);
        payrollRepository.findByOnboardingIdAndCompanyId(onboardingId, companyId)
                .ifPresent(payrollRepository::delete);
        assetService.releaseAllocationsOnOnboardingCancel(record, actor);
        assetAllocationRepository.deleteAll(assetAllocationRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId));
        List<OnboardingDocument> docs = documentRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId);
        for (OnboardingDocument doc : docs) {
            documentVerificationRepository.deleteAll(documentVerificationRepository.findAllByDocumentIdAndCompanyIdOrderByActedAtDesc(doc.getId(), companyId));
        }
        documentRepository.deleteAll(docs);
        agreementSignatureRepository.deleteAll(agreementSignatureRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId));
        orientationSessionRepository.deleteAll(orientationSessionRepository.findAllByOnboardingIdAndCompanyIdOrderByScheduledAtAsc(onboardingId, companyId));
        trainingAssignmentRepository.deleteAll(trainingAssignmentRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId));
        stageProgressRepository.deleteAll(stageProgressRepository.findAllByOnboardingIdOrderByStageSortOrderAsc(onboardingId));
        onboardingTaskRepository.deleteAll(onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId));
        activityLogRepository.deleteAll(activityLogRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtDesc(onboardingId, companyId));
        notificationRepository.deleteAll(notificationRepository.findTop30ByRecipientUserIdOrderByCreatedAtDesc(record.getCandidateUser().getId())
                .stream().filter(n -> n.getOnboarding() != null && n.getOnboarding().getId().equals(onboardingId)).toList());

        onboardingRecordRepository.delete(record);
    }

    @Transactional(readOnly = true)
    public List<ActivityLogDto> getOnboardingHistory(UUID onboardingId) {
        UUID companyId = TenantContext.requireCompanyId();
        onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        return activityLogRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtDesc(onboardingId, companyId)
                .stream().map(this::toActivityDto).toList();
    }

    // =========================================================================
    // Tasks Management
    // =========================================================================

    @Transactional(readOnly = true)
    public List<OnboardingTaskResponse> listAllTasks(UUID onboardingId, OnboardingDepartment department, OnboardingTaskStatus status) {
        UUID companyId = TenantContext.requireCompanyId();
        List<OnboardingTask> tasks = onboardingId != null
                ? onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId)
                : onboardingTaskRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);

        return tasks.stream()
                .filter(t -> department == null || t.getAssignedDepartment() == department)
                .filter(t -> status == null || t.getStatus() == status)
                .map(this::toTaskResponse)
                .toList();
    }

    @Transactional
    public OnboardingTaskResponse addTask(UUID onboardingId, CreateOnboardingTaskRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));

        User assignee = request.getAssignedToUserId() != null
                ? requireCompanyUser(request.getAssignedToUserId(), companyId, "Task assignee")
                : null;
        OnboardingTask dependency = request.getDependsOnTaskId() != null
                ? onboardingTaskRepository.findByIdAndCompanyId(request.getDependsOnTaskId(), companyId).orElse(null)
                : null;

        OnboardingStage configStage = request.getStageId() != null
                ? onboardingStageRepository.findByIdAndCompanyId(request.getStageId(), companyId).orElse(null)
                : null;

        OnboardingTask task = onboardingTaskRepository.save(OnboardingTask.builder()
                .onboarding(record)
                .company(record.getCompany())
                .title(request.getTitle().trim())
                .description(request.getDescription())
                .status(OnboardingTaskStatus.PENDING)
                .dueDate(request.getDueDate())
                .assignedDepartment(request.getAssignedDepartment() != null ? request.getAssignedDepartment() : OnboardingDepartment.HR)
                .assignedToUser(assignee)
                .priority(request.getPriority() != null ? request.getPriority() : TaskPriority.MEDIUM)
                .stage(request.getStage() != null ? request.getStage() : OnboardingLifecycleStage.PRE_JOINING)
                .configurableStage(configStage)
                .stageCode(configStage != null ? configStage.getCode() : null)
                .assignedToType(request.getAssignedToType() != null && !request.getAssignedToType().isBlank()
                        ? request.getAssignedToType().trim().toUpperCase(Locale.ROOT) : "HR")
                .mandatory(request.getMandatory() == null || request.getMandatory())
                .remarks(request.getRemarks())
                .executionMode(request.getExecutionMode() != null && !request.getExecutionMode().isBlank()
                        ? request.getExecutionMode().trim().toUpperCase(Locale.ROOT) : "PARALLEL")
                .dueDateRule(request.getDueDateRule() != null && !request.getDueDateRule().isBlank()
                        ? request.getDueDateRule().trim().toUpperCase(Locale.ROOT) : "ON_JOINING")
                .approvalRequired(request.isApprovalRequired())
                .dependsOnTask(dependency)
                .comments(request.getComments())
                .build());

        if (assignee != null) {
            createNotification(record.getCompany(), record, assignee,
                    "Onboarding Task Assigned",
                    "You have been assigned: " + task.getTitle() + " for " + record.getCandidateUser().getFullName(),
                    "TASK_ASSIGNED");
        }

        logActivity(record.getCompany(), record, actor.getId(), actor.getEmail(),
                "ONBOARDING_TASK_ADDED", "ONBOARDING_TASK", task.getId().toString(),
                "Added task: " + task.getTitle());

        return toTaskResponse(task);
    }

    @Transactional
    public OnboardingTaskResponse updateTask(UUID taskId, UpdateOnboardingTaskRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingTask task = onboardingTaskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding task not found"));

        if (request.getTitle() != null && !request.getTitle().isBlank()) task.setTitle(request.getTitle().trim());
        if (request.getDescription() != null) task.setDescription(request.getDescription());
        if (request.getDueDate() != null) task.setDueDate(request.getDueDate());
        if (request.getAssignedDepartment() != null) task.setAssignedDepartment(request.getAssignedDepartment());
        if (request.getAssignedToUserId() != null) {
            User assignee = requireCompanyUser(request.getAssignedToUserId(), companyId, "Task assignee");
            task.setAssignedToUser(assignee);
            createNotification(task.getCompany(), task.getOnboarding(), assignee,
                    "Onboarding Task Reassigned",
                    "Task '" + task.getTitle() + "' has been assigned to you.",
                    "TASK_ASSIGNED");
        }
        if (request.getPriority() != null) task.setPriority(request.getPriority());
        if (request.getStage() != null) task.setStage(request.getStage());
        if (request.getStageId() != null) {
            OnboardingStage configStage = onboardingStageRepository.findByIdAndCompanyId(request.getStageId(), companyId).orElse(null);
            if (configStage != null) {
                task.setConfigurableStage(configStage);
                task.setStageCode(configStage.getCode());
            }
        }
        if (request.getAssignedToType() != null && !request.getAssignedToType().isBlank()) {
            task.setAssignedToType(request.getAssignedToType().trim().toUpperCase(Locale.ROOT));
        }
        if (request.getMandatory() != null) task.setMandatory(request.getMandatory());
        if (request.getRemarks() != null) task.setRemarks(request.getRemarks());
        if (request.getExecutionMode() != null && !request.getExecutionMode().isBlank()) {
            task.setExecutionMode(request.getExecutionMode().trim().toUpperCase(Locale.ROOT));
        }
        if (request.getDueDateRule() != null && !request.getDueDateRule().isBlank()) {
            task.setDueDateRule(request.getDueDateRule().trim().toUpperCase(Locale.ROOT));
        }
        if (request.getApprovalRequired() != null) task.setApprovalRequired(request.getApprovalRequired());
        if (request.getComments() != null) task.setComments(request.getComments());
        if (request.getStatus() != null) {
            validateTaskCompletionRules(task, request.getStatus());
            task.setStatus(request.getStatus());
            task.setCompletedAt(request.getStatus() == OnboardingTaskStatus.COMPLETED ? Instant.now() : null);
        }

        OnboardingTask saved = onboardingTaskRepository.save(task);
        recalculateRecordStatus(saved.getOnboarding(), companyId);

        logActivity(saved.getCompany(), saved.getOnboarding(), actor.getId(), actor.getEmail(),
                "ONBOARDING_TASK_UPDATED", "ONBOARDING_TASK", saved.getId().toString(),
                "Updated task: " + saved.getTitle());

        return toTaskResponse(saved);
    }

    @Transactional
    public OnboardingTaskResponse updateTaskStatus(UUID taskId, OnboardingTaskStatus status, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingTask task = onboardingTaskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding task not found"));

        validateTaskCompletionRules(task, status);
        task.setStatus(status);
        task.setCompletedAt(status == OnboardingTaskStatus.COMPLETED ? Instant.now() : null);
        OnboardingTask saved = onboardingTaskRepository.save(task);

        recalculateRecordStatus(saved.getOnboarding(), companyId);

        logActivity(saved.getCompany(), saved.getOnboarding(), actor.getId(), actor.getEmail(),
                "ONBOARDING_TASK_STATUS_UPDATED", "ONBOARDING_TASK", saved.getId().toString(),
                "Updated task '" + saved.getTitle() + "' to " + status.name());

        return toTaskResponse(saved);
    }

    @Transactional
    public OnboardingTaskResponse approveTask(UUID taskId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingTask task = onboardingTaskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding task not found"));
        User approver = userRepository.findById(actor.getId()).orElse(null);
        task.setApprovedBy(approver);
        task.setApprovedAt(Instant.now());
        task.setStatus(OnboardingTaskStatus.COMPLETED);
        task.setCompletedAt(Instant.now());
        OnboardingTask saved = onboardingTaskRepository.save(task);
        recalculateRecordStatus(saved.getOnboarding(), companyId);

        logActivity(saved.getCompany(), saved.getOnboarding(), actor.getId(), actor.getEmail(),
                "ONBOARDING_TASK_APPROVED", "ONBOARDING_TASK", saved.getId().toString(),
                "Approved task: " + saved.getTitle());
        return toTaskResponse(saved);
    }

    @Transactional
    public void deleteTask(UUID taskId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingTask task = onboardingTaskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding task not found"));
        onboardingTaskRepository.delete(task);
        logActivity(task.getCompany(), task.getOnboarding(), actor.getId(), actor.getEmail(),
                "ONBOARDING_TASK_DELETED", "ONBOARDING_TASK", taskId.toString(),
                "Deleted task: " + task.getTitle());
    }

    // =========================================================================
    // Templates & Settings
    // =========================================================================

    @Transactional(readOnly = true)
    public List<OnboardingTemplateDto> listTemplates() {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        ensureDefaultTemplate(company);
        return templateRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .map(t -> toTemplateDto(t, templateTaskRepository.findAllByTemplateIdAndCompanyIdOrderBySortOrderAscCreatedAtAsc(t.getId(), companyId)))
                .toList();
    }

    @Transactional
    public OnboardingTemplateDto createTemplate(CreateTemplateRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        Department dept = request.getDepartmentId() != null
                ? departmentRepository.findByIdAndCompanyId(request.getDepartmentId(), companyId).orElse(null)
                : null;
        User creator = userRepository.findById(actor.getId()).orElse(null);

        if (request.isDefaultTemplate()) {
            templateRepository.findFirstByCompanyIdAndDefaultTemplateTrueAndActiveTrue(companyId)
                    .ifPresent(existing -> {
                        existing.setDefaultTemplate(false);
                        templateRepository.save(existing);
                    });
        }

        OnboardingTemplate template = templateRepository.save(OnboardingTemplate.builder()
                .company(company)
                .name(request.getName().trim())
                .description(request.getDescription())
                .department(dept)
                .designation(request.getDesignation())
                .employmentType(request.getEmploymentType())
                .defaultTemplate(request.isDefaultTemplate())
                .active(true)
                .createdBy(creator)
                .build());

        List<OnboardingTemplateTask> savedTasks = saveTemplateTasks(template, company, request.getTasks());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ONBOARDING_TEMPLATE_CREATED", "ONBOARDING_TEMPLATE", template.getId().toString(),
                "Created template " + template.getName(), null);
        return toTemplateDto(template, savedTasks);
    }

    @Transactional
    public OnboardingTemplateDto updateTemplate(UUID templateId, CreateTemplateRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingTemplate template = templateRepository.findByIdAndCompanyId(templateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Template not found"));

        template.setName(request.getName().trim());
        template.setDescription(request.getDescription());
        template.setDesignation(request.getDesignation());
        template.setEmploymentType(request.getEmploymentType());
        template.setDepartment(request.getDepartmentId() != null
                ? departmentRepository.findByIdAndCompanyId(request.getDepartmentId(), companyId).orElse(null)
                : null);

        if (request.isDefaultTemplate()) {
            templateRepository.findFirstByCompanyIdAndDefaultTemplateTrueAndActiveTrue(companyId)
                    .filter(existing -> !existing.getId().equals(templateId))
                    .ifPresent(existing -> {
                        existing.setDefaultTemplate(false);
                        templateRepository.save(existing);
                    });
        }
        template.setDefaultTemplate(request.isDefaultTemplate());

        OnboardingTemplate saved = templateRepository.save(template);
        if (request.getTasks() != null) {
            List<OnboardingTemplateTask> oldTasks = templateTaskRepository
                    .findAllByTemplateIdAndCompanyIdOrderBySortOrderAscCreatedAtAsc(templateId, companyId);
            templateTaskRepository.deleteAll(oldTasks);
            saveTemplateTasks(saved, saved.getCompany(), request.getTasks());
        }

        List<OnboardingTemplateTask> currentTasks = templateTaskRepository
                .findAllByTemplateIdAndCompanyIdOrderBySortOrderAscCreatedAtAsc(templateId, companyId);
        return toTemplateDto(saved, currentTasks);
    }

    @Transactional
    public OnboardingTemplateDto duplicateTemplate(UUID templateId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingTemplate src = templateRepository.findByIdAndCompanyId(templateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Template not found"));
        List<OnboardingTemplateTask> srcTasks = templateTaskRepository
                .findAllByTemplateIdAndCompanyIdOrderBySortOrderAscCreatedAtAsc(templateId, companyId);

        OnboardingTemplate copy = templateRepository.save(OnboardingTemplate.builder()
                .company(src.getCompany())
                .name(src.getName() + " (Copy)")
                .description(src.getDescription())
                .department(src.getDepartment())
                .designation(src.getDesignation())
                .employmentType(src.getEmploymentType())
                .defaultTemplate(false)
                .active(true)
                .createdBy(userRepository.findById(actor.getId()).orElse(null))
                .build());

        List<OnboardingTemplateTask> copiedTasks = new ArrayList<>();
        for (OnboardingTemplateTask t : srcTasks) {
            copiedTasks.add(templateTaskRepository.save(OnboardingTemplateTask.builder()
                    .template(copy)
                    .company(src.getCompany())
                    .title(t.getTitle())
                    .description(t.getDescription())
                    .assignedDepartment(t.getAssignedDepartment())
                    .defaultOwnerRole(t.getDefaultOwnerRole())
                    .priority(t.getPriority())
                    .dueDaysOffset(t.getDueDaysOffset())
                    .approvalRequired(t.isApprovalRequired())
                    .dependencyOrder(t.getDependencyOrder())
                    .stage(t.getStage())
                    .conditionExpression(t.getConditionExpression())
                    .sortOrder(t.getSortOrder())
                    .build()));
        }
        return toTemplateDto(copy, copiedTasks);
    }

    @Transactional
    public void deleteTemplate(UUID templateId) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingTemplate tpl = templateRepository.findByIdAndCompanyId(templateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Template not found"));
        templateRepository.delete(tpl);
    }

    @Transactional
    public OnboardingSettingsDto getSettings() {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        return toSettingsDto(getOrCreateSettings(company));
    }

    @Transactional
    public OnboardingSettingsDto updateSettings(UpdateOnboardingSettingsRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        OnboardingSettings s = getOrCreateSettings(company);
        s.setAutoStartOnOfferAccept(request.isAutoStartOnOfferAccept());
        s.setAllowActivationWithNonCriticalTasks(request.isAllowActivationWithNonCriticalTasks());
        s.setDefaultDueDaysOffset(request.getDefaultDueDaysOffset());
        s.setEmailNotificationsEnabled(request.isEmailNotificationsEnabled());
        s.setInAppNotificationsEnabled(request.isInAppNotificationsEnabled());
        s.setTaskAssignmentAlerts(request.isTaskAssignmentAlerts());
        s.setDueDateReminders(request.isDueDateReminders());
        s.setOverdueNotifications(request.isOverdueNotifications());
        s.setReminderDaysBeforeDue(request.getReminderDaysBeforeDue());
        if (request.getESignatureProvider() != null && !request.getESignatureProvider().isBlank()) {
            s.setESignatureProvider(request.getESignatureProvider().trim());
        }
        s.setDefaultHrOwner(request.getDefaultHrOwnerId() != null ? requireCompanyUser(request.getDefaultHrOwnerId(), companyId, "Default HR owner") : null);
        s.setDefaultItOwner(request.getDefaultItOwnerId() != null ? requireCompanyUser(request.getDefaultItOwnerId(), companyId, "Default IT owner") : null);
        s.setDefaultFinanceOwner(request.getDefaultFinanceOwnerId() != null ? requireCompanyUser(request.getDefaultFinanceOwnerId(), companyId, "Default Finance owner") : null);

        OnboardingSettings saved = settingsRepository.save(s);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ONBOARDING_SETTINGS_UPDATED", "ONBOARDING_SETTINGS", saved.getId().toString(),
                "Updated onboarding settings", null);
        return toSettingsDto(saved);
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    private void validateTaskCompletionRules(OnboardingTask task, OnboardingTaskStatus targetStatus) {
        if (targetStatus == OnboardingTaskStatus.IN_PROGRESS || targetStatus == OnboardingTaskStatus.COMPLETED) {
            OnboardingRecord rec = task.getOnboarding();
            boolean accountActive = rec != null && ("ACTIVE".equalsIgnoreCase(rec.getAccountStatus())
                    || rec.getActivationStatus() == EmployeeActivationStatus.ACTIVATED);
            if (!accountActive) {
                throw ApiException.badRequest("Employee official email and portal must be activated before performing onboarding tasks");
            }
            if ("SEQUENTIAL".equalsIgnoreCase(task.getExecutionMode())
                    && task.getDependsOnTask() != null
                    && task.getDependsOnTask().getStatus() != OnboardingTaskStatus.COMPLETED) {
                throw ApiException.badRequest("Sequential prerequisite task '" + task.getDependsOnTask().getTitle() + "' must be completed first");
            }
        }
        if (targetStatus == OnboardingTaskStatus.COMPLETED) {
            if (task.getDependsOnTask() != null && task.getDependsOnTask().getStatus() != OnboardingTaskStatus.COMPLETED) {
                throw ApiException.badRequest("Cannot complete task until dependency '" + task.getDependsOnTask().getTitle() + "' is completed");
            }
            if (task.isApprovalRequired() && task.getApprovedAt() == null) {
                throw ApiException.badRequest("This task requires approval before it can be marked completed");
            }
        }
    }

    public void recalculateRecordStatus(OnboardingRecord record, UUID companyId) {
        if (record.getStatus() == OnboardingStatus.ON_HOLD || record.getStatus() == OnboardingStatus.CANCELLED) {
            return;
        }
        configurableOnboardingService.evaluateStageProgression(record);
        if (record.getStatus() == OnboardingStatus.COMPLETED && record.getActivatedMembership() != null) {
            record.getActivatedMembership().setEmploymentStatus("ACTIVE");
            membershipRepository.save(record.getActivatedMembership());
        } else if (record.getActivatedMembership() != null && "PRE_ONBOARDING".equals(record.getActivatedMembership().getEmploymentStatus())) {
            record.getActivatedMembership().setEmploymentStatus("ONBOARDING");
            membershipRepository.save(record.getActivatedMembership());
        }
    }

    @Transactional
    public void ensureOnboardingInitialized(OnboardingRecord record) {
        Company company = record.getCompany();
        UUID companyId = company.getId();
        configurableOnboardingService.ensureDefaultWorkflowConfigured(company);
        ensureDefaultDocumentConfigs(company);

        UUID templateId = record.getTemplate() != null ? record.getTemplate().getId() : null;

        if (record.getCurrentStage() == null) {
            List<OnboardingStage> stages = templateId != null
                    ? onboardingStageRepository.findAllByCompanyIdAndTemplateIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId, templateId)
                    : onboardingStageRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
            if (stages.isEmpty() && templateId != null) {
                stages = onboardingStageRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
            }
            if (!stages.isEmpty()) {
                record.setCurrentStage(stages.get(0));
                onboardingRecordRepository.save(record);
            }
        }

        if (onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(record.getId(), companyId).isEmpty()) {
            List<OnboardingStageTask> stageTasks = templateId != null
                    ? onboardingStageTaskRepository.findAllByCompanyIdAndTemplateIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId, templateId)
                    : onboardingStageTaskRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
            if (stageTasks.isEmpty() && templateId != null) {
                stageTasks = onboardingStageTaskRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
            }

            Map<UUID, OnboardingTask> createdByStageTaskId = new HashMap<>();
            List<OnboardingStageTask> withPrereq = new ArrayList<>();
            for (OnboardingStageTask st : stageTasks) {
                if (!st.getStage().isActive()) continue;
                OnboardingDepartment dept = switch (st.getAssignedToType()) {
                    case "EMPLOYEE" -> OnboardingDepartment.EMPLOYEE;
                    case "IT_ADMIN" -> OnboardingDepartment.IT;
                    case "REPORTING_MANAGER" -> OnboardingDepartment.REPORTING_MANAGER;
                    default -> OnboardingDepartment.HR;
                };
                LocalDate computedDue = configurableOnboardingService.computeDueDate(
                        record.getStartDate(), st.getDueDateRule(), st.getDueDaysOffset(), st.getCustomDueDate());
                OnboardingTask savedTask = onboardingTaskRepository.save(OnboardingTask.builder()
                        .onboarding(record)
                        .company(company)
                        .title(st.getTitle())
                        .description(st.getDescription())
                        .status(OnboardingTaskStatus.PENDING)
                        .dueDate(computedDue)
                        .dueDateRule(st.getDueDateRule())
                        .executionMode(st.getExecutionMode())
                        .sourceStageTaskId(st.getId())
                        .assignedDepartment(dept)
                        .assignedToUser(st.getAssignedUser() != null ? st.getAssignedUser()
                                : ("REPORTING_MANAGER".equals(st.getAssignedToType()) ? record.getReportingManager() : null))
                        .configurableStage(st.getStage())
                        .stageCode(st.getStage().getCode())
                        .assignedToType(st.getAssignedToType())
                        .mandatory(st.isMandatory())
                        .approvalRequired(st.isRequiresApproval())
                        .requiresManagerApproval("REPORTING_MANAGER".equals(st.getAssignedToType()) && st.isRequiresApproval())
                        .sortOrder(st.getSortOrder())
                        .build());
                createdByStageTaskId.put(st.getId(), savedTask);
                if (st.getPrerequisiteTask() != null) {
                    withPrereq.add(st);
                }
                configurableOnboardingService.notifyTaskAssigned(savedTask);
            }
            for (OnboardingStageTask st : withPrereq) {
                OnboardingTask t = createdByStageTaskId.get(st.getId());
                OnboardingTask prereq = createdByStageTaskId.get(st.getPrerequisiteTask().getId());
                if (t != null && prereq != null) {
                    t.setDependsOnTask(prereq);
                    onboardingTaskRepository.save(t);
                }
            }
        }

        if (employeeProfileRepository.findByOnboardingId(record.getId()).isEmpty()) {
            employeeProfileRepository.save(EmployeeOnboardingProfile.builder()
                    .onboarding(record)
                    .company(company)
                    .user(record.getCandidateUser())
                    .phone(record.getCandidateUser().getPhone())
                    .personalEmail(record.getCandidateUser().getEmail())
                    .build());
        }
        if (itProvisioningRepository.findByOnboardingId(record.getId()).isEmpty()) {
            itProvisioningRepository.save(ITProvisioning.builder()
                    .onboarding(record)
                    .company(company)
                    .emailStatus("PENDING")
                    .ssoStatus("PENDING")
                    .idCardStatus("PENDING")
                    .build());
        }
        if (payrollRepository.findByOnboardingId(record.getId()).isEmpty()) {
            payrollRepository.save(PayrollOnboardingDetails.builder()
                    .onboarding(record)
                    .company(company)
                    .offeredCtc(record.getOfferedCtc())
                    .status(PayrollSetupStatus.PENDING)
                    .build());
        }
        if (documentRepository.findAllByOnboardingIdOrderByCreatedAtAsc(record.getId()).isEmpty()) {
            List<OnboardingDocumentConfig> docConfigs = templateId != null
                    ? documentConfigRepository.findAllByCompanyIdAndTemplateIdAndActiveTrueOrderByCategoryAscDocumentNameAsc(companyId, templateId)
                    : documentConfigRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderByCategoryAscDocumentNameAsc(companyId);
            if (docConfigs.isEmpty() && templateId != null) {
                docConfigs = documentConfigRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderByCategoryAscDocumentNameAsc(companyId);
            }
            for (OnboardingDocumentConfig cfg : docConfigs) {
                if (cfg.isMandatory()) {
                    documentRepository.save(OnboardingDocument.builder()
                            .onboarding(record)
                            .company(company)
                            .config(cfg)
                            .category(cfg.getCategory())
                            .documentName(cfg.getDocumentName())
                            .stage(cfg.getStage())
                            .stageCode(cfg.getStageCode())
                            .status(OnboardingDocumentStatus.PENDING_UPLOAD)
                            .build());
                }
            }
        }
        OnboardingSettings settings = getOrCreateSettings(company);
        List<Agreement> activeAgreements = agreementRepository.findAllByCompanyIdAndActiveTrueOrderByCreatedAtDesc(companyId);
        for (Agreement agr : activeAgreements) {
            if (agr.isMandatory() && !agreementSignatureRepository.existsByOnboardingIdAndAgreementId(record.getId(), agr.getId())) {
                agreementSignatureRepository.save(AgreementSignature.builder()
                        .onboarding(record)
                        .agreement(agr)
                        .company(company)
                        .status(AgreementSignatureStatus.PENDING)
                        .providerName(settings.getESignatureProvider())
                        .expiresAt(agr.getExpiryDays() != null
                                ? Instant.now().plus(Duration.ofDays(agr.getExpiryDays()))
                                : null)
                        .build());
            }
        }
        configurableOnboardingService.evaluateStageProgression(record);
    }

    @Transactional
    public void syncWorkflowTasks(OnboardingRecord record) {
        UUID onboardingId = record.getId();
        UUID companyId = record.getCompany().getId();
        List<OnboardingTask> tasks = onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId);
        if (tasks.isEmpty()) return;

        List<OnboardingDocument> docs = documentRepository.findAllByOnboardingIdOrderByCreatedAtAsc(onboardingId);
        List<AgreementSignature> sigs = agreementSignatureRepository.findAllByOnboardingIdOrderByCreatedAtAsc(onboardingId);
        ITProvisioning it = itProvisioningRepository.findByOnboardingId(onboardingId).orElse(null);
        List<AssetAllocationReference> assets = assetAllocationRepository.findAllByOnboardingIdOrderByCreatedAtAsc(onboardingId);
        PayrollOnboardingDetails payroll = payrollRepository.findByOnboardingId(onboardingId).orElse(null);
        List<OrientationSession> sessions = orientationSessionRepository.findAllByOnboardingIdOrderByScheduledAtAsc(onboardingId);

        for (OnboardingTask task : tasks) {
            String title = task.getTitle().toLowerCase(Locale.ROOT);
            if (title.contains("identity") || title.contains("document") || title.contains("tax verification")) {
                if (!docs.isEmpty() && docs.stream().allMatch(d -> d.getStatus() == OnboardingDocumentStatus.APPROVED)) {
                    markTaskSynced(task, OnboardingTaskStatus.COMPLETED, "All required documents verified & approved by HR");
                } else if (docs.stream().anyMatch(d -> d.getStatus() == OnboardingDocumentStatus.UPLOADED
                        || d.getStatus() == OnboardingDocumentStatus.UNDER_REVIEW
                        || d.getStatus() == OnboardingDocumentStatus.APPROVED
                        || d.getStatus() == OnboardingDocumentStatus.REJECTED
                        || d.getStatus() == OnboardingDocumentStatus.REUPLOAD_REQUESTED)) {
                    markTaskSynced(task, OnboardingTaskStatus.IN_PROGRESS, "Documents submitted; awaiting HR verification");
                } else if (!docs.isEmpty() && task.getStatus() == OnboardingTaskStatus.COMPLETED) {
                    markTaskSynced(task, OnboardingTaskStatus.IN_PROGRESS, "Awaiting required document uploads & HR verification");
                }
            } else if (title.contains("nda") || title.contains("handbook") || title.contains("agreement")) {
                if (!sigs.isEmpty() && sigs.stream().allMatch(s -> s.getStatus() == AgreementSignatureStatus.SIGNED)) {
                    markTaskSynced(task, OnboardingTaskStatus.COMPLETED, "All assigned agreements e-signed");
                } else if (!sigs.isEmpty()) {
                    markTaskSynced(task, OnboardingTaskStatus.IN_PROGRESS, "Agreement(s) pending candidate signature");
                }
            } else if (title.contains("corporate email") || title.contains("sso")) {
                boolean emailOk = it != null && ("PROVISIONED".equalsIgnoreCase(it.getEmailStatus()) || "ACTIVE".equalsIgnoreCase(it.getEmailStatus()) || "COMPLETED".equalsIgnoreCase(it.getEmailStatus()));
                boolean ssoOk = it != null && ("PROVISIONED".equalsIgnoreCase(it.getSsoStatus()) || "ACTIVE".equalsIgnoreCase(it.getSsoStatus()) || "COMPLETED".equalsIgnoreCase(it.getSsoStatus()));
                if (emailOk && ssoOk) {
                    markTaskSynced(task, OnboardingTaskStatus.COMPLETED,
                            "Provisioned: " + Optional.ofNullable(it.getCorporateEmail()).orElse("Email")
                                    + " / SSO: " + Optional.ofNullable(it.getSsoAccountId()).orElse("Active"));
                } else if (it != null && (it.getCorporateEmail() != null || emailOk || ssoOk)) {
                    markTaskSynced(task, OnboardingTaskStatus.IN_PROGRESS, "IT provisioning in progress");
                }
            } else if (title.contains("workstation") || title.contains("hardware") || title.contains("laptop") || title.contains("asset")) {
                if (!assets.isEmpty() && assets.stream().allMatch(a -> a.getStatus() == AssetAllocationStatus.ACKNOWLEDGED)) {
                    markTaskSynced(task, OnboardingTaskStatus.COMPLETED, "All allocated hardware/assets acknowledged by new hire");
                } else if (!assets.isEmpty()) {
                    markTaskSynced(task, OnboardingTaskStatus.IN_PROGRESS, "Hardware/assets allocated; awaiting candidate receipt acknowledgement");
                }
            } else if (title.contains("bank") || title.contains("salary") || title.contains("payroll")) {
                if (payroll != null && (payroll.getStatus() == PayrollSetupStatus.APPROVED || payroll.getStatus() == PayrollSetupStatus.VERIFIED)) {
                    markTaskSynced(task, OnboardingTaskStatus.COMPLETED, "Payroll & bank details verified");
                } else if (payroll != null && (payroll.getStatus() == PayrollSetupStatus.SUBMITTED || payroll.getStatus() == PayrollSetupStatus.AWAITING_REVERIFICATION)) {
                    markTaskSynced(task, OnboardingTaskStatus.IN_PROGRESS, "Bank details submitted; awaiting HR/Finance verification");
                }
            } else if (title.contains("orientation")) {
                if (!sessions.isEmpty() && sessions.stream().allMatch(s ->
                        s.getStatus() == OrientationSessionStatus.COMPLETED || s.getAttendanceStatus() == AttendanceStatus.ATTENDED)) {
                    markTaskSynced(task, OnboardingTaskStatus.COMPLETED, "Orientation session completed");
                } else if (!sessions.isEmpty()) {
                    markTaskSynced(task, OnboardingTaskStatus.IN_PROGRESS, "Orientation session scheduled");
                }
            }
        }
        recalculateRecordStatus(record, companyId);
    }

    private void markTaskSynced(OnboardingTask task, OnboardingTaskStatus status, String comment) {
        task.setStatus(status);
        task.setCompletedAt(status == OnboardingTaskStatus.COMPLETED ? Instant.now() : null);
        task.setComments(comment);
        onboardingTaskRepository.save(task);
    }

    private OnboardingTemplate resolveMatchingTemplate(UUID companyId, Department department, String positionTitle, OnboardingTemplate fallback) {
        List<OnboardingTemplate> active = templateRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .filter(OnboardingTemplate::isActive)
                .toList();
        if (department != null) {
            Optional<OnboardingTemplate> byDept = active.stream()
                    .filter(t -> t.getDepartment() != null && t.getDepartment().getId().equals(department.getId()))
                    .findFirst();
            if (byDept.isPresent()) return byDept.get();
        }
        if (positionTitle != null) {
            Optional<OnboardingTemplate> byDesig = active.stream()
                    .filter(t -> t.getDesignation() != null && positionTitle.toLowerCase(Locale.ROOT).contains(t.getDesignation().toLowerCase(Locale.ROOT)))
                    .findFirst();
            if (byDesig.isPresent()) return byDesig.get();
        }
        return fallback;
    }

    private void applyTemplateToRecord(OnboardingRecord record, OnboardingTemplate tpl) {
        record.setTemplate(tpl);
        OnboardingSettings settings = getOrCreateSettings(record.getCompany());
        generateTasksFromTemplate(record, tpl, settings);
    }

    private void generateTasksFromTemplate(OnboardingRecord record, OnboardingTemplate template, OnboardingSettings settings) {
        UUID companyId = record.getCompany().getId();
        List<OnboardingStageTask> stageTasks = template != null
                ? onboardingStageTaskRepository.findAllByCompanyIdAndTemplateIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId, template.getId())
                : List.of();
        if (stageTasks.isEmpty()) {
            List<OnboardingTemplateTask> tplTasks = template != null
                    ? templateTaskRepository.findAllByTemplateIdAndCompanyIdOrderBySortOrderAscCreatedAtAsc(template.getId(), companyId)
                    : List.of();
            if (!tplTasks.isEmpty()) {
                configurableOnboardingService.ensureDefaultWorkflowConfigured(record.getCompany());
                List<OnboardingStage> defaultStages = onboardingStageRepository
                        .findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
                Map<String, OnboardingStage> byCode = new HashMap<>();
                for (OnboardingStage s : defaultStages) {
                    byCode.put(s.getCode().toUpperCase(Locale.ROOT), s);
                }
                OnboardingStage s1 = byCode.getOrDefault("PRE_JOINING", defaultStages.isEmpty() ? null : defaultStages.get(0));
                OnboardingStage s2 = byCode.getOrDefault("JOINING_SETUP", defaultStages.size() > 1 ? defaultStages.get(1) : s1);
                OnboardingStage s3 = byCode.getOrDefault("POST_JOINING", defaultStages.size() > 2 ? defaultStages.get(2) : s2);

                Map<Integer, OnboardingTask> createdByOrder = new HashMap<>();
                for (OnboardingTemplateTask tt : tplTasks) {
                    User defaultOwner = switch (tt.getAssignedDepartment()) {
                        case HR -> settings.getDefaultHrOwner();
                        case IT -> settings.getDefaultItOwner();
                        case FINANCE -> settings.getDefaultFinanceOwner();
                        case REPORTING_MANAGER -> record.getReportingManager();
                        case EMPLOYEE -> record.getCandidateUser();
                        default -> record.getCoordinatorUser();
                    };
                    OnboardingStage mappedStage = switch (tt.getStage()) {
                        case DEPARTMENTAL_TASKS, JOINING_CONFIRMED -> s2;
                        case ORIENTATION, ACTIVATED -> s3;
                        default -> s1;
                    };
                    OnboardingTask dep = tt.getDependencyOrder() != null ? createdByOrder.get(tt.getDependencyOrder()) : null;
                    OnboardingTask saved = onboardingTaskRepository.save(OnboardingTask.builder()
                            .onboarding(record)
                            .company(record.getCompany())
                            .title(tt.getTitle())
                            .description(tt.getDescription())
                            .assignedDepartment(tt.getAssignedDepartment())
                            .assignedToUser(defaultOwner)
                            .priority(tt.getPriority())
                            .stage(tt.getStage())
                            .configurableStage(mappedStage)
                            .stageCode(mappedStage != null ? mappedStage.getCode() : null)
                            .assignedToType(tt.getAssignedDepartment().name())
                            .approvalRequired(tt.isApprovalRequired())
                            .dependsOnTask(dep)
                            .status(OnboardingTaskStatus.PENDING)
                            .dueDate(record.getStartDate().plusDays(tt.getDueDaysOffset()))
                            .build());
                    createdByOrder.put(tt.getSortOrder(), saved);
                }
                return;
            }
            stageTasks = onboardingStageTaskRepository
                    .findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
        }

        Map<UUID, OnboardingTask> createdByStageTaskId = new HashMap<>();
        List<OnboardingStageTask> withPrereq = new ArrayList<>();
        for (OnboardingStageTask st : stageTasks) {
            if (!st.getStage().isActive()) continue;
            OnboardingDepartment dept = switch (st.getAssignedToType()) {
                case "EMPLOYEE" -> OnboardingDepartment.EMPLOYEE;
                case "IT_ADMIN" -> OnboardingDepartment.IT;
                case "REPORTING_MANAGER" -> OnboardingDepartment.REPORTING_MANAGER;
                default -> OnboardingDepartment.HR;
            };
            User owner = st.getAssignedUser() != null ? st.getAssignedUser()
                    : switch (dept) {
                        case HR -> settings.getDefaultHrOwner();
                        case IT -> settings.getDefaultItOwner();
                        case FINANCE -> settings.getDefaultFinanceOwner();
                        case REPORTING_MANAGER -> record.getReportingManager();
                        case EMPLOYEE -> record.getCandidateUser();
                        default -> record.getCoordinatorUser();
                    };
            LocalDate computedDue = configurableOnboardingService.computeDueDate(
                    record.getStartDate(), st.getDueDateRule(), st.getDueDaysOffset(), st.getCustomDueDate());
            OnboardingTask savedTask = onboardingTaskRepository.save(OnboardingTask.builder()
                    .onboarding(record)
                    .company(record.getCompany())
                    .title(st.getTitle())
                    .description(st.getDescription())
                    .status(OnboardingTaskStatus.PENDING)
                    .dueDate(computedDue)
                    .dueDateRule(st.getDueDateRule())
                    .executionMode(st.getExecutionMode())
                    .sourceStageTaskId(st.getId())
                    .assignedDepartment(dept)
                    .assignedToUser(owner)
                    .configurableStage(st.getStage())
                    .stageCode(st.getStage().getCode())
                    .assignedToType(st.getAssignedToType())
                    .mandatory(st.isMandatory())
                    .approvalRequired(st.isRequiresApproval())
                    .requiresManagerApproval("REPORTING_MANAGER".equals(st.getAssignedToType()) && st.isRequiresApproval())
                    .sortOrder(st.getSortOrder())
                    .build());
            createdByStageTaskId.put(st.getId(), savedTask);
            if (st.getPrerequisiteTask() != null) {
                withPrereq.add(st);
            }
            configurableOnboardingService.notifyTaskAssigned(savedTask);
        }
        for (OnboardingStageTask st : withPrereq) {
            OnboardingTask t = createdByStageTaskId.get(st.getId());
            OnboardingTask prereq = createdByStageTaskId.get(st.getPrerequisiteTask().getId());
            if (t != null && prereq != null) {
                t.setDependsOnTask(prereq);
                onboardingTaskRepository.save(t);
            }
        }
    }

    private OnboardingSettings getOrCreateSettings(Company company) {
        return settingsRepository.findByCompanyId(company.getId())
                .orElseGet(() -> settingsRepository.save(OnboardingSettings.builder()
                        .company(company)
                        .autoStartOnOfferAccept(true)
                        .allowActivationWithNonCriticalTasks(true)
                        .defaultDueDaysOffset(7)
                        .emailNotificationsEnabled(true)
                        .inAppNotificationsEnabled(true)
                        .taskAssignmentAlerts(true)
                        .dueDateReminders(true)
                        .overdueNotifications(true)
                        .reminderDaysBeforeDue(2)
                        .eSignatureProvider("INTERNAL_ESIGN_READY")
                        .build()));
    }

    private void ensureDefaultDocumentConfigs(Company company) {
        if (!documentConfigRepository.findAllByCompanyIdOrderByCategoryAscDocumentNameAsc(company.getId()).isEmpty()) {
            return;
        }
        List<OnboardingDocumentConfig> defaults = List.of(
                OnboardingDocumentConfig.builder().company(company).category("IDENTITY_PROOF").documentName("Government ID (Aadhaar / PAN / Passport)").mandatory(true).verificationRequired(true).active(true).build(),
                OnboardingDocumentConfig.builder().company(company).category("ADDRESS_PROOF").documentName("Current Address Proof").mandatory(true).verificationRequired(true).active(true).build(),
                OnboardingDocumentConfig.builder().company(company).category("EDUCATIONAL_CERTIFICATES").documentName("Highest Degree Certificate").mandatory(true).verificationRequired(true).active(true).build(),
                OnboardingDocumentConfig.builder().company(company).category("BANK_DOCUMENTS").documentName("Cancelled Cheque / Bank Passbook").mandatory(true).verificationRequired(true).active(true).build(),
                OnboardingDocumentConfig.builder().company(company).category("EXPERIENCE_LETTERS").documentName("Previous Experience & Relieving Letter").mandatory(false).verificationRequired(true).active(true).build()
        );
        documentConfigRepository.saveAll(defaults);
    }

    private OnboardingTemplate ensureDefaultTemplate(Company company) {
        Optional<OnboardingTemplate> existing = templateRepository.findFirstByCompanyIdAndDefaultTemplateTrueAndActiveTrue(company.getId());
        if (existing.isPresent()) {
            return existing.get();
        }
        List<OnboardingTemplate> any = templateRepository.findAllByCompanyIdOrderByCreatedAtDesc(company.getId());
        if (!any.isEmpty()) {
            return any.get(0);
        }

        OnboardingTemplate tpl = templateRepository.save(OnboardingTemplate.builder()
                .company(company)
                .name("Standard New Hire Onboarding")
                .description("Default multi-department onboarding workflow for new hires")
                .defaultTemplate(true)
                .active(true)
                .build());

        List<OnboardingTemplateTask> tasks = List.of(
                tplTask(tpl, company, "Verify employee identity & educational documents", OnboardingDepartment.HR, TaskPriority.CRITICAL, -2, true, OnboardingLifecycleStage.DOCUMENT_VERIFICATION, 1, null),
                tplTask(tpl, company, "Collect signed Employment Agreement & NDA", OnboardingDepartment.HR, TaskPriority.CRITICAL, -1, false, OnboardingLifecycleStage.AGREEMENTS, 2, null),
                tplTask(tpl, company, "Create corporate email & provision SSO access", OnboardingDepartment.IT, TaskPriority.HIGH, -1, false, OnboardingLifecycleStage.DEPARTMENTAL_TASKS, 3, null),
                tplTask(tpl, company, "Assign laptop, monitor & workstation accessories", OnboardingDepartment.IT, TaskPriority.HIGH, 0, false, OnboardingLifecycleStage.DEPARTMENTAL_TASKS, 4, 3),
                tplTask(tpl, company, "Verify bank details & configure salary structure", OnboardingDepartment.FINANCE, TaskPriority.HIGH, 1, true, OnboardingLifecycleStage.DEPARTMENTAL_TASKS, 5, 1),
                tplTask(tpl, company, "Assign team, define initial responsibilities & schedule intro", OnboardingDepartment.REPORTING_MANAGER, TaskPriority.MEDIUM, 1, false, OnboardingLifecycleStage.ORIENTATION, 6, null),
                tplTask(tpl, company, "Complete Day-1 orientation & policy walkthrough", OnboardingDepartment.HR, TaskPriority.MEDIUM, 0, false, OnboardingLifecycleStage.ORIENTATION, 7, null)
        );
        templateTaskRepository.saveAll(tasks);
        return tpl;
    }

    private OnboardingTemplateTask tplTask(OnboardingTemplate tpl, Company company, String title, OnboardingDepartment dept,
                                         TaskPriority priority, int offset, boolean approval, OnboardingLifecycleStage stage,
                                         int order, Integer depOrder) {
        return OnboardingTemplateTask.builder()
                .template(tpl)
                .company(company)
                .title(title)
                .description("Standard template task")
                .assignedDepartment(dept)
                .priority(priority)
                .dueDaysOffset(offset)
                .approvalRequired(approval)
                .stage(stage)
                .sortOrder(order)
                .dependencyOrder(depOrder)
                .build();
    }

    private List<OnboardingTemplateTask> saveTemplateTasks(OnboardingTemplate template, Company company, List<CreateTemplateTaskRequest> requests) {
        if (requests == null || requests.isEmpty()) return List.of();
        List<OnboardingTemplateTask> saved = new ArrayList<>();
        int idx = 1;
        for (CreateTemplateTaskRequest r : requests) {
            saved.add(templateTaskRepository.save(OnboardingTemplateTask.builder()
                    .template(template)
                    .company(company)
                    .title(r.getTitle().trim())
                    .description(r.getDescription())
                    .assignedDepartment(r.getAssignedDepartment() != null ? r.getAssignedDepartment() : OnboardingDepartment.HR)
                    .defaultOwnerRole(r.getDefaultOwnerRole())
                    .priority(r.getPriority() != null ? r.getPriority() : TaskPriority.MEDIUM)
                    .dueDaysOffset(r.getDueDaysOffset())
                    .approvalRequired(r.isApprovalRequired())
                    .dependencyOrder(r.getDependencyOrder())
                    .stage(r.getStage() != null ? r.getStage() : OnboardingLifecycleStage.PRE_JOINING)
                    .conditionExpression(r.getConditionExpression())
                    .sortOrder(r.getSortOrder() > 0 ? r.getSortOrder() : idx++)
                    .build()));
        }
        return saved;
    }

    private List<DepartmentProgressDto> buildDepartmentProgress(List<OnboardingRecord> records, List<OnboardingTask> tasks) {
        Map<String, List<OnboardingRecord>> byDept = records.stream()
                .collect(Collectors.groupingBy(r -> r.getDepartment() != null ? r.getDepartment().getName() : "Unassigned"));
        Map<UUID, List<OnboardingTask>> tasksByRec = tasks.stream().collect(Collectors.groupingBy(t -> t.getOnboarding().getId()));

        return byDept.entrySet().stream()
                .map(entry -> {
                    List<OnboardingRecord> deptRecs = entry.getValue();
                    long comp = deptRecs.stream().filter(r -> r.getStatus() == OnboardingStatus.COMPLETED).count();
                    long prog = deptRecs.stream().filter(r -> r.getStatus() == OnboardingStatus.IN_PROGRESS).count();
                    int avgPct = (int) Math.round(deptRecs.stream().mapToInt(r -> {
                        List<OnboardingTask> rt = tasksByRec.getOrDefault(r.getId(), List.of());
                        if (rt.isEmpty()) return r.getStatus() == OnboardingStatus.COMPLETED ? 100 : 0;
                        long done = rt.stream().filter(t -> t.getStatus() == OnboardingTaskStatus.COMPLETED).count();
                        return (int) Math.round((done * 100.0) / rt.size());
                    }).average().orElse(0));

                    return DepartmentProgressDto.builder()
                            .departmentName(entry.getKey())
                            .totalHires(deptRecs.size())
                            .completedHires(comp)
                            .inProgressHires(prog)
                            .averageProgressPercent(avgPct)
                            .build();
                })
                .toList();
    }

    public void createNotification(Company company, OnboardingRecord record, User recipient, String title, String message, String type) {
        if (recipient == null) return;
        notificationRepository.save(OnboardingNotification.builder()
                .company(company)
                .onboarding(record)
                .recipientUser(recipient)
                .title(title)
                .message(message)
                .notificationType(type)
                .read(false)
                .build());
    }

    public void logActivity(Company company, OnboardingRecord record, UUID actorId, String actorEmail, String action, String entityType, String entityId, String details) {
        activityLogRepository.save(OnboardingActivityLog.builder()
                .company(company)
                .onboarding(record)
                .actorUserId(actorId)
                .actorEmail(actorEmail)
                .action(action)
                .entityType(entityType)
                .entityId(entityId)
                .details(details)
                .build());
    }

    private List<OnboardingRecordResponse> toRecordResponses(
            UUID companyId,
            List<OnboardingRecord> records,
            Map<UUID, List<OnboardingTask>> tasksByRecord,
            Map<UUID, List<OnboardingDocumentRepository.StatusSummaryView>> docsByRecord
    ) {
        if (records.isEmpty()) {
            return List.of();
        }
        List<UUID> recordIds = records.stream().map(OnboardingRecord::getId).toList();
        List<OnboardingStage> allActiveStages = onboardingStageRepository.findAllByCompanyIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
        List<OnboardingStage> defaultStages = allActiveStages.stream().filter(s -> s.getTemplate() == null).toList();
        Map<UUID, List<OnboardingStage>> stagesByTemplate = allActiveStages.stream()
                .filter(s -> s.getTemplate() != null)
                .collect(Collectors.groupingBy(s -> s.getTemplate().getId()));
        Map<UUID, Map<UUID, OnboardingStageProgress>> progressByRecord = stageProgressRepository.findAllByOnboardingIdIn(recordIds).stream()
                .collect(Collectors.groupingBy(
                        sp -> sp.getOnboarding().getId(),
                        Collectors.toMap(sp -> sp.getStage().getId(), sp -> sp, (a, b) -> a)
                ));

        return records.stream().map(r -> {
            List<OnboardingTask> recTasks = tasksByRecord.getOrDefault(r.getId(), List.of());
            List<OnboardingDocumentRepository.StatusSummaryView> recDocs = docsByRecord.getOrDefault(r.getId(), List.of());
            UUID tplId = r.getTemplate() != null ? r.getTemplate().getId() : null;
            List<OnboardingStage> recStages = tplId != null ? stagesByTemplate.getOrDefault(tplId, defaultStages) : defaultStages;
            if (recStages.isEmpty()) recStages = defaultStages;
            Map<UUID, OnboardingStageProgress> recProgress = progressByRecord.getOrDefault(r.getId(), Map.of());
            List<StageProgressDto> stageProgress = configurableOnboardingService.buildStageProgressDtos(recStages, recTasks, recDocs, recProgress);
            return buildRecordResponse(r, recTasks, recDocs, stageProgress);
        }).toList();
    }

    public OnboardingRecordResponse toRecordResponse(OnboardingRecord r, List<OnboardingTask> tasks) {
        List<OnboardingDocumentRepository.StatusSummaryView> docs = documentRepository.findAllStatusSummariesByOnboardingId(r.getId());
        List<StageProgressDto> stageProgress = configurableOnboardingService.buildStageProgressDtos(r);
        return buildRecordResponse(r, tasks, docs, stageProgress);
    }

    private OnboardingRecordResponse buildRecordResponse(
            OnboardingRecord r,
            List<OnboardingTask> tasks,
            List<OnboardingDocumentRepository.StatusSummaryView> docs,
            List<StageProgressDto> stageProgress
    ) {
        long completed = tasks.stream().filter(t -> t.getStatus() == OnboardingTaskStatus.COMPLETED).count();
        OnboardingProgressCalculator.ProgressSummary progress = onboardingProgressCalculator.calculate(r);
        int pct = progress.getCompletionPercentage();

        return OnboardingRecordResponse.builder()
                .id(r.getId())
                .companyId(r.getCompany().getId())
                .candidateUserId(r.getCandidateUser().getId())
                .candidateName(r.getCandidateUser().getFullName())
                .candidateEmail(r.getCandidateUser().getEmail())
                .candidatePhone(r.getCandidateUser().getPhone())
                .applicationId(r.getApplicationId())
                .offerId(r.getOfferId())
                .positionTitle(r.getPositionTitle())
                .departmentId(r.getDepartment() != null ? r.getDepartment().getId() : null)
                .departmentName(r.getDepartment() != null ? r.getDepartment().getName() : null)
                .templateId(r.getTemplate() != null ? r.getTemplate().getId() : null)
                .templateName(r.getTemplate() != null ? r.getTemplate().getName() : null)
                .coordinatorUserId(r.getCoordinatorUser() != null ? r.getCoordinatorUser().getId() : null)
                .coordinatorName(r.getCoordinatorUser() != null ? r.getCoordinatorUser().getFullName() : null)
                .reportingManagerId(r.getReportingManager() != null ? r.getReportingManager().getId() : null)
                .reportingManagerName(r.getReportingManager() != null ? r.getReportingManager().getFullName() : null)
                .offeredCtc(r.getOfferedCtc())
                .recruitmentSource(r.getRecruitmentSource())
                .startDate(r.getStartDate())
                .status(r.getStatus())
                .lifecycleStage(r.getLifecycleStage())
                .activationStatus(r.getActivationStatus())
                .activatedAt(r.getActivatedAt())
                .activatedMembershipId(r.getActivatedMembership() != null ? r.getActivatedMembership().getId() : null)
                .employeeUserId(r.getEmployeeUser() != null ? r.getEmployeeUser().getId() : null)
                .employeeId(r.getEmployeeIdCode() != null ? r.getEmployeeIdCode()
                        : (r.getActivatedMembership() != null ? r.getActivatedMembership().getEmployeeId() : null))
                .officialEmail(r.getEmployeeUser() != null ? r.getEmployeeUser().getEmail()
                        : (r.getActivatedMembership() != null ? r.getActivatedMembership().getUser().getEmail() : null))
                .recruitmentStatus(r.getRecruitmentStatus())
                .accountStatus(r.getAccountStatus())
                .employmentStatus(r.getEmploymentStatus() != null ? r.getEmploymentStatus()
                        : (r.getActivatedMembership() != null ? r.getActivatedMembership().getEmploymentStatus() : null))
                .probationStatus(r.getProbationStatus())
                .readyToStart(r.isReadyToStart())
                .readinessUpdatedAt(r.getReadinessUpdatedAt())
                .readinessNotes(r.getReadinessNotes())
                .joiningConfirmed(r.isJoiningConfirmed())
                .joiningConfirmedAt(r.getJoiningConfirmedAt())
                .holdReason(r.getHoldReason())
                .cancellationReason(r.getCancellationReason())
                .progressPercent(pct)
                .completedTaskCount(completed)
                .totalTaskCount(tasks.size())
                .completedRequirementCount(progress.getCompletedRequirements())
                .totalRequirementCount(progress.getTotalRequirements())
                .pendingRequirements(progress.getPendingRequirements())
                .currentStageId(r.getCurrentStage() != null ? r.getCurrentStage().getId() : null)
                .currentStageCode(r.getCurrentStage() != null ? r.getCurrentStage().getCode() : null)
                .currentStageName(r.getCurrentStage() != null ? r.getCurrentStage().getName() : null)
                .stageProgress(stageProgress)
                .tasks(tasks.stream().map(this::toTaskResponse).toList())
                .createdAt(r.getCreatedAt())
                .completedAt(r.getCompletedAt())
                .build();
    }

    public OnboardingTaskResponse toTaskResponse(OnboardingTask t) {
        boolean overdue = t.getStatus() != OnboardingTaskStatus.COMPLETED && t.getDueDate() != null && t.getDueDate().isBefore(LocalDate.now());
        return OnboardingTaskResponse.builder()
                .id(t.getId())
                .onboardingId(t.getOnboarding().getId())
                .candidateName(t.getOnboarding().getCandidateUser().getFullName())
                .title(t.getTitle())
                .description(t.getDescription())
                .status(t.getStatus())
                .dueDate(t.getDueDate())
                .completedAt(t.getCompletedAt())
                .assignedDepartment(t.getAssignedDepartment())
                .assignedToUserId(t.getAssignedToUser() != null ? t.getAssignedToUser().getId() : null)
                .assignedToName(t.getAssignedToUser() != null ? t.getAssignedToUser().getFullName() : null)
                .priority(t.getPriority())
                .stage(t.getStage())
                .approvalRequired(t.isApprovalRequired())
                .approvedBy(t.getApprovedBy() != null ? t.getApprovedBy().getId() : null)
                .approvedByName(t.getApprovedBy() != null ? t.getApprovedBy().getFullName() : null)
                .approvedAt(t.getApprovedAt())
                .dependsOnTaskId(t.getDependsOnTask() != null ? t.getDependsOnTask().getId() : null)
                .dependsOnTaskTitle(t.getDependsOnTask() != null ? t.getDependsOnTask().getTitle() : null)
                .attachmentName(t.getAttachmentName())
                .comments(t.getComments())
                .overdue(overdue)
                .requiresManagerApproval(t.isRequiresManagerApproval())
                .managerApproved(t.getManagerApproved())
                .managerApprovedAt(t.getManagerApprovedAt())
                .managerApprovalNotes(t.getManagerApprovalNotes())
                .stageId(t.getConfigurableStage() != null ? t.getConfigurableStage().getId() : null)
                .stageCode(t.getStageCode())
                .stageName(t.getConfigurableStage() != null ? t.getConfigurableStage().getName() : null)
                .assignedToType(t.getAssignedToType())
                .mandatory(t.isMandatory())
                .sortOrder(t.getSortOrder())
                .remarks(t.getRemarks())
                .executionMode(t.getExecutionMode())
                .dueDateRule(t.getDueDateRule())
                .blockedByPrerequisite("SEQUENTIAL".equalsIgnoreCase(t.getExecutionMode())
                        && t.getDependsOnTask() != null
                        && t.getDependsOnTask().getStatus() != OnboardingTaskStatus.COMPLETED)
                .build();
    }

    private OnboardingTemplateDto toTemplateDto(OnboardingTemplate t, List<OnboardingTemplateTask> tasks) {
        return OnboardingTemplateDto.builder()
                .id(t.getId())
                .name(t.getName())
                .description(t.getDescription())
                .departmentId(t.getDepartment() != null ? t.getDepartment().getId() : null)
                .departmentName(t.getDepartment() != null ? t.getDepartment().getName() : null)
                .designation(t.getDesignation())
                .employmentType(t.getEmploymentType())
                .defaultTemplate(t.isDefaultTemplate())
                .active(t.isActive())
                .tasks(tasks.stream().map(tt -> OnboardingTemplateTaskDto.builder()
                        .id(tt.getId())
                        .title(tt.getTitle())
                        .description(tt.getDescription())
                        .assignedDepartment(tt.getAssignedDepartment())
                        .defaultOwnerRole(tt.getDefaultOwnerRole())
                        .priority(tt.getPriority())
                        .dueDaysOffset(tt.getDueDaysOffset())
                        .approvalRequired(tt.isApprovalRequired())
                        .dependencyOrder(tt.getDependencyOrder())
                        .stage(tt.getStage())
                        .conditionExpression(tt.getConditionExpression())
                        .sortOrder(tt.getSortOrder())
                        .build()).toList())
                .createdAt(t.getCreatedAt())
                .build();
    }

    private OnboardingSettingsDto toSettingsDto(OnboardingSettings s) {
        return OnboardingSettingsDto.builder()
                .id(s.getId())
                .autoStartOnOfferAccept(s.isAutoStartOnOfferAccept())
                .allowActivationWithNonCriticalTasks(s.isAllowActivationWithNonCriticalTasks())
                .defaultDueDaysOffset(s.getDefaultDueDaysOffset())
                .emailNotificationsEnabled(s.isEmailNotificationsEnabled())
                .inAppNotificationsEnabled(s.isInAppNotificationsEnabled())
                .taskAssignmentAlerts(s.isTaskAssignmentAlerts())
                .dueDateReminders(s.isDueDateReminders())
                .overdueNotifications(s.isOverdueNotifications())
                .reminderDaysBeforeDue(s.getReminderDaysBeforeDue())
                .defaultHrOwnerId(s.getDefaultHrOwner() != null ? s.getDefaultHrOwner().getId() : null)
                .defaultItOwnerId(s.getDefaultItOwner() != null ? s.getDefaultItOwner().getId() : null)
                .defaultFinanceOwnerId(s.getDefaultFinanceOwner() != null ? s.getDefaultFinanceOwner().getId() : null)
                .eSignatureProvider(s.getESignatureProvider())
                .build();
    }

    private ActivityLogDto toActivityDto(OnboardingActivityLog a) {
        return ActivityLogDto.builder()
                .id(a.getId())
                .onboardingId(a.getOnboarding() != null ? a.getOnboarding().getId() : null)
                .actorEmail(a.getActorEmail())
                .action(a.getAction())
                .entityType(a.getEntityType())
                .entityId(a.getEntityId())
                .details(a.getDetails())
                .createdAt(a.getCreatedAt())
                .build();
    }
}
