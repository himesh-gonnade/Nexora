package com.enterprise.platform.offboarding.service;

import com.enterprise.platform.assets.dto.AssetDtos.ReturnAssetRequest;
import com.enterprise.platform.assets.model.Asset;
import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.assets.model.AssetEnums.AllocationStatus;
import com.enterprise.platform.assets.model.AssetEnums.AssetCondition;
import com.enterprise.platform.assets.model.AssetEnums.AssetStatus;
import com.enterprise.platform.assets.model.AssetHistory;
import com.enterprise.platform.assets.repo.AssetAllocationRepository;
import com.enterprise.platform.assets.repo.AssetDamageRepository;
import com.enterprise.platform.assets.repo.AssetHistoryRepository;
import com.enterprise.platform.assets.repo.AssetRepository;
import com.enterprise.platform.assets.service.AssetService;
import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.HiringService;
import com.enterprise.platform.offboarding.dto.OffboardingDtos.*;
import com.enterprise.platform.offboarding.model.*;
import com.enterprise.platform.offboarding.model.OffboardingEnums.*;
import com.enterprise.platform.offboarding.repo.*;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserType;
import com.enterprise.platform.workforce.model.WfPayrollAdjustment;
import com.enterprise.platform.workforce.model.WfPayrollRecord;
import com.enterprise.platform.workforce.model.WorkforceEnums.AdjustmentType;
import com.enterprise.platform.workforce.repo.WfPayrollAdjustmentRepository;
import com.enterprise.platform.workforce.repo.WfPayrollRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OffboardingService {

    private static final Set<OffboardingStatus> ACTIVE_CASE_STATUSES = EnumSet.of(
            OffboardingStatus.INITIATED,
            OffboardingStatus.NOTICE_PERIOD,
            OffboardingStatus.IN_PROGRESS,
            OffboardingStatus.PENDING_FINAL_APPROVAL
    );

    private static final Set<OffboardingTaskStatus> DONE_TASK_STATUSES = EnumSet.of(
            OffboardingTaskStatus.COMPLETED,
            OffboardingTaskStatus.APPROVED,
            OffboardingTaskStatus.SKIPPED
    );

    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final OffboardingCaseRepository caseRepository;
    private final OffboardingChecklistTemplateRepository templateRepository;
    private final OffboardingTaskRepository taskRepository;
    private final OffboardingAssetReturnRepository assetReturnRepository;
    private final OffboardingAssetInspectionRepository inspectionRepository;
    private final OffboardingAssetRecoveryRepository recoveryRepository;
    private final OffboardingRecoveryTransactionRepository recoveryTransactionRepository;
    private final OffboardingNotificationRepository notificationRepository;
    private final OffboardingNotificationService notificationService;
    private final OffboardingResignationRequestRepository resignationRepository;
    private final OffboardingExitInterviewRepository exitInterviewRepository;
    private final OffboardingFinalSettlementRepository finalSettlementRepository;
    private final OffboardingDocumentRepository documentRepository;
    private final AssetAllocationRepository assetAllocationRepository;
    private final AssetRepository assetRepository;
    private final AssetDamageRepository assetDamageRepository;
    private final AssetHistoryRepository assetHistoryRepository;
    private final AssetService assetService;
    private final AuditService auditService;
    private final WfPayrollRecordRepository payrollRecordRepository;
    private final WfPayrollAdjustmentRepository payrollAdjustmentRepository;

    // -------------------------------------------------------------------------
    // Default Checklist Seeding (Configurable per Company)
    // -------------------------------------------------------------------------
    @Transactional
    public void ensureDefaultChecklistSeeded(Company company) {
        if (templateRepository.countByCompanyId(company.getId()) > 0) {
            return;
        }
        List<OffboardingChecklistTemplate> defaults = new ArrayList<>();
        int order = 1;

        // 1. Asset Return
        order = addDefault(defaults, company, OffboardingCategory.ASSET_RETURN, OffboardingDepartment.ASSET_MANAGER, true, true, 1, order,
                "Laptop / Desktop Return", "Collect and inspect company laptop or desktop workstation.",
                "Monitor & Accessories Return", "Collect monitors, chargers, docking stations, and peripherals.",
                "ID Card & Access Badge Return", "Collect physical employee ID card and facility access badges.",
                "Company SIM / Mobile Return", "Collect company-issued mobile phone and SIM card.",
                "Other Allocated Assets Return", "Verify and collect all remaining company-allocated assets.");

        // 2. Document & Company Property
        order = addDefault(defaults, company, OffboardingCategory.DOCUMENT_PROPERTY, OffboardingDepartment.HR, true, false, 2, order,
                "Return Company Documents", "Collect physical handbooks, project binders, and manuals.",
                "Return Confidential Files & Records", "Ensure all confidential files and client records are returned or purged.",
                "Submit Pending Company Materials", "Collect any remaining company property or materials.",
                "Complete Required Document Acknowledgements", "Sign NDA reminder and exit document acknowledgements.");

        // 3. Department Clearance
        order = addDefault(defaults, company, OffboardingCategory.DEPARTMENT_CLEARANCE, OffboardingDepartment.REPORTING_MANAGER, true, true, 3, order,
                "Project Handover", "Transfer ownership of active projects and deliverables.",
                "Pending Task Handover", "Reassign or close all pending tasks and milestones.",
                "Knowledge Transfer", "Conduct KT sessions and document critical workflows.",
                "Reporting Manager Clearance", "Reporting manager sign-off on work handover.",
                "Department Clearance Approval", "Final department head clearance approval.");

        // 4. IT & Security Clearance
        order = addDefault(defaults, company, OffboardingCategory.IT_SECURITY, OffboardingDepartment.IT, true, true, 0, order,
                "Company Email & System Access Review", "Review and schedule email forwarding/archival and account deactivation.",
                "Application Access Revocation", "Revoke access to internal apps, repositories, and cloud tools.",
                "VPN & Network Access Revocation", "Disable VPN, SSH keys, and remote network credentials.",
                "Company Device & Account Clearance", "Confirm remote wipe/lock and device security clearance.");

        // 5. HR & Administration
        order = addDefault(defaults, company, OffboardingCategory.HR_ADMIN, OffboardingDepartment.HR, true, true, 1, order,
                "Exit Interview", "Conduct structured exit interview and capture feedback.",
                "Resignation Acceptance", "Issue formal resignation/exit acceptance communication.",
                "Employee Records Update", "Update HR records, relieving letter, and experience letter prep.",
                "Final Documentation", "Complete relieving formalities and statutory exit forms.",
                "Employee Clearance Confirmation", "Confirm all HR administrative clearances are complete.");

        // 6. Finance & Payroll
        addDefault(defaults, company, OffboardingCategory.FINANCE_PAYROLL, OffboardingDepartment.FINANCE, true, true, 0, order,
                "Pending Salary Verification", "Verify worked days, leave encashment, and notice recovery.",
                "Expense Reimbursement Verification", "Audit and settle pending employee expense claims.",
                "Advance Payment Settlement", "Recover or reconcile any salary advances or loans.",
                "Full and Final Settlement", "Compute and approve full & final settlement statement.",
                "Pending Financial Dues Clearance", "Confirm zero pending financial dues from employee or company.");

        templateRepository.saveAll(defaults);
    }

    private int addDefault(
            List<OffboardingChecklistTemplate> list,
            Company company,
            OffboardingCategory category,
            OffboardingDepartment dept,
            boolean mandatory,
            boolean approvalRequired,
            int dueDaysBeforeLwd,
            int startOrder,
            String... titleDescPairs
    ) {
        int order = startOrder;
        for (int i = 0; i < titleDescPairs.length; i += 2) {
            list.add(OffboardingChecklistTemplate.builder()
                    .company(company)
                    .category(category)
                    .title(titleDescPairs[i])
                    .description(titleDescPairs[i + 1])
                    .mandatory(mandatory)
                    .approvalRequired(approvalRequired)
                    .assignedDepartment(dept)
                    .dueDaysBeforeLwd(dueDaysBeforeLwd)
                    .sortOrder(order++)
                    .enabled(true)
                    .build());
        }
        return order;
    }

    // -------------------------------------------------------------------------
    // Eligible Employees Lookup (Auto-Fetch Details)
    // -------------------------------------------------------------------------
    @Transactional(readOnly = true)
    public List<EmployeePrefillDto> listEligibleEmployees() {
        UUID companyId = TenantContext.requireCompanyId();
        return membershipRepository.findAllByCompanyId(companyId).stream()
                .filter(m -> m.getStatus() == MembershipStatus.ACTIVE && !"EXITED".equalsIgnoreCase(m.getEmploymentStatus()))
                .map(m -> EmployeePrefillDto.builder()
                        .membershipId(m.getId())
                        .userId(m.getUser().getId())
                        .employeeId(m.getEmployeeId())
                        .fullName(m.getUser().getFullName())
                        .email(m.getUser().getEmail())
                        .departmentName(m.getDepartment() != null ? m.getDepartment().getName() : null)
                        .designation(m.getDesignation())
                        .reportingManagerId(m.getReportingManager() != null ? m.getReportingManager().getId() : null)
                        .reportingManagerName(m.getReportingManager() != null ? m.getReportingManager().getFullName() : null)
                        .employmentStatus(m.getEmploymentStatus())
                        .hasActiveOffboarding(caseRepository.existsByCompanyIdAndMembershipIdAndStatusIn(
                                companyId, m.getId(), ACTIVE_CASE_STATUSES))
                        .build())
                .toList();
    }

    // -------------------------------------------------------------------------
    // Initiate & Manage Off-Boarding Cases
    // -------------------------------------------------------------------------
    @Transactional
    public OffboardingCaseDto initiateOffboarding(InitiateOffboardingRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        CompanyMembership membership = membershipRepository.findByIdAndCompanyId(req.getMembershipId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Employee membership not found"));

        if ("EXITED".equalsIgnoreCase(membership.getEmploymentStatus()) || membership.getStatus() == MembershipStatus.INACTIVE) {
            throw ApiException.badRequest("Employee has already exited or is inactive");
        }
        if (caseRepository.existsByCompanyIdAndMembershipIdAndStatusIn(companyId, membership.getId(), ACTIVE_CASE_STATUSES)) {
            throw ApiException.conflict("An active off-boarding case already exists for this employee");
        }
        if (req.getExitType() == ExitType.RESIGNATION) {
            throw ApiException.badRequest("Voluntary resignations must be initiated by the employee and accepted by HR via Resignation Management.");
        }
        if (req.getExceptionAuthorizationReason() == null || req.getExceptionAuthorizationReason().isBlank()) {
            throw ApiException.badRequest("Authorization reason is mandatory for non-resignation exits (" + req.getExitType() + ")");
        }
        if (req.getResignationDate() != null && req.getProposedLastWorkingDay() != null
                && req.getProposedLastWorkingDay().isBefore(req.getResignationDate())) {
            throw ApiException.badRequest("Proposed last working day cannot be earlier than resignation date");
        }

        ensureDefaultChecklistSeeded(company);
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        LocalDate baseLwd = req.getProposedLastWorkingDay() != null ? req.getProposedLastWorkingDay() : LocalDate.now().plusDays(14);

        OffboardingCase savedCase = caseRepository.save(OffboardingCase.builder()
                .company(company)
                .membership(membership)
                .employeeUser(membership.getUser())
                .employeeIdCode(membership.getEmployeeId())
                .employeeName(membership.getUser().getFullName())
                .employeeEmail(membership.getUser().getEmail())
                .departmentName(membership.getDepartment() != null ? membership.getDepartment().getName() : null)
                .designation(membership.getDesignation())
                .reportingManager(membership.getReportingManager())
                .reportingManagerName(membership.getReportingManager() != null ? membership.getReportingManager().getFullName() : null)
                .exitType(req.getExitType())
                .exitReason(req.getExitReason())
                .resignationDate(req.getResignationDate())
                .proposedLastWorkingDay(baseLwd)
                .approvedLastWorkingDay(baseLwd)
                .actualLastWorkingDay(req.getActualLastWorkingDay())
                .noticePeriodStartDate(LocalDate.now())
                .noticePeriodDays(req.getNoticePeriodDays() != null ? req.getNoticePeriodDays() : 0)
                .noticePeriodNotes(req.getNoticePeriodNotes())
                .hrRemarks(req.getHrRemarks())
                .hrOwner(actorUser)
                .nonResignationExit(true)
                .exceptionAuthorizationReason(req.getExceptionAuthorizationReason().trim())
                .status(OffboardingStatus.INITIATED)
                .initiatedBy(actorUser)
                .initiatedAt(Instant.now())
                .build());

        seedCaseTasksAndAssets(savedCase, baseLwd);

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_INITIATED", "OFFBOARDING_CASE", savedCase.getId().toString(),
                "Initiated non-resignation off-boarding (" + req.getExitType() + ") for " + savedCase.getEmployeeName()
                        + ": " + req.getExceptionAuthorizationReason().trim(), null);
        return toCaseDto(savedCase, true);
    }

    @Transactional
    public OffboardingCase createOffboardingFromAcceptedResignation(OffboardingResignationRequest res, User hrActor) {
        UUID companyId = res.getCompany().getId();
        if (res.getOffboardingCase() != null) {
            return res.getOffboardingCase();
        }
        if (caseRepository.existsByCompanyIdAndMembershipIdAndStatusIn(companyId, res.getMembership().getId(), ACTIVE_CASE_STATUSES)) {
            throw ApiException.conflict("An active off-boarding case already exists for this employee");
        }
        Company company = res.getCompany();
        CompanyMembership membership = res.getMembership();
        ensureDefaultChecklistSeeded(company);

        LocalDate approvedLwd = res.getApprovedLastWorkingDay() != null
                ? res.getApprovedLastWorkingDay()
                : res.getProposedLastWorkingDay();

        OffboardingCase savedCase = caseRepository.save(OffboardingCase.builder()
                .company(company)
                .membership(membership)
                .employeeUser(membership.getUser())
                .employeeIdCode(membership.getEmployeeId())
                .employeeName(membership.getUser().getFullName())
                .employeeEmail(membership.getUser().getEmail())
                .departmentName(membership.getDepartment() != null ? membership.getDepartment().getName() : null)
                .designation(membership.getDesignation())
                .reportingManager(membership.getReportingManager())
                .reportingManagerName(membership.getReportingManager() != null ? membership.getReportingManager().getFullName() : null)
                .exitType(ExitType.RESIGNATION)
                .exitReason(res.getReason())
                .resignationDate(res.getSubmissionDate())
                .proposedLastWorkingDay(res.getProposedLastWorkingDay())
                .approvedLastWorkingDay(approvedLwd)
                .noticePeriodStartDate(LocalDate.now())
                .noticePeriodDays(res.getContractualNoticeDays())
                .hrRemarks(res.getHrDecisionRemarks())
                .resignationRequestId(res.getId())
                .resignationAcceptedAt(Instant.now())
                .hrOwner(hrActor)
                .nonResignationExit(false)
                .status(OffboardingStatus.NOTICE_PERIOD)
                .initiatedBy(hrActor)
                .initiatedAt(Instant.now())
                .build());

        seedCaseTasksAndAssets(savedCase, approvedLwd);

        // Initialize draft final settlement
        finalSettlementRepository.save(OffboardingFinalSettlement.builder()
                .company(company)
                .offboardingCase(savedCase)
                .membership(membership)
                .status(FinalSettlementStatus.DRAFT)
                .createdBy(hrActor != null ? hrActor.getId() : null)
                .build());

        auditService.log(companyId, hrActor != null ? hrActor.getId() : null, hrActor != null ? hrActor.getEmail() : "system",
                "OFFBOARDING_INITIATED_FROM_RESIGNATION", "OFFBOARDING_CASE", savedCase.getId().toString(),
                "Created off-boarding case in NOTICE_PERIOD from accepted resignation " + res.getRequestCode(), null);
        return savedCase;
    }

    @Transactional
    public void formallyCancelOffboardingForWithdrawal(UUID caseId, String reason, User actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyIdForUpdate(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        if (c.getStatus() == OffboardingStatus.COMPLETED) {
            throw ApiException.badRequest("Completed off-boarding case cannot be cancelled");
        }
        c.setStatus(OffboardingStatus.CANCELLED);
        c.setCancellationReason(reason);
        c.setCancelledBy(actor);
        c.setCancelledAt(Instant.now());
        caseRepository.save(c);
        auditService.log(companyId, actor != null ? actor.getId() : null, actor != null ? actor.getEmail() : "system",
                "OFFBOARDING_CANCELLED_WITHDRAWAL", "OFFBOARDING_CASE", c.getId().toString(),
                "Formally cancelled off-boarding due to approved resignation withdrawal: " + reason, null);
    }

    private void seedCaseTasksAndAssets(OffboardingCase savedCase, LocalDate baseLwd) {
        Company company = savedCase.getCompany();
        UUID companyId = company.getId();
        CompanyMembership membership = savedCase.getMembership();

        List<OffboardingChecklistTemplate> templates =
                templateRepository.findAllByCompanyIdAndEnabledTrueOrderByCategoryAscSortOrderAscCreatedAtAsc(companyId);
        for (OffboardingChecklistTemplate tpl : templates) {
            User assignee = tpl.getDefaultAssigneeUser();
            if (assignee == null) {
                if (tpl.getAssignedDepartment() == OffboardingDepartment.REPORTING_MANAGER) {
                    assignee = membership.getReportingManager();
                } else if (tpl.getAssignedDepartment() == OffboardingDepartment.EMPLOYEE) {
                    assignee = membership.getUser();
                }
            }
            CompanyMembership assigneeMem = assignee != null
                    ? membershipRepository.findByUserIdAndCompanyIdWithRoles(assignee.getId(), companyId).orElse(null)
                    : null;
            taskRepository.save(OffboardingTask.builder()
                    .company(company)
                    .offboardingCase(savedCase)
                    .templateItem(tpl)
                    .category(tpl.getCategory())
                    .title(tpl.getTitle())
                    .description(tpl.getDescription())
                    .mandatory(tpl.isMandatory())
                    .approvalRequired(tpl.isApprovalRequired())
                    .assignedDepartment(tpl.getAssignedDepartment())
                    .assignedToUser(assignee)
                    .assignedToMembership(assigneeMem)
                    .dueDate(baseLwd.minusDays(Math.max(0, tpl.getDueDaysBeforeLwd())))
                    .status(OffboardingTaskStatus.PENDING)
                    .sortOrder(tpl.getSortOrder())
                    .build());
        }

        int syncedCount = syncCaseAssetsInternal(savedCase);
        if (syncedCount == 0) {
            savedCase.setAssetClearanceStatus(AssetClearanceStatus.CLEARED);
            caseRepository.save(savedCase);
        }

        notificationService.notifyUser(company, savedCase, membership.getUser(),
                "OFFBOARDING_INITIATED",
                "Off-boarding & Notice Period Started",
                syncedCount > 0
                        ? "Your off-boarding has started. You have " + syncedCount + " allocated company asset(s) pending return."
                        : "Your off-boarding has started. Please complete your exit checklist.");
        if (syncedCount > 0) {
            notificationService.notifyRoles(company, savedCase, Set.of("IT_ADMIN", "COMPANY_ADMIN"),
                    "OFFBOARDING_ASSETS_PENDING",
                    "Asset Clearance Required: " + savedCase.getEmployeeName(),
                    savedCase.getEmployeeName() + " is off-boarding with " + syncedCount + " allocated asset(s) to collect and inspect.");
        }
    }

    private int syncCaseAssetsInternal(OffboardingCase obCase) {
        UUID companyId = obCase.getCompany().getId();
        UUID membershipId = obCase.getMembership().getId();
        List<AssetAllocation> allocations = assetAllocationRepository.findAllByCompanyIdAndMembershipIdOrderByCreatedAtDesc(
                companyId, membershipId);
        int count = 0;
        for (AssetAllocation alloc : allocations) {
            if (alloc.getStatus() == AllocationStatus.ACTIVE
                    || alloc.getStatus() == AllocationStatus.RESERVED
                    || alloc.getStatus() == AllocationStatus.RETURN_REQUESTED) {
                count++;
                if (!assetReturnRepository.existsByOffboardingCaseIdAndAllocationId(obCase.getId(), alloc.getId())) {
                    assetReturnRepository.save(OffboardingAssetReturn.builder()
                            .company(obCase.getCompany())
                            .offboardingCase(obCase)
                            .allocation(alloc)
                            .asset(alloc.getAsset())
                            .conditionAtAllocation(alloc.getConditionAtAllocation())
                            .returnStatus(AssetReturnStatus.PENDING)
                            .inspectionStatus(AssetInspectionStatus.PENDING)
                            .build());
                }
            }
        }
        return count;
    }

    @Transactional(readOnly = true)
    public List<OffboardingCaseDto> listCases(
            String department,
            UUID membershipId,
            ExitType exitType,
            OffboardingStatus status,
            LocalDate from,
            LocalDate to
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        List<OffboardingCase> filtered = caseRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .filter(c -> department == null || department.isBlank()
                        || (c.getDepartmentName() != null && c.getDepartmentName().equalsIgnoreCase(department.trim())))
                .filter(c -> membershipId == null || c.getMembership().getId().equals(membershipId))
                .filter(c -> exitType == null || c.getExitType() == exitType)
                .filter(c -> status == null || c.getStatus() == status)
                .filter(c -> from == null || (c.getProposedLastWorkingDay() != null && !c.getProposedLastWorkingDay().isBefore(from)))
                .filter(c -> to == null || (c.getProposedLastWorkingDay() != null && !c.getProposedLastWorkingDay().isAfter(to)))
                .toList();
        return toCaseDtos(filtered);
    }

    @Transactional
    public OffboardingCaseDto getCase(UUID caseId) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        if (ACTIVE_CASE_STATUSES.contains(c.getStatus())) {
            syncCaseAssetsInternal(c);
        }
        return toCaseDto(c, true);
    }

    @Transactional
    public OffboardingCaseDto getMyOffboarding(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        return caseRepository.findFirstByCompanyIdAndEmployeeUserIdOrderByCreatedAtDesc(companyId, actor.getId())
                .map(c -> {
                    if (ACTIVE_CASE_STATUSES.contains(c.getStatus())) {
                        syncCaseAssetsInternal(c);
                    }
                    return toCaseDto(c, true);
                })
                .orElse(null);
    }

    @Transactional
    public OffboardingCaseDto updateCase(UUID caseId, UpdateOffboardingCaseRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        if (c.getStatus() == OffboardingStatus.COMPLETED) {
            throw ApiException.badRequest("Completed off-boarding case cannot be modified");
        }
        if (req.getExitType() != null) c.setExitType(req.getExitType());
        if (req.getExitReason() != null) c.setExitReason(req.getExitReason());
        if (req.getResignationDate() != null) c.setResignationDate(req.getResignationDate());
        if (req.getProposedLastWorkingDay() != null) c.setProposedLastWorkingDay(req.getProposedLastWorkingDay());
        if (req.getActualLastWorkingDay() != null) c.setActualLastWorkingDay(req.getActualLastWorkingDay());
        if (req.getNoticePeriodDays() != null) c.setNoticePeriodDays(req.getNoticePeriodDays());
        if (req.getNoticePeriodNotes() != null) c.setNoticePeriodNotes(req.getNoticePeriodNotes());
        if (req.getHrRemarks() != null) c.setHrRemarks(req.getHrRemarks());
        OffboardingCase saved = caseRepository.save(c);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_CASE_UPDATED", "OFFBOARDING_CASE", saved.getId().toString(),
                "Updated off-boarding details for " + saved.getEmployeeName(), null);
        return toCaseDto(saved, true);
    }

    @Transactional
    public OffboardingCaseDto completeOffboarding(UUID caseId, CompleteOffboardingRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyIdForUpdate(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        if (c.getStatus() == OffboardingStatus.COMPLETED) {
            throw ApiException.badRequest("Off-boarding is already completed");
        }
        if (c.getStatus() == OffboardingStatus.CANCELLED) {
            throw ApiException.badRequest("Cancelled off-boarding case cannot be completed");
        }

        List<OffboardingTask> tasks = taskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(caseId);
        List<OffboardingAssetReturn> assetReturns = assetReturnRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(caseId);
        List<OffboardingAssetRecovery> recoveries = recoveryRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(caseId);

        List<String> blockingReasons = evaluateClearanceBlockers(c, tasks, assetReturns, recoveries);
        if (!blockingReasons.isEmpty()) {
            throw ApiException.badRequest("Offboarding cannot be completed. " + blockingReasons.size()
                    + " item(s) are pending clearance: " + String.join(", ", blockingReasons) + ".");
        }

        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        LocalDate actualLwd = (req != null && req.getActualLastWorkingDay() != null)
                ? req.getActualLastWorkingDay()
                : (c.getActualLastWorkingDay() != null ? c.getActualLastWorkingDay()
                : (c.getProposedLastWorkingDay() != null ? c.getProposedLastWorkingDay() : LocalDate.now()));

        c.setActualLastWorkingDay(actualLwd);
        if (req != null && req.getHrRemarks() != null && !req.getHrRemarks().isBlank()) {
            c.setHrRemarks(req.getHrRemarks().trim());
        }
        c.setStatus(OffboardingStatus.COMPLETED);
        c.setCompletedBy(actorUser);
        c.setCompletedAt(Instant.now());
        OffboardingCase saved = caseRepository.save(c);

        // Update employee membership status to Exited/Inactive while preserving all historical records
        CompanyMembership membership = c.getMembership();
        membership.setEmploymentStatus("EXITED");
        membership.setStatus(MembershipStatus.INACTIVE);
        membershipRepository.save(membership);

        notificationService.notifyUser(c.getCompany(), saved, c.getEmployeeUser(),
                "OFFBOARDING_COMPLETED",
                "Off-boarding Completed",
                "Your off-boarding and asset clearance have been completed and approved.");
        notificationService.notifyRoles(c.getCompany(), saved, Set.of("HR_MANAGER", "IT_ADMIN", "FINANCE_MANAGER"),
                "OFFBOARDING_COMPLETED",
                "Off-boarding Completed: " + saved.getEmployeeName(),
                "Final off-boarding approval completed for " + saved.getEmployeeName() + " (LWD: " + actualLwd + ").");

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_COMPLETED", "OFFBOARDING_CASE", saved.getId().toString(),
                "Completed off-boarding for " + saved.getEmployeeName() + " (actualLwd=" + actualLwd + "). Employment marked EXITED/INACTIVE.", null);
        return toCaseDto(saved, true);
    }

    @Transactional
    public OffboardingCaseDto cancelOffboarding(UUID caseId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        if (c.getStatus() == OffboardingStatus.COMPLETED) {
            throw ApiException.badRequest("Completed off-boarding case cannot be cancelled");
        }
        c.setStatus(OffboardingStatus.CANCELLED);
        OffboardingCase saved = caseRepository.save(c);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_CANCELLED", "OFFBOARDING_CASE", saved.getId().toString(),
                "Cancelled off-boarding for " + saved.getEmployeeName(), null);
        return toCaseDto(saved, true);
    }

    // -------------------------------------------------------------------------
    // Dashboard KPIs
    // -------------------------------------------------------------------------
    @Transactional(readOnly = true)
    public OffboardingDashboardDto getDashboard() {
        UUID companyId = TenantContext.requireCompanyId();
        List<OffboardingCase> all = caseRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        long undergoing = all.stream().filter(c -> ACTIVE_CASE_STATUSES.contains(c.getStatus())).count();
        long pending = all.stream().filter(c -> c.getStatus() == OffboardingStatus.INITIATED || c.getStatus() == OffboardingStatus.IN_PROGRESS).count();
        long completed = all.stream().filter(c -> c.getStatus() == OffboardingStatus.COMPLETED).count();
        long pendingAssets = assetReturnRepository.countByCompanyIdAndReturnStatus(companyId, AssetReturnStatus.PENDING);

        Set<OffboardingTaskStatus> openStatuses = EnumSet.of(
                OffboardingTaskStatus.PENDING, OffboardingTaskStatus.IN_PROGRESS,
                OffboardingTaskStatus.SUBMITTED, OffboardingTaskStatus.REJECTED);
        long pendingDept = taskRepository.countByCompanyIdAndCategoryAndStatusIn(
                companyId, OffboardingCategory.DEPARTMENT_CLEARANCE, openStatuses);
        long pendingFin = taskRepository.countByCompanyIdAndCategoryAndStatusIn(
                companyId, OffboardingCategory.FINANCE_PAYROLL, openStatuses);

        LocalDate today = LocalDate.now();
        LocalDate horizon = today.plusDays(14);
        List<OffboardingCaseDto> approaching = toCaseDtos(all.stream()
                .filter(c -> ACTIVE_CASE_STATUSES.contains(c.getStatus()))
                .filter(c -> c.getProposedLastWorkingDay() != null && !c.getProposedLastWorkingDay().isAfter(horizon))
                .toList());

        return OffboardingDashboardDto.builder()
                .totalUndergoing(undergoing)
                .pendingCases(pending)
                .completedCases(completed)
                .pendingAssetReturns(pendingAssets)
                .pendingDepartmentClearances(pendingDept)
                .pendingFinanceClearances(pendingFin)
                .approachingLastWorkingDay(approaching)
                .build();
    }

    // -------------------------------------------------------------------------
    // Task Assignment & Approval Workflow
    // -------------------------------------------------------------------------
    @Transactional(readOnly = true)
    public List<OffboardingTaskDto> listMyAssignedTasks(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        return taskRepository.findAllByCompanyIdAndAssignedToUserIdOrderByDueDateAscCreatedAtDesc(companyId, actor.getId())
                .stream()
                .map(this::toTaskDto)
                .toList();
    }

    private CompanyMembership requireActiveCompanyMember(UUID userId, UUID companyId, String fieldLabel) {
        CompanyMembership membership = membershipRepository.findByUserIdAndCompanyIdWithRoles(userId, companyId)
                .orElseThrow(() -> ApiException.badRequest(fieldLabel + " does not belong to this company"));
        if (membership.getStatus() != MembershipStatus.ACTIVE || "EXITED".equalsIgnoreCase(membership.getEmploymentStatus())) {
            throw ApiException.badRequest(fieldLabel + " does not have an active membership in this company");
        }
        if (membership.getUser().getUserType() != UserType.COMPANY_USER) {
            throw ApiException.badRequest(fieldLabel + " must be an internal company user");
        }
        return membership;
    }

    @Transactional
    public OffboardingTaskDto createCustomTask(UUID caseId, CreateOffboardingTaskRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        CompanyMembership assigneeMem = req.getAssignedToUserId() != null
                ? requireActiveCompanyMember(req.getAssignedToUserId(), companyId, "Task assignee")
                : null;
        User assignee = assigneeMem != null ? assigneeMem.getUser() : null;
        OffboardingTask saved = taskRepository.save(OffboardingTask.builder()
                .company(c.getCompany())
                .offboardingCase(c)
                .category(req.getCategory())
                .title(req.getTitle().trim())
                .description(req.getDescription())
                .mandatory(req.isMandatory())
                .approvalRequired(req.isApprovalRequired())
                .assignedDepartment(req.getAssignedDepartment() != null ? req.getAssignedDepartment() : OffboardingDepartment.HR)
                .assignedToUser(assignee)
                .assignedToMembership(assigneeMem)
                .dueDate(req.getDueDate())
                .status(OffboardingTaskStatus.PENDING)
                .build());
        refreshCaseProgressStatus(c);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_TASK_CREATED", "OFFBOARDING_TASK", saved.getId().toString(),
                "Added custom off-boarding task '" + saved.getTitle() + "'", null);
        return toTaskDto(saved);
    }

    @Transactional
    public OffboardingTaskDto updateTask(UUID taskId, UpdateOffboardingTaskRequest req, UserPrincipal actor, boolean canManageAll) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingTask task = taskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding task not found"));
        boolean isOwner = task.getAssignedToUser() != null && task.getAssignedToUser().getId().equals(actor.getId());
        boolean isEmployee = task.getOffboardingCase().getEmployeeUser().getId().equals(actor.getId());
        if (!canManageAll && !isOwner && !isEmployee) {
            throw ApiException.forbidden("You are not authorized to update this off-boarding task");
        }

        if (canManageAll) {
            if (req.getAssignedToUserId() != null) {
                CompanyMembership assigneeMem = requireActiveCompanyMember(req.getAssignedToUserId(), companyId, "Task assignee");
                task.setAssignedToUser(assigneeMem.getUser());
                task.setAssignedToMembership(assigneeMem);
            }
            if (req.getAssignedDepartment() != null) task.setAssignedDepartment(req.getAssignedDepartment());
            if (req.getDueDate() != null) task.setDueDate(req.getDueDate());
            if (req.getMandatory() != null) task.setMandatory(req.getMandatory());
            if (req.getApprovalRequired() != null) task.setApprovalRequired(req.getApprovalRequired());
        }

        if (req.getRemarks() != null) task.setRemarks(req.getRemarks());
        if (req.getSupportingDocumentName() != null) task.setSupportingDocumentName(req.getSupportingDocumentName());
        if (req.getSupportingDocumentUrl() != null) task.setSupportingDocumentUrl(req.getSupportingDocumentUrl());

        if (req.getStatus() != null) {
            OffboardingTaskStatus next = req.getStatus();
            if (next == OffboardingTaskStatus.APPROVED && !canManageAll) {
                throw ApiException.forbidden("Use the approval action to approve this task");
            }
            if (next == OffboardingTaskStatus.COMPLETED && task.isApprovalRequired() && !canManageAll) {
                next = OffboardingTaskStatus.SUBMITTED;
            }
            task.setStatus(next);
            if (next == OffboardingTaskStatus.COMPLETED || next == OffboardingTaskStatus.SUBMITTED) {
                task.setCompletedBy(userRepository.findById(actor.getId()).orElse(null));
                task.setCompletedAt(Instant.now());
                task.setRejectedReason(null);
            }
        }

        OffboardingTask saved = taskRepository.save(task);
        refreshCaseProgressStatus(saved.getOffboardingCase());
        return toTaskDto(saved);
    }

    @Transactional
    public OffboardingTaskDto approveOrRejectTask(UUID taskId, ApproveOffboardingTaskRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingTask task = taskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding task not found"));
        User approver = userRepository.findById(actor.getId()).orElse(null);
        if (req.isApproved()) {
            task.setStatus(OffboardingTaskStatus.APPROVED);
            task.setApprovedBy(approver);
            task.setApprovedAt(Instant.now());
            task.setApprovalNotes(req.getNotes());
            task.setRejectedReason(null);
            if (task.getCompletedAt() == null) {
                task.setCompletedBy(approver);
                task.setCompletedAt(Instant.now());
            }
        } else {
            if (req.getNotes() == null || req.getNotes().isBlank()) {
                throw ApiException.badRequest("Rejection reason is required");
            }
            task.setStatus(OffboardingTaskStatus.REJECTED);
            task.setRejectedReason(req.getNotes().trim());
            task.setApprovedBy(null);
            task.setApprovedAt(null);
        }
        OffboardingTask saved = taskRepository.save(task);
        refreshCaseProgressStatus(saved.getOffboardingCase());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                req.isApproved() ? "OFFBOARDING_TASK_APPROVED" : "OFFBOARDING_TASK_REJECTED",
                "OFFBOARDING_TASK", saved.getId().toString(),
                (req.isApproved() ? "Approved" : "Rejected") + " off-boarding task '" + saved.getTitle() + "'", null);
        return toTaskDto(saved);
    }

    // -------------------------------------------------------------------------
    // Asset Return, Inspection & Recovery Workflow
    // -------------------------------------------------------------------------
    @Transactional
    public OffboardingAssetReturnDto submitEmployeeAssetHandover(
            UUID assetReturnId,
            SubmitEmployeeAssetHandoverRequest req,
            MultipartFile evidence,
            UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingAssetReturn ar = assetReturnRepository.findByIdAndCompanyIdForUpdate(assetReturnId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding asset return record not found"));
        OffboardingCase obCase = ar.getOffboardingCase();
        if (obCase.getStatus() == OffboardingStatus.COMPLETED || obCase.getStatus() == OffboardingStatus.CANCELLED) {
            throw ApiException.badRequest("Cannot update asset return for a completed or cancelled off-boarding case");
        }
        if (!obCase.getEmployeeUser().getId().equals(actor.getId())) {
            throw ApiException.forbidden("Only the off-boarding employee can submit handover for their allocated asset");
        }
        if (ar.getReturnStatus() == AssetReturnStatus.RETURNED
                || ar.getReturnStatus() == AssetReturnStatus.DAMAGED
                || ar.getReturnStatus() == AssetReturnStatus.LOST) {
            throw ApiException.conflict("Asset " + ar.getAsset().getAssetCode() + " already has a final disposition: " + ar.getReturnStatus());
        }

        AssetAllocation alloc = ar.getAllocation();
        if (alloc.getStatus() == AllocationStatus.ACTIVE || alloc.getStatus() == AllocationStatus.RESERVED) {
            alloc.setStatus(AllocationStatus.RETURN_REQUESTED);
            alloc.setReturnRequestedAt(Instant.now());
            alloc.setReturnRequestedBy(actor.getId());
            alloc.setReturnRequestNotes(req != null ? req.getNotes() : null);
            assetAllocationRepository.save(alloc);
        }

        ar.setReturnStatus(AssetReturnStatus.AWAITING_INSPECTION);
        ar.setInspectionStatus(AssetInspectionStatus.PENDING);
        ar.setReturnDate(LocalDate.now());
        ar.setEmployeeHandoverNotes(req != null && req.getNotes() != null ? req.getNotes().trim() : null);
        ar.setEmployeeSubmittedAt(Instant.now());
        attachEvidenceIfPresent(ar, evidence);

        if (obCase.getAssetClearanceStatus() == AssetClearanceStatus.PENDING) {
            obCase.setAssetClearanceStatus(AssetClearanceStatus.IN_PROGRESS);
            caseRepository.save(obCase);
        }

        OffboardingAssetReturn saved = assetReturnRepository.save(ar);
        refreshCaseProgressStatus(obCase);
        notificationService.notifyRoles(obCase.getCompany(), obCase, Set.of("IT_ADMIN", "HR_MANAGER"),
                "ASSET_AWAITING_INSPECTION",
                "Asset Handed Over for Inspection",
                obCase.getEmployeeName() + " submitted return for " + ar.getAsset().getName() + " (" + ar.getAsset().getAssetCode() + "). Inspection required.");
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_ASSET_HANDOVER_SUBMITTED", "OFFBOARDING_ASSET_RETURN", saved.getId().toString(),
                "Employee submitted asset " + saved.getAsset().getAssetCode() + " for inspection", null);
        return toAssetReturnDto(saved);
    }

    @Transactional
    public OffboardingAssetReturnDto updateAssetReturn(UUID assetReturnId, UpdateAssetReturnRequest req, UserPrincipal actor) {
        return processAssetReturn(assetReturnId, req, null, actor);
    }

    @Transactional
    public OffboardingAssetReturnDto processAssetReturn(
            UUID assetReturnId,
            UpdateAssetReturnRequest req,
            MultipartFile evidence,
            UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingAssetReturn ar = assetReturnRepository.findByIdAndCompanyIdForUpdate(assetReturnId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding asset return record not found"));
        OffboardingCase obCase = caseRepository.findByIdAndCompanyIdForUpdate(ar.getOffboardingCase().getId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));

        if (obCase.getStatus() == OffboardingStatus.COMPLETED || obCase.getStatus() == OffboardingStatus.CANCELLED) {
            throw ApiException.badRequest("Cannot modify asset return on a completed or cancelled off-boarding case");
        }
        if (obCase.getEmployeeUser().getId().equals(actor.getId())) {
            throw ApiException.forbidden("Employees cannot inspect or approve their own asset returns");
        }
        if (ar.getReturnStatus() == AssetReturnStatus.RETURNED
                || ar.getReturnStatus() == AssetReturnStatus.DAMAGED
                || ar.getReturnStatus() == AssetReturnStatus.LOST) {
            throw ApiException.conflict("Asset " + ar.getAsset().getAssetCode()
                    + " has already been processed with final disposition: " + ar.getReturnStatus());
        }

        AssetAllocation alloc = ar.getAllocation();
        Asset asset = assetRepository.findByIdAndCompanyIdForUpdate(ar.getAsset().getId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Asset not found"));
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        LocalDate returnDate = req.getReturnDate() != null ? req.getReturnDate() : LocalDate.now();
        AssetReturnStatus prevStatus = ar.getReturnStatus();

        attachEvidenceIfPresent(ar, evidence);

        if (req.getReturnStatus() == AssetReturnStatus.AWAITING_INSPECTION) {
            if (alloc.getStatus() == AllocationStatus.ACTIVE || alloc.getStatus() == AllocationStatus.RESERVED) {
                alloc.setStatus(AllocationStatus.RETURN_REQUESTED);
                alloc.setReturnRequestedAt(Instant.now());
                alloc.setReturnRequestedBy(actor.getId());
                assetAllocationRepository.save(alloc);
            }
            ar.setReturnStatus(AssetReturnStatus.AWAITING_INSPECTION);
            ar.setInspectionStatus(AssetInspectionStatus.PENDING);
            ar.setReturnDate(returnDate);
            ar.setRemarks(req.getRemarks());
            if (obCase.getAssetClearanceStatus() == AssetClearanceStatus.PENDING) {
                obCase.setAssetClearanceStatus(AssetClearanceStatus.IN_PROGRESS);
                caseRepository.save(obCase);
            }
        } else if (req.getReturnStatus() == AssetReturnStatus.RETURNED) {
            AssetCondition cond = req.getInspectedCondition() != null ? req.getInspectedCondition() : AssetCondition.GOOD;
            if (cond == AssetCondition.DAMAGED) {
                throw ApiException.badRequest("Cannot mark asset as Returned in Good Condition with DAMAGED condition; select DAMAGED instead");
            }
            if (alloc.getStatus() == AllocationStatus.ACTIVE
                    || alloc.getStatus() == AllocationStatus.RESERVED
                    || alloc.getStatus() == AllocationStatus.RETURN_REQUESTED) {
                ReturnAssetRequest r = new ReturnAssetRequest();
                r.setConditionAtReturn(cond);
                r.setReturnDate(returnDate);
                r.setReturnNotes(req.getRemarks());
                r.setRequiresMaintenance(false);
                assetService.returnAsset(alloc.getId(), r, actor);
            }
            ar.setReturnStatus(AssetReturnStatus.RETURNED);
            ar.setInspectionStatus(AssetInspectionStatus.PASSED);
            ar.setInspectedCondition(cond);
            ar.setInspectionNotes(req.getRemarks());
            ar.setReturnDate(returnDate);
            ar.setConfirmedBy(actorUser);
            ar.setConfirmedAt(Instant.now());
            ar.setInspectedBy(actorUser);
            ar.setInspectedAt(Instant.now());
            ar.setRemarks(req.getRemarks());

            recordInspection(ar, AssetInspectionStatus.PASSED, cond, null, BigDecimal.ZERO, BigDecimal.ZERO, req.getRemarks(), actorUser);
        } else if (req.getReturnStatus() == AssetReturnStatus.DAMAGED) {
            String damageDesc = req.getDamageDescription() != null && !req.getDamageDescription().isBlank()
                    ? req.getDamageDescription().trim()
                    : (req.getRemarks() != null ? req.getRemarks().trim() : "");
            if (damageDesc.isBlank()) {
                throw ApiException.badRequest("Damage description is mandatory when marking an asset as Damaged");
            }
            BigDecimal repairCost = req.getEstimatedRepairCost() != null ? req.getEstimatedRepairCost() : BigDecimal.ZERO;
            BigDecimal recoveryAmt = req.getRecoveryAmount() != null ? req.getRecoveryAmount() : repairCost;
            boolean needsMaintenance = req.getRequiresMaintenance() == null || req.getRequiresMaintenance();

            if (alloc.getStatus() == AllocationStatus.ACTIVE
                    || alloc.getStatus() == AllocationStatus.RESERVED
                    || alloc.getStatus() == AllocationStatus.RETURN_REQUESTED) {
                ReturnAssetRequest r = new ReturnAssetRequest();
                r.setConditionAtReturn(AssetCondition.DAMAGED);
                r.setReturnDate(returnDate);
                r.setReturnNotes(damageDesc);
                r.setRequiresMaintenance(needsMaintenance);
                assetService.returnAsset(alloc.getId(), r, actor);
            }

            ar.setReturnStatus(AssetReturnStatus.DAMAGED);
            ar.setInspectionStatus(AssetInspectionStatus.DAMAGED);
            ar.setInspectedCondition(AssetCondition.DAMAGED);
            ar.setDamageDescription(damageDesc);
            ar.setEstimatedRepairCost(repairCost);
            ar.setInspectionNotes(req.getRemarks());
            ar.setReturnDate(returnDate);
            ar.setConfirmedBy(actorUser);
            ar.setConfirmedAt(Instant.now());
            ar.setInspectedBy(actorUser);
            ar.setInspectedAt(Instant.now());
            ar.setRemarks(req.getRemarks() != null ? req.getRemarks() : damageDesc);

            recordInspection(ar, AssetInspectionStatus.DAMAGED, AssetCondition.DAMAGED, damageDesc, repairCost, recoveryAmt, req.getRemarks(), actorUser);
            createRecoveryChargeInternal(ar, obCase, asset, alloc, RecoveryReason.DAMAGED, damageDesc, repairCost, recoveryAmt, actorUser);

            notificationService.notifyRoles(obCase.getCompany(), obCase, Set.of("HR_MANAGER", "FINANCE_MANAGER"),
                    "ASSET_DAMAGED",
                    "Damaged Asset Reported: " + asset.getName(),
                    obCase.getEmployeeName() + "'s asset " + asset.getName() + " (" + asset.getAssetCode() + ") was marked DAMAGED. Recovery amount: " + recoveryAmt);
            notificationService.notifyUser(obCase.getCompany(), obCase, obCase.getEmployeeUser(),
                    "RECOVERY_GENERATED",
                    "Asset Damage Recovery Assessment",
                    "Asset " + asset.getName() + " (" + asset.getAssetCode() + ") was inspected as damaged. Assessed recovery amount: " + recoveryAmt);
        } else if (req.getReturnStatus() == AssetReturnStatus.LOST) {
            String explanation = req.getDamageDescription() != null && !req.getDamageDescription().isBlank()
                    ? req.getDamageDescription().trim()
                    : (req.getRemarks() != null ? req.getRemarks().trim() : "");
            if (explanation.isBlank()) {
                throw ApiException.badRequest("Explanation and remarks are mandatory when marking an asset as Missing / Lost");
            }
            BigDecimal defaultVal = asset.getPurchaseCost() != null ? asset.getPurchaseCost() : BigDecimal.ZERO;
            BigDecimal recoveryAmt = req.getRecoveryAmount() != null ? req.getRecoveryAmount() : defaultVal;

            if (alloc.getStatus() == AllocationStatus.ACTIVE
                    || alloc.getStatus() == AllocationStatus.RESERVED
                    || alloc.getStatus() == AllocationStatus.RETURN_REQUESTED) {
                alloc.setStatus(AllocationStatus.RETURNED);
                alloc.setActualReturnDate(returnDate);
                alloc.setReturnNotes("Marked MISSING / LOST during off-boarding: " + explanation);
                alloc.setReturnedBy(actorUser);
                assetAllocationRepository.save(alloc);
            }
            asset.setStatus(AssetStatus.MISSING);
            assetRepository.save(asset);
            assetHistoryRepository.save(AssetHistory.builder()
                    .company(asset.getCompany())
                    .asset(asset)
                    .membership(alloc.getMembership())
                    .actorUser(actorUser)
                    .action("ASSET_MISSING_OFFBOARDING")
                    .details("Asset " + asset.getAssetCode() + " marked MISSING / LOST during off-boarding: " + explanation)
                    .build());

            ar.setReturnStatus(AssetReturnStatus.LOST);
            ar.setInspectionStatus(AssetInspectionStatus.MISSING);
            ar.setDamageDescription(explanation);
            ar.setInspectionNotes(req.getRemarks());
            ar.setReturnDate(returnDate);
            ar.setConfirmedBy(actorUser);
            ar.setConfirmedAt(Instant.now());
            ar.setInspectedBy(actorUser);
            ar.setInspectedAt(Instant.now());
            ar.setRemarks(explanation);

            recordInspection(ar, AssetInspectionStatus.MISSING, null, explanation, BigDecimal.ZERO, recoveryAmt, req.getRemarks(), actorUser);
            createRecoveryChargeInternal(ar, obCase, asset, alloc, RecoveryReason.MISSING, explanation, BigDecimal.ZERO, recoveryAmt, actorUser);

            notificationService.notifyRoles(obCase.getCompany(), obCase, Set.of("HR_MANAGER", "FINANCE_MANAGER"),
                    "ASSET_MISSING",
                    "Missing Asset Reported: " + asset.getName(),
                    obCase.getEmployeeName() + "'s asset " + asset.getName() + " (" + asset.getAssetCode() + ") was marked MISSING/LOST. Recovery amount: " + recoveryAmt);
            notificationService.notifyUser(obCase.getCompany(), obCase, obCase.getEmployeeUser(),
                    "RECOVERY_GENERATED",
                    "Missing Asset Liability Generated",
                    "Asset " + asset.getName() + " (" + asset.getAssetCode() + ") was marked missing. Recovery liability: " + recoveryAmt);
        } else {
            ar.setReturnStatus(AssetReturnStatus.PENDING);
            ar.setInspectionStatus(AssetInspectionStatus.PENDING);
            ar.setReturnDate(null);
            ar.setConfirmedBy(null);
            ar.setConfirmedAt(null);
            ar.setRemarks(req.getRemarks());
        }

        if (obCase.getAssetClearanceStatus() == AssetClearanceStatus.PENDING) {
            obCase.setAssetClearanceStatus(AssetClearanceStatus.IN_PROGRESS);
            caseRepository.save(obCase);
        }

        OffboardingAssetReturn saved = assetReturnRepository.save(ar);
        refreshCaseProgressStatus(obCase);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_ASSET_RETURN_UPDATED", "OFFBOARDING_ASSET_RETURN", saved.getId().toString(),
                "Asset " + saved.getAsset().getAssetCode() + " transitioned " + prevStatus + " -> " + saved.getReturnStatus(), null);
        return toAssetReturnDto(saved);
    }

    private void attachEvidenceIfPresent(OffboardingAssetReturn ar, MultipartFile evidence) {
        if (evidence == null || evidence.isEmpty()) return;
        HiringService.validateDocumentFile(evidence);
        try {
            ar.setEvidenceData(evidence.getBytes());
        } catch (IOException e) {
            throw ApiException.badRequest("Failed to read inspection evidence file");
        }
        String name = evidence.getOriginalFilename() != null ? evidence.getOriginalFilename().trim() : "evidence.bin";
        ar.setEvidenceFilename(name);
        ar.setEvidenceContentType(HiringService.resolveContentType(name, evidence.getContentType()));
    }

    private void recordInspection(
            OffboardingAssetReturn ar,
            AssetInspectionStatus result,
            AssetCondition condition,
            String damageDesc,
            BigDecimal repairCost,
            BigDecimal recoveryAmt,
            String notes,
            User actorUser) {
        inspectionRepository.save(OffboardingAssetInspection.builder()
                .company(ar.getCompany())
                .offboardingCase(ar.getOffboardingCase())
                .assetReturn(ar)
                .asset(ar.getAsset())
                .allocation(ar.getAllocation())
                .inspectionResult(result)
                .inspectedCondition(condition)
                .damageDescription(damageDesc)
                .estimatedRepairCost(repairCost != null ? repairCost : BigDecimal.ZERO)
                .recommendedRecoveryAmount(recoveryAmt != null ? recoveryAmt : BigDecimal.ZERO)
                .inspectionNotes(notes)
                .evidenceFilename(ar.getEvidenceFilename())
                .evidenceContentType(ar.getEvidenceContentType())
                .evidenceData(ar.getEvidenceData())
                .inspectedBy(actorUser)
                .inspectedAt(Instant.now())
                .createdBy(actorUser != null ? actorUser.getId() : null)
                .updatedBy(actorUser != null ? actorUser.getId() : null)
                .build());
    }

    private void createRecoveryChargeInternal(
            OffboardingAssetReturn ar,
            OffboardingCase obCase,
            Asset asset,
            AssetAllocation alloc,
            RecoveryReason reason,
            String description,
            BigDecimal repairCost,
            BigDecimal recoveryAmt,
            User actorUser) {
        if (recoveryRepository.existsByAssetReturnId(ar.getId())) {
            throw ApiException.conflict("A recovery charge already exists for asset " + asset.getAssetCode());
        }
        BigDecimal origValue = asset.getPurchaseCost() != null ? asset.getPurchaseCost() : BigDecimal.ZERO;
        BigDecimal finalAmt = recoveryAmt != null ? recoveryAmt : BigDecimal.ZERO;
        OffboardingAssetRecovery rec = recoveryRepository.save(OffboardingAssetRecovery.builder()
                .company(obCase.getCompany())
                .offboardingCase(obCase)
                .assetReturn(ar)
                .asset(asset)
                .allocation(alloc)
                .membership(obCase.getMembership())
                .reason(reason)
                .description(description)
                .originalAssetValue(origValue)
                .estimatedRepairCost(repairCost != null ? repairCost : BigDecimal.ZERO)
                .recoveryAmount(finalAmt)
                .chargeStatus(RecoveryChargeStatus.PENDING_APPROVAL)
                .paymentStatus(RecoveryPaymentStatus.PENDING)
                .createdBy(actorUser != null ? actorUser.getId() : null)
                .updatedBy(actorUser != null ? actorUser.getId() : null)
                .build());
        auditService.log(obCase.getCompany().getId(),
                actorUser != null ? actorUser.getId() : null,
                actorUser != null ? actorUser.getEmail() : "system",
                "OFFBOARDING_RECOVERY_CREATED", "OFFBOARDING_ASSET_RECOVERY", rec.getId().toString(),
                "Generated " + reason + " recovery charge of " + finalAmt + " for asset " + asset.getAssetCode(), null);
    }

    @Transactional
    public OffboardingAssetRecoveryDto createRecoveryCharge(
            UUID assetReturnId,
            BigDecimal recoveryAmount,
            String description,
            UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingAssetReturn ar = assetReturnRepository.findByIdAndCompanyIdForUpdate(assetReturnId, companyId)
                .orElseThrow(() -> ApiException.notFound("Asset return record not found"));
        if (ar.getReturnStatus() != AssetReturnStatus.DAMAGED && ar.getReturnStatus() != AssetReturnStatus.LOST) {
            throw ApiException.badRequest("Recovery charges can only be created for DAMAGED or LOST assets");
        }
        if (recoveryRepository.existsByAssetReturnId(ar.getId())) {
            throw ApiException.conflict("Duplicate recovery charge rejected for asset " + ar.getAsset().getAssetCode());
        }
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        RecoveryReason reason = ar.getReturnStatus() == AssetReturnStatus.LOST ? RecoveryReason.MISSING : RecoveryReason.DAMAGED;
        createRecoveryChargeInternal(ar, ar.getOffboardingCase(), ar.getAsset(), ar.getAllocation(), reason,
                description != null ? description : ar.getDamageDescription(),
                ar.getEstimatedRepairCost(), recoveryAmount, actorUser);
        return toRecoveryDto(recoveryRepository.findByAssetReturnId(ar.getId()).orElseThrow());
    }

    @Transactional
    public OffboardingAssetRecoveryDto approveRecoveryCharge(UUID recoveryId, ApproveRecoveryChargeRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingAssetRecovery rec = recoveryRepository.findByIdAndCompanyIdForUpdate(recoveryId, companyId)
                .orElseThrow(() -> ApiException.notFound("Recovery charge not found"));
        OffboardingCase obCase = rec.getOffboardingCase();
        if (obCase.getEmployeeUser().getId().equals(actor.getId())) {
            throw ApiException.forbidden("Employees cannot approve or alter their own recovery charges");
        }
        if (rec.getChargeStatus() == RecoveryChargeStatus.SETTLED || rec.getChargeStatus() == RecoveryChargeStatus.WAIVED_ADJUSTED) {
            throw ApiException.badRequest("Recovery charge is already settled");
        }

        BigDecimal prevAmt = rec.getRecoveryAmount();
        if (req != null && req.getRecoveryAmount() != null) {
            rec.setRecoveryAmount(req.getRecoveryAmount());
        }
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        rec.setChargeStatus(RecoveryChargeStatus.APPROVED);
        rec.setAmountApprovedBy(actorUser);
        rec.setAmountApprovedAt(Instant.now());
        rec.setApprovalRemarks(req != null ? req.getApprovalRemarks() : null);
        rec.setUpdatedBy(actor.getId());
        OffboardingAssetRecovery saved = recoveryRepository.save(rec);

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_RECOVERY_APPROVED", "OFFBOARDING_ASSET_RECOVERY", saved.getId().toString(),
                "Approved recovery charge for " + saved.getAsset().getAssetCode()
                        + " (prevAmount=" + prevAmt + ", approvedAmount=" + saved.getRecoveryAmount() + ")", null);
        return toRecoveryDto(saved);
    }

    @Transactional
    public OffboardingAssetRecoveryDto settleRecoveryCharge(UUID recoveryId, SettleRecoveryChargeRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingAssetRecovery rec = recoveryRepository.findByIdAndCompanyIdForUpdate(recoveryId, companyId)
                .orElseThrow(() -> ApiException.notFound("Recovery charge not found"));
        OffboardingCase obCase = rec.getOffboardingCase();
        if (obCase.getEmployeeUser().getId().equals(actor.getId())) {
            throw ApiException.forbidden("Employees cannot settle or alter their own recovery charges");
        }
        if (rec.getChargeStatus() == RecoveryChargeStatus.SETTLED || rec.getChargeStatus() == RecoveryChargeStatus.WAIVED_ADJUSTED) {
            throw ApiException.conflict("Recovery charge is already settled");
        }
        if (rec.getChargeStatus() != RecoveryChargeStatus.APPROVED) {
            throw ApiException.badRequest("Recovery charge must be approved by HR/Finance before settlement");
        }

        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        LocalDate recDate = req.getRecoveryDate() != null ? req.getRecoveryDate() : LocalDate.now();
        UUID payrollRecordId = null;
        UUID payrollAdjustmentId = null;
        String ref = req.getSettlementReference();

        if (req.getRecoveryMethod() == RecoveryMethod.SALARY_DEDUCTION) {
            if (req.getPayrollRecordId() == null) {
                throw ApiException.badRequest("A payroll record must be selected to authorize salary deduction");
            }
            WfPayrollRecord payrollRecord = payrollRecordRepository.findByIdAndCompanyId(req.getPayrollRecordId(), companyId)
                    .orElseThrow(() -> ApiException.notFound("Payroll record not found"));
            if (!payrollRecord.getMembership().getId().equals(rec.getMembership().getId())) {
                throw ApiException.badRequest("Selected payroll record does not belong to this employee");
            }
            WfPayrollAdjustment adj = payrollAdjustmentRepository.save(WfPayrollAdjustment.builder()
                    .company(obCase.getCompany())
                    .payrollRecord(payrollRecord)
                    .adjustmentType(AdjustmentType.DEDUCTION)
                    .amount(rec.getRecoveryAmount())
                    .reason("Off-boarding Asset Recovery (" + rec.getAsset().getAssetCode() + " - " + rec.getReason() + ")"
                            + (req.getNotes() != null && !req.getNotes().isBlank() ? ": " + req.getNotes().trim() : ""))
                    .createdBy(actorUser)
                    .build());
            payrollRecord.setAdjustmentsTotal(payrollRecord.getAdjustmentsTotal().subtract(rec.getRecoveryAmount()));
            payrollRecord.setNetSalary(payrollRecord.getNetSalary().subtract(rec.getRecoveryAmount()));
            payrollRecordRepository.save(payrollRecord);

            payrollRecordId = payrollRecord.getId();
            payrollAdjustmentId = adj.getId();
            if (ref == null || ref.isBlank()) {
                ref = "PAYROLL-ADJ-" + adj.getId().toString().substring(0, 8).toUpperCase(Locale.ROOT);
            }
            rec.setChargeStatus(RecoveryChargeStatus.SETTLED);
            rec.setPaymentStatus(RecoveryPaymentStatus.DEDUCTION_AUTHORIZED);
        } else if (req.getRecoveryMethod() == RecoveryMethod.DIRECT_PAYMENT) {
            if (ref == null || ref.isBlank()) {
                throw ApiException.badRequest("Payment transaction reference is required for Direct Payment settlement");
            }
            rec.setChargeStatus(RecoveryChargeStatus.SETTLED);
            rec.setPaymentStatus(RecoveryPaymentStatus.PAID);
        } else if (req.getRecoveryMethod() == RecoveryMethod.HR_ADJUSTMENT) {
            if (req.getNotes() == null || req.getNotes().isBlank()) {
                throw ApiException.badRequest("Justification notes are required for HR-approved recovery adjustment");
            }
            if (ref == null || ref.isBlank()) {
                ref = "HR-ADJ-" + rec.getId().toString().substring(0, 8).toUpperCase(Locale.ROOT);
            }
            rec.setChargeStatus(RecoveryChargeStatus.WAIVED_ADJUSTED);
            rec.setPaymentStatus(RecoveryPaymentStatus.ADJUSTED);
        }

        rec.setRecoveryMethod(req.getRecoveryMethod());
        rec.setSettledBy(actorUser);
        rec.setSettledAt(Instant.now());
        rec.setRecoveryDate(recDate);
        rec.setSettlementReference(ref);
        rec.setPayrollRecordId(payrollRecordId);
        rec.setPayrollAdjustmentId(payrollAdjustmentId);
        rec.setUpdatedBy(actor.getId());
        OffboardingAssetRecovery saved = recoveryRepository.save(rec);

        recoveryTransactionRepository.save(OffboardingRecoveryTransaction.builder()
                .company(obCase.getCompany())
                .recovery(saved)
                .recoveryMethod(req.getRecoveryMethod())
                .amount(saved.getRecoveryAmount())
                .transactionReference(ref)
                .payrollRecordId(payrollRecordId)
                .payrollAdjustmentId(payrollAdjustmentId)
                .notes(req.getNotes())
                .recordedBy(actorUser)
                .recordedAt(Instant.now())
                .build());

        refreshCaseProgressStatus(obCase);
        notificationService.notifyRoles(obCase.getCompany(), obCase, Set.of("HR_MANAGER", "IT_ADMIN"),
                "RECOVERY_SETTLED",
                "Asset Recovery Settled: " + saved.getAsset().getName(),
                "Recovery charge of " + saved.getRecoveryAmount() + " for " + obCase.getEmployeeName()
                        + " (" + saved.getAsset().getAssetCode() + ") settled via " + req.getRecoveryMethod() + " (Ref: " + ref + ").");

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_RECOVERY_SETTLED", "OFFBOARDING_ASSET_RECOVERY", saved.getId().toString(),
                "Settled recovery for " + saved.getAsset().getAssetCode() + " via " + req.getRecoveryMethod() + " (ref=" + ref + ")", null);
        return toRecoveryDto(saved);
    }

    @Transactional
    public OffboardingCaseDto approveAssetClearance(UUID caseId, ApproveAssetClearanceRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyIdForUpdate(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        if (c.getEmployeeUser().getId().equals(actor.getId())) {
            throw ApiException.forbidden("Employees cannot approve their own asset clearance");
        }
        if (c.getStatus() == OffboardingStatus.COMPLETED || c.getStatus() == OffboardingStatus.CANCELLED) {
            throw ApiException.badRequest("Cannot modify asset clearance on a completed or cancelled case");
        }

        List<OffboardingAssetReturn> assets = assetReturnRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(caseId);
        List<OffboardingAssetRecovery> recoveries = recoveryRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(caseId);
        List<String> blockers = new ArrayList<>();
        for (OffboardingAssetReturn ar : assets) {
            if (ar.getReturnStatus() == AssetReturnStatus.PENDING) {
                blockers.add(ar.getAsset().getName() + " (pending return)");
            } else if (ar.getReturnStatus() == AssetReturnStatus.AWAITING_INSPECTION) {
                blockers.add(ar.getAsset().getName() + " (awaiting inspection)");
            }
        }
        for (OffboardingAssetRecovery rec : recoveries) {
            if (rec.getChargeStatus() == RecoveryChargeStatus.PENDING_APPROVAL) {
                blockers.add(rec.getAsset().getName() + " (recovery approval pending)");
            } else if (rec.getChargeStatus() == RecoveryChargeStatus.APPROVED) {
                blockers.add(rec.getAsset().getName() + " (recovery payment pending)");
            }
        }
        if (!blockers.isEmpty()) {
            throw ApiException.badRequest("Asset clearance cannot be approved. Pending items: " + String.join(", ", blockers));
        }

        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        c.setAssetClearanceStatus(AssetClearanceStatus.CLEARED);
        c.setAssetClearanceApprovedBy(actorUser);
        c.setAssetClearanceApprovedAt(Instant.now());
        c.setAssetClearanceRemarks(req != null ? req.getRemarks() : null);
        OffboardingCase saved = caseRepository.save(c);
        refreshCaseProgressStatus(saved);

        notificationService.notifyRoles(saved.getCompany(), saved, Set.of("HR_MANAGER"),
                "ASSET_CLEARANCE_COMPLETED",
                "Asset Clearance Approved: " + saved.getEmployeeName(),
                "All allocated assets and recovery charges have been cleared for " + saved.getEmployeeName() + ".");
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_ASSET_CLEARANCE_APPROVED", "OFFBOARDING_CASE", saved.getId().toString(),
                "Approved final asset clearance for " + saved.getEmployeeName(), null);
        return toCaseDto(saved, true);
    }

    @Transactional(readOnly = true)
    public AssetClearanceDashboardDto getAssetClearanceDashboard(
            AssetReturnStatus returnStatus,
            AssetCondition condition,
            AssetClearanceStatus clearanceStatus,
            String search) {
        UUID companyId = TenantContext.requireCompanyId();
        List<OffboardingAssetReturn> allReturns = assetReturnRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        List<OffboardingAssetRecovery> allRecoveries = recoveryRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        Map<UUID, OffboardingAssetRecovery> recoveryByReturnId = allRecoveries.stream()
                .collect(Collectors.toMap(r -> r.getAssetReturn().getId(), r -> r, (a, b) -> a));

        long totalAllocated = allReturns.size();
        long returned = allReturns.stream().filter(r -> r.getReturnStatus() == AssetReturnStatus.RETURNED).count();
        long pending = allReturns.stream().filter(r -> r.getReturnStatus() == AssetReturnStatus.PENDING).count();
        long awaitingInsp = allReturns.stream().filter(r -> r.getReturnStatus() == AssetReturnStatus.AWAITING_INSPECTION).count();
        long damaged = allReturns.stream().filter(r -> r.getReturnStatus() == AssetReturnStatus.DAMAGED).count();
        long missing = allReturns.stream().filter(r -> r.getReturnStatus() == AssetReturnStatus.LOST).count();
        long pendingRec = allRecoveries.stream().filter(r ->
                r.getChargeStatus() == RecoveryChargeStatus.PENDING_APPROVAL || r.getChargeStatus() == RecoveryChargeStatus.APPROVED).count();
        long settledRec = allRecoveries.stream().filter(r ->
                r.getChargeStatus() == RecoveryChargeStatus.SETTLED || r.getChargeStatus() == RecoveryChargeStatus.WAIVED_ADJUSTED).count();

        String q = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        List<AssetClearanceItemDto> items = allReturns.stream()
                .filter(r -> returnStatus == null || r.getReturnStatus() == returnStatus)
                .filter(r -> condition == null || r.getInspectedCondition() == condition || r.getAsset().getCondition() == condition)
                .filter(r -> clearanceStatus == null || r.getOffboardingCase().getAssetClearanceStatus() == clearanceStatus)
                .filter(r -> q.isEmpty()
                        || r.getOffboardingCase().getEmployeeName().toLowerCase(Locale.ROOT).contains(q)
                        || r.getAsset().getName().toLowerCase(Locale.ROOT).contains(q)
                        || r.getAsset().getAssetCode().toLowerCase(Locale.ROOT).contains(q))
                .map(r -> {
                    OffboardingCase oc = r.getOffboardingCase();
                    Asset a = r.getAsset();
                    OffboardingAssetRecovery rec = recoveryByReturnId.get(r.getId());
                    return AssetClearanceItemDto.builder()
                            .assetReturnId(r.getId())
                            .offboardingCaseId(oc.getId())
                            .employeeName(oc.getEmployeeName())
                            .employeeIdCode(oc.getEmployeeIdCode())
                            .departmentName(oc.getDepartmentName())
                            .caseStatus(oc.getStatus())
                            .caseClearanceStatus(oc.getAssetClearanceStatus())
                            .assetId(a.getId())
                            .assetCode(a.getAssetCode())
                            .assetName(a.getName())
                            .category(a.getCategory())
                            .serialNumber(a.getSerialNumber())
                            .allocationDate(r.getAllocation().getAllocationDate())
                            .conditionAtAllocation(r.getConditionAtAllocation() != null ? r.getConditionAtAllocation() : r.getAllocation().getConditionAtAllocation())
                            .currentAssetStatus(a.getStatus())
                            .returnStatus(r.getReturnStatus())
                            .inspectionStatus(r.getInspectionStatus())
                            .estimatedAssetValue(a.getPurchaseCost())
                            .recoveryAmount(rec != null ? rec.getRecoveryAmount() : BigDecimal.ZERO)
                            .recoveryChargeStatus(rec != null ? rec.getChargeStatus() : null)
                            .build();
                })
                .toList();

        AssetClearanceStatus overall = (pending == 0 && awaitingInsp == 0 && pendingRec == 0)
                ? AssetClearanceStatus.CLEARED
                : (returned > 0 || damaged > 0 || missing > 0 || awaitingInsp > 0
                ? AssetClearanceStatus.IN_PROGRESS
                : AssetClearanceStatus.PENDING);

        return AssetClearanceDashboardDto.builder()
                .totalAllocatedAssets(totalAllocated)
                .returnedAssets(returned)
                .pendingReturns(pending)
                .awaitingInspectionAssets(awaitingInsp)
                .damagedAssets(damaged)
                .missingAssets(missing)
                .pendingRecoveryCharges(pendingRec)
                .settledRecoveryCharges(settledRec)
                .overallStatus(overall)
                .items(items)
                .build();
    }

    @Transactional(readOnly = true)
    public HiringService.ResumeFilePayload downloadAssetReturnEvidence(UUID assetReturnId) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingAssetReturn ar = assetReturnRepository.findByIdAndCompanyId(assetReturnId, companyId)
                .orElseThrow(() -> ApiException.notFound("Asset return record not found"));
        if (ar.getEvidenceData() == null || ar.getEvidenceData().length == 0) {
            throw ApiException.notFound("No inspection evidence uploaded for this asset return");
        }
        return new HiringService.ResumeFilePayload(
                ar.getEvidenceData(),
                ar.getEvidenceFilename() != null ? ar.getEvidenceFilename() : "evidence.bin",
                ar.getEvidenceContentType() != null ? ar.getEvidenceContentType() : "application/octet-stream"
        );
    }

    @Transactional(readOnly = true)
    public List<PayrollRecordOptionDto> listEmployeePayrollOptions(UUID caseId) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        return payrollRecordRepository.findAllByCompanyIdAndMembershipIdOrderByCreatedAtDesc(companyId, c.getMembership().getId())
                .stream()
                .map(pr -> PayrollRecordOptionDto.builder()
                        .id(pr.getId())
                        .periodLabel(pr.getPeriod().getName() + " (" + pr.getPeriod().getStartDate() + " - " + pr.getPeriod().getEndDate() + ")")
                        .status(pr.getStatus().name())
                        .netSalary(pr.getNetSalary())
                        .build())
                .toList();
    }

    @Transactional(readOnly = true)
    public List<OffboardingNotificationDto> listMyNotifications(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        return notificationRepository.findTop50ByCompanyIdAndRecipientUserIdOrderByCreatedAtDesc(companyId, actor.getId())
                .stream()
                .map(n -> OffboardingNotificationDto.builder()
                        .id(n.getId())
                        .offboardingCaseId(n.getOffboardingCase() != null ? n.getOffboardingCase().getId() : null)
                        .title(n.getTitle())
                        .message(n.getMessage())
                        .notificationType(n.getNotificationType())
                        .read(n.isRead())
                        .readAt(n.getReadAt())
                        .createdAt(n.getCreatedAt())
                        .build())
                .toList();
    }

    @Transactional
    public void markNotificationRead(UUID notificationId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingNotification n = notificationRepository.findByIdAndCompanyIdAndRecipientUserId(notificationId, companyId, actor.getId())
                .orElseThrow(() -> ApiException.notFound("Notification not found"));
        n.setRead(true);
        n.setReadAt(Instant.now());
        notificationRepository.save(n);
    }

    // -------------------------------------------------------------------------
    // Configurable Checklist Template CRUD
    // -------------------------------------------------------------------------
    @Transactional
    public List<ChecklistTemplateItemDto> listChecklistTemplates() {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        ensureDefaultChecklistSeeded(company);
        return templateRepository.findAllByCompanyIdOrderByCategoryAscSortOrderAscCreatedAtAsc(companyId).stream()
                .map(this::toTemplateDto)
                .toList();
    }

    @Transactional
    public ChecklistTemplateItemDto createChecklistTemplate(SaveChecklistTemplateItemRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        User assignee = req.getDefaultAssigneeUserId() != null
                ? requireActiveCompanyMember(req.getDefaultAssigneeUserId(), companyId, "Default assignee").getUser() : null;
        OffboardingChecklistTemplate saved = templateRepository.save(OffboardingChecklistTemplate.builder()
                .company(company)
                .category(req.getCategory())
                .title(req.getTitle().trim())
                .description(req.getDescription())
                .mandatory(req.isMandatory())
                .approvalRequired(req.isApprovalRequired())
                .assignedDepartment(req.getAssignedDepartment() != null ? req.getAssignedDepartment() : OffboardingDepartment.HR)
                .defaultAssigneeUser(assignee)
                .dueDaysBeforeLwd(req.getDueDaysBeforeLwd())
                .sortOrder(req.getSortOrder())
                .enabled(req.isEnabled())
                .build());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_TEMPLATE_CREATED", "OFFBOARDING_TEMPLATE", saved.getId().toString(),
                "Created checklist template item '" + saved.getTitle() + "'", null);
        return toTemplateDto(saved);
    }

    @Transactional
    public ChecklistTemplateItemDto updateChecklistTemplate(UUID itemId, SaveChecklistTemplateItemRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingChecklistTemplate item = templateRepository.findByIdAndCompanyId(itemId, companyId)
                .orElseThrow(() -> ApiException.notFound("Checklist template item not found"));
        item.setCategory(req.getCategory());
        item.setTitle(req.getTitle().trim());
        item.setDescription(req.getDescription());
        item.setMandatory(req.isMandatory());
        item.setApprovalRequired(req.isApprovalRequired());
        item.setAssignedDepartment(req.getAssignedDepartment() != null ? req.getAssignedDepartment() : OffboardingDepartment.HR);
        item.setDefaultAssigneeUser(req.getDefaultAssigneeUserId() != null
                ? requireActiveCompanyMember(req.getDefaultAssigneeUserId(), companyId, "Default assignee").getUser() : null);
        item.setDueDaysBeforeLwd(req.getDueDaysBeforeLwd());
        item.setSortOrder(req.getSortOrder());
        item.setEnabled(req.isEnabled());
        OffboardingChecklistTemplate saved = templateRepository.save(item);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_TEMPLATE_UPDATED", "OFFBOARDING_TEMPLATE", saved.getId().toString(),
                "Updated checklist template item '" + saved.getTitle() + "'", null);
        return toTemplateDto(saved);
    }

    @Transactional
    public void deleteChecklistTemplate(UUID itemId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingChecklistTemplate item = templateRepository.findByIdAndCompanyId(itemId, companyId)
                .orElseThrow(() -> ApiException.notFound("Checklist template item not found"));
        String title = item.getTitle();
        templateRepository.delete(item);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_TEMPLATE_DELETED", "OFFBOARDING_TEMPLATE", itemId.toString(),
                "Deleted checklist template item '" + title + "'", null);
    }

    // -------------------------------------------------------------------------
    // Notice Period Management
    // -------------------------------------------------------------------------
    @Transactional
    public OffboardingCaseDto adjustNoticePeriod(UUID caseId, NoticePeriodAdjustmentRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyIdForUpdate(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        if (c.getStatus() == OffboardingStatus.COMPLETED || c.getStatus() == OffboardingStatus.CANCELLED) {
            throw ApiException.badRequest("Cannot adjust notice period on a completed or cancelled case");
        }

        String action = req.getAction() != null ? req.getAction().trim().toUpperCase(Locale.ROOT) : "EXTEND_LWD";
        LocalDate prevLwd = c.getApprovedLastWorkingDay() != null ? c.getApprovedLastWorkingDay() : c.getProposedLastWorkingDay();

        switch (action) {
            case "APPROVE_EARLY_RELEASE" -> {
                LocalDate newLwd = req.getNewLastWorkingDay() != null ? req.getNewLastWorkingDay() : LocalDate.now();
                c.setEarlyReleaseRequested(true);
                c.setEarlyReleaseApproved(true);
                c.setApprovedLastWorkingDay(newLwd);
                c.setProposedLastWorkingDay(newLwd);
            }
            case "WAIVE_NOTICE" -> {
                c.setNoticeWaived(true);
                c.setNoticeWaiverReason(req.getReason().trim());
                if (req.getNewLastWorkingDay() != null) {
                    c.setApprovedLastWorkingDay(req.getNewLastWorkingDay());
                    c.setProposedLastWorkingDay(req.getNewLastWorkingDay());
                }
            }
            case "RECORD_BUYOUT" -> {
                BigDecimal buyout = req.getBuyoutAmount() != null ? req.getBuyoutAmount() : BigDecimal.ZERO;
                c.setNoticeBuyoutAmount(buyout);
                c.setNoticePeriodNotes(req.getReason().trim());
                finalSettlementRepository.findByOffboardingCaseId(caseId).ifPresent(fs -> {
                    fs.setNoticePeriodRecovery(buyout);
                    recomputeSettlementNet(fs);
                    finalSettlementRepository.save(fs);
                });
            }
            default -> {
                if (req.getNewLastWorkingDay() == null) {
                    throw ApiException.badRequest("New last working day is required");
                }
                c.setApprovedLastWorkingDay(req.getNewLastWorkingDay());
                c.setProposedLastWorkingDay(req.getNewLastWorkingDay());
                c.setNoticePeriodNotes(req.getReason().trim());
            }
        }

        OffboardingCase saved = caseRepository.save(c);
        notificationService.notifyUser(saved.getCompany(), saved, saved.getEmployeeUser(),
                "NOTICE_PERIOD_UPDATED",
                "Notice Period / Last Working Day Updated",
                "HR updated your notice period (" + action + "). Approved LWD: " + saved.getApprovedLastWorkingDay() + ". Reason: " + req.getReason().trim());
        if (saved.getReportingManager() != null) {
            notificationService.notifyUser(saved.getCompany(), saved, saved.getReportingManager(),
                    "NOTICE_PERIOD_UPDATED",
                    "Team Member LWD Updated: " + saved.getEmployeeName(),
                    saved.getEmployeeName() + "'s approved LWD updated from " + prevLwd + " to " + saved.getApprovedLastWorkingDay() + ".");
        }
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_NOTICE_ADJUSTED", "OFFBOARDING_CASE", saved.getId().toString(),
                "Notice adjustment " + action + " (prevLwd=" + prevLwd + ", newLwd=" + saved.getApprovedLastWorkingDay() + "): " + req.getReason().trim(), null);
        return toCaseDto(saved, true);
    }

    // -------------------------------------------------------------------------
    // Exit Interview Management
    // -------------------------------------------------------------------------
    @Transactional
    public ExitInterviewDto saveExitInterview(UUID caseId, SaveExitInterviewRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        OffboardingExitInterview ei = exitInterviewRepository.findByOffboardingCaseId(caseId)
                .orElseGet(() -> OffboardingExitInterview.builder()
                        .company(c.getCompany())
                        .offboardingCase(c)
                        .createdBy(actor.getId())
                        .build());

        if (req.getScheduledAt() != null) ei.setScheduledAt(req.getScheduledAt());
        if (req.getConductedAt() != null) ei.setConductedAt(req.getConductedAt());
        if (req.getInterviewerUserId() != null) {
            User interviewer = requireActiveCompanyMember(req.getInterviewerUserId(), companyId, "Interviewer").getUser();
            ei.setInterviewerUser(interviewer);
            ei.setInterviewerName(interviewer.getFullName());
        } else if (ei.getInterviewerUser() == null) {
            User actorUser = userRepository.findById(actor.getId()).orElse(null);
            ei.setInterviewerUser(actorUser);
            ei.setInterviewerName(actorUser != null ? actorUser.getFullName() : null);
        }
        if (req.getReasonForLeaving() != null) ei.setReasonForLeaving(req.getReasonForLeaving());
        if (req.getSatisfactionRating() != null) ei.setSatisfactionRating(req.getSatisfactionRating());
        if (req.getWouldRecommend() != null) ei.setWouldRecommend(req.getWouldRecommend());
        if (req.getEmployeeFeedback() != null) ei.setEmployeeFeedback(req.getEmployeeFeedback());
        if (req.getConfidentialHrComments() != null) ei.setConfidentialHrComments(req.getConfidentialHrComments());
        if (req.getStatus() != null) {
            ei.setStatus(req.getStatus());
            if (req.getStatus() == ExitInterviewStatus.COMPLETED && ei.getConductedAt() == null) {
                ei.setConductedAt(Instant.now());
            }
        }
        ei.setUpdatedBy(actor.getId());
        OffboardingExitInterview saved = exitInterviewRepository.save(ei);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_EXIT_INTERVIEW_SAVED", "OFFBOARDING_EXIT_INTERVIEW", saved.getId().toString(),
                "Saved exit interview for " + c.getEmployeeName() + " (status=" + saved.getStatus() + ")", null);
        return toExitInterviewDto(saved, true);
    }

    // -------------------------------------------------------------------------
    // Final Settlement & Payroll Integration
    // -------------------------------------------------------------------------
    @Transactional
    public FinalSettlementDto saveFinalSettlement(UUID caseId, SaveFinalSettlementRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        OffboardingFinalSettlement fs = finalSettlementRepository.findByOffboardingCaseId(caseId)
                .orElseGet(() -> OffboardingFinalSettlement.builder()
                        .company(c.getCompany())
                        .offboardingCase(c)
                        .membership(c.getMembership())
                        .createdBy(actor.getId())
                        .build());

        if (fs.getStatus() == FinalSettlementStatus.PAID) {
            throw ApiException.badRequest("Final settlement is already paid and locked");
        }

        if (req.getPayrollRecordId() != null) {
            WfPayrollRecord pr = payrollRecordRepository.findByIdAndCompanyId(req.getPayrollRecordId(), companyId)
                    .orElseThrow(() -> ApiException.notFound("Payroll record not found"));
            if (!pr.getMembership().getId().equals(c.getMembership().getId())) {
                throw ApiException.badRequest("Payroll record does not belong to this employee");
            }
            fs.setPayrollRecordId(pr.getId());
            if (req.getOutstandingSalary() == null) {
                fs.setOutstandingSalary(pr.getNetSalary());
            }
        }

        if (req.getOutstandingSalary() != null) fs.setOutstandingSalary(req.getOutstandingSalary());
        if (req.getUnpaidSalary() != null) fs.setUnpaidSalary(req.getUnpaidSalary());
        if (req.getLeaveEncashment() != null) fs.setLeaveEncashment(req.getLeaveEncashment());
        if (req.getApprovedReimbursements() != null) fs.setApprovedReimbursements(req.getApprovedReimbursements());
        if (req.getNoticePeriodRecovery() != null) fs.setNoticePeriodRecovery(req.getNoticePeriodRecovery());
        else fs.setNoticePeriodRecovery(c.getNoticeBuyoutAmount());
        if (req.getOtherRecoveries() != null) fs.setOtherRecoveries(req.getOtherRecoveries());
        if (req.getApplicableDeductions() != null) fs.setApplicableDeductions(req.getApplicableDeductions());
        if (req.getRemarks() != null) fs.setRemarks(req.getRemarks());

        syncSettlementAssetRecoveries(fs, caseId);
        recomputeSettlementNet(fs);
        if (req.isSubmitForApproval()) {
            fs.setStatus(FinalSettlementStatus.PENDING_APPROVAL);
        }
        fs.setUpdatedBy(actor.getId());
        OffboardingFinalSettlement saved = finalSettlementRepository.save(fs);
        refreshCaseProgressStatus(c);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_FINAL_SETTLEMENT_UPDATED", "OFFBOARDING_FINAL_SETTLEMENT", saved.getId().toString(),
                "Updated final settlement for " + c.getEmployeeName() + " (net=" + saved.getNetFinalSettlement() + ")", null);
        return toSettlementDto(saved);
    }

    @Transactional
    public FinalSettlementDto approveFinalSettlement(UUID caseId, String remarks, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        if (c.getEmployeeUser().getId().equals(actor.getId())) {
            throw ApiException.forbidden("Employees cannot approve their own final settlement");
        }
        OffboardingFinalSettlement fs = finalSettlementRepository.findByOffboardingCaseId(caseId)
                .orElseThrow(() -> ApiException.notFound("Final settlement record not found"));
        if (fs.getStatus() == FinalSettlementStatus.PAID) {
            throw ApiException.badRequest("Final settlement is already paid");
        }
        syncSettlementAssetRecoveries(fs, caseId);
        if (fs.getPendingUnverifiedCharges().compareTo(BigDecimal.ZERO) > 0) {
            throw ApiException.badRequest("Cannot approve final settlement while unverified/pending asset recovery charges exist ("
                    + fs.getPendingUnverifiedCharges() + ")");
        }
        recomputeSettlementNet(fs);
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        fs.setStatus(FinalSettlementStatus.APPROVED);
        fs.setApprovedBy(actorUser);
        fs.setApprovedAt(Instant.now());
        if (remarks != null && !remarks.isBlank()) fs.setRemarks(remarks.trim());
        fs.setUpdatedBy(actor.getId());
        OffboardingFinalSettlement saved = finalSettlementRepository.save(fs);
        refreshCaseProgressStatus(c);

        notificationService.notifyRoles(c.getCompany(), c, Set.of("HR_MANAGER"),
                "FINAL_SETTLEMENT_APPROVED",
                "Final Settlement Approved: " + c.getEmployeeName(),
                "Final settlement of " + saved.getNetFinalSettlement() + " approved for " + c.getEmployeeName() + ".");
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_FINAL_SETTLEMENT_APPROVED", "OFFBOARDING_FINAL_SETTLEMENT", saved.getId().toString(),
                "Approved final settlement (net=" + saved.getNetFinalSettlement() + ")", null);
        return toSettlementDto(saved);
    }

    @Transactional
    public FinalSettlementDto payFinalSettlement(UUID caseId, PayFinalSettlementRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        OffboardingFinalSettlement fs = finalSettlementRepository.findByOffboardingCaseId(caseId)
                .orElseThrow(() -> ApiException.notFound("Final settlement record not found"));
        if (fs.getStatus() != FinalSettlementStatus.APPROVED) {
            throw ApiException.badRequest("Final settlement must be approved before marking as paid");
        }
        User actorUser = userRepository.findById(actor.getId()).orElse(null);

        // Settle all approved outstanding asset recoveries included in this final settlement so they cannot be deducted again
        List<OffboardingAssetRecovery> caseRecoveries = recoveryRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(caseId);
        for (OffboardingAssetRecovery rec : caseRecoveries) {
            if (isRecoveryIncludedInSettlement(rec, fs.getPayrollRecordId()) && rec.getPaymentStatus() != RecoveryPaymentStatus.PAID) {
                rec.setChargeStatus(RecoveryChargeStatus.SETTLED);
                rec.setPaymentStatus(RecoveryPaymentStatus.PAID);
                rec.setRecoveryMethod(RecoveryMethod.FINAL_SETTLEMENT);
                rec.setSettledBy(actorUser);
                rec.setSettledAt(Instant.now());
                rec.setRecoveryDate(req.getPaymentDate());
                rec.setSettlementReference(req.getTransactionReference().trim());
                rec.setUpdatedBy(actor.getId());
                recoveryRepository.save(rec);

                recoveryTransactionRepository.save(OffboardingRecoveryTransaction.builder()
                        .company(c.getCompany())
                        .recovery(rec)
                        .recoveryMethod(RecoveryMethod.FINAL_SETTLEMENT)
                        .amount(rec.getRecoveryAmount())
                        .transactionReference(req.getTransactionReference().trim())
                        .notes("Settled via Full & Final Settlement")
                        .recordedBy(actorUser)
                        .recordedAt(Instant.now())
                        .build());

                if (rec.getDamageId() != null) {
                    assetDamageRepository.findByIdAndCompanyId(rec.getDamageId(), companyId).ifPresent(dmg -> {
                        dmg.setRecoveryStatus(com.enterprise.platform.assets.model.AssetEnums.DamageRecoveryStatus.SETTLED_IN_FNF);
                        dmg.setRecoveryPaymentMethod("FINAL_SETTLEMENT");
                        dmg.setRecoveryPaymentRef(req.getTransactionReference().trim());
                        dmg.setRecoveryPaidAt(Instant.now());
                        assetDamageRepository.save(dmg);
                    });
                }
            }
        }

        fs.setStatus(FinalSettlementStatus.PAID);
        fs.setPaidBy(actorUser);
        fs.setPaymentDate(req.getPaymentDate());
        fs.setTransactionReference(req.getTransactionReference().trim());
        if (req.getRemarks() != null && !req.getRemarks().isBlank()) fs.setRemarks(req.getRemarks().trim());
        fs.setUpdatedBy(actor.getId());
        OffboardingFinalSettlement saved = finalSettlementRepository.save(fs);
        refreshCaseProgressStatus(c);

        notificationService.notifyUser(c.getCompany(), c, c.getEmployeeUser(),
                "FINAL_SETTLEMENT_PAID",
                "Full & Final Settlement Processed",
                "Your full & final settlement of " + saved.getNetFinalSettlement() + " was processed (Ref: " + saved.getTransactionReference() + ").");
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_FINAL_SETTLEMENT_PAID", "OFFBOARDING_FINAL_SETTLEMENT", saved.getId().toString(),
                "Marked final settlement PAID (ref=" + saved.getTransactionReference() + ")", null);
        return toSettlementDto(saved);
    }

    private boolean isRecoveryIncludedInSettlement(OffboardingAssetRecovery r, UUID payrollRecordId) {
        if (r == null) return false;
        // Already paid (e.g. direct payment) or waived/adjusted -> never deduct again
        if (r.getPaymentStatus() == RecoveryPaymentStatus.PAID
                || r.getPaymentStatus() == RecoveryPaymentStatus.ADJUSTED
                || r.getChargeStatus() == RecoveryChargeStatus.WAIVED_ADJUSTED) {
            return false;
        }
        // Already deducted in the linked payroll record -> avoid double counting
        if (r.getRecoveryMethod() == RecoveryMethod.SALARY_DEDUCTION
                && r.getPayrollRecordId() != null
                && r.getPayrollRecordId().equals(payrollRecordId)) {
            return false;
        }
        // Approved outstanding recovery or marked for final settlement (not yet paid)
        return r.getChargeStatus() == RecoveryChargeStatus.APPROVED
                || (r.getChargeStatus() == RecoveryChargeStatus.SETTLED
                && r.getRecoveryMethod() == RecoveryMethod.FINAL_SETTLEMENT);
    }

    private void syncSettlementAssetRecoveries(OffboardingFinalSettlement fs, UUID caseId) {
        if (fs.getStatus() == FinalSettlementStatus.PAID) {
            return;
        }
        UUID companyId = fs.getCompany().getId();
        UUID membershipId = fs.getMembership().getId();
        List<OffboardingAssetRecovery> recs = new ArrayList<>(recoveryRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(caseId));
        Set<UUID> linkedDamageIds = recs.stream().map(OffboardingAssetRecovery::getDamageId).filter(id -> id != null).collect(Collectors.toSet());
        Set<UUID> linkedAllocIds = recs.stream().map(r -> r.getAllocation() != null ? r.getAllocation().getId() : null).filter(id -> id != null).collect(Collectors.toSet());

        // Automatically import approved employee-liable asset damages from Asset Management if not already linked
        List<com.enterprise.platform.assets.model.AssetDamage> approvedDamages = assetDamageRepository
                .findAllByCompanyIdAndMembershipIdAndEmployeeLiableTrueAndRecoveryStatus(
                        companyId, membershipId, com.enterprise.platform.assets.model.AssetEnums.DamageRecoveryStatus.APPROVED);
        for (com.enterprise.platform.assets.model.AssetDamage dmg : approvedDamages) {
            if (linkedDamageIds.contains(dmg.getId())) continue;
            if (dmg.getAllocation() != null && linkedAllocIds.contains(dmg.getAllocation().getId())) continue;
            if (dmg.getApprovedRecoveryAmount().compareTo(BigDecimal.ZERO) <= 0) continue;
            if (dmg.getAllocation() == null) continue;
            OffboardingAssetRecovery imported = recoveryRepository.save(OffboardingAssetRecovery.builder()
                    .company(fs.getCompany())
                    .offboardingCase(fs.getOffboardingCase())
                    .asset(dmg.getAsset())
                    .allocation(dmg.getAllocation())
                    .membership(fs.getMembership())
                    .damageId(dmg.getId())
                    .reason(RecoveryReason.DAMAGED)
                    .description("Asset Damage " + dmg.getDamageCode() + ": " + dmg.getDamageDescription())
                    .originalAssetValue(dmg.getAsset().getPurchaseCost() != null ? dmg.getAsset().getPurchaseCost() : BigDecimal.ZERO)
                    .estimatedRepairCost(BigDecimal.ZERO)
                    .recoveryAmount(dmg.getApprovedRecoveryAmount())
                    .chargeStatus(RecoveryChargeStatus.APPROVED)
                    .paymentStatus(RecoveryPaymentStatus.PENDING)
                    .build());
            recs.add(imported);
            linkedDamageIds.add(dmg.getId());
        }

        BigDecimal outstandingCharges = BigDecimal.ZERO;
        BigDecimal pendingCharges = BigDecimal.ZERO;
        for (OffboardingAssetRecovery r : recs) {
            if (isRecoveryIncludedInSettlement(r, fs.getPayrollRecordId())) {
                outstandingCharges = outstandingCharges.add(r.getRecoveryAmount());
            } else if (r.getChargeStatus() == RecoveryChargeStatus.PENDING_APPROVAL) {
                pendingCharges = pendingCharges.add(r.getRecoveryAmount());
            }
        }
        fs.setAssetRecoveryCharges(outstandingCharges);
        fs.setPendingUnverifiedCharges(pendingCharges);
    }

    private void recomputeSettlementNet(OffboardingFinalSettlement fs) {
        BigDecimal credits = fs.getOutstandingSalary()
                .add(fs.getUnpaidSalary())
                .add(fs.getLeaveEncashment())
                .add(fs.getApprovedReimbursements());
        BigDecimal debits = fs.getNoticePeriodRecovery()
                .add(fs.getAssetRecoveryCharges())
                .add(fs.getOtherRecoveries())
                .add(fs.getApplicableDeductions());
        fs.setNetFinalSettlement(credits.subtract(debits));
    }

    // -------------------------------------------------------------------------
    // Exit Documents Generation & Download
    // -------------------------------------------------------------------------
    @Transactional
    public OffboardingDocumentDto generateDocument(UUID caseId, ExitDocumentType docType, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));

        if (docType == ExitDocumentType.RELIEVING_LETTER || docType == ExitDocumentType.EXPERIENCE_LETTER) {
            List<OffboardingTask> tasks = taskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(caseId);
            List<OffboardingAssetReturn> assets = assetReturnRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(caseId);
            List<OffboardingAssetRecovery> recoveries = recoveryRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(caseId);
            boolean deptPending = buildDepartmentClearances(tasks).stream()
                    .anyMatch(d -> d.getDepartment() != OffboardingDepartment.HR && d.getStatus() != DepartmentClearanceStatus.CLEARED);
            boolean assetPending = (!assets.isEmpty() && c.getAssetClearanceStatus() != AssetClearanceStatus.CLEARED)
                    || recoveries.stream().anyMatch(r -> r.getChargeStatus() == RecoveryChargeStatus.PENDING_APPROVAL || r.getChargeStatus() == RecoveryChargeStatus.APPROVED);
            if (deptPending || assetPending) {
                throw ApiException.badRequest("Relieving and Experience letters can only be issued after department and asset clearances are complete.");
            }
        }

        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        String body = buildDocumentContent(c, docType);
        String title = docType.name().replace('_', ' ') + " - " + c.getEmployeeName();
        String filename = docType.name().toLowerCase(Locale.ROOT) + "-" + (c.getEmployeeIdCode() != null ? c.getEmployeeIdCode() : c.getId().toString().substring(0, 8)) + ".txt";

        OffboardingDocument saved = documentRepository.save(OffboardingDocument.builder()
                .company(c.getCompany())
                .offboardingCase(c)
                .resignationRequest(c.getResignationRequestId() != null ? resignationRepository.findById(c.getResignationRequestId()).orElse(null) : null)
                .documentType(docType)
                .title(title)
                .filename(filename)
                .contentType("text/plain")
                .contentText(body)
                .generatedBy(actorUser)
                .generatedAt(Instant.now())
                .build());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_DOCUMENT_GENERATED", "OFFBOARDING_DOCUMENT", saved.getId().toString(),
                "Generated " + docType + " for " + c.getEmployeeName(), null);
        return toDocumentDto(saved);
    }

    @Transactional
    public OffboardingDocumentDto uploadDocument(
            UUID caseId,
            MultipartFile file,
            String title,
            String description,
            String category,
            LocalDate uploadDate,
            UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        byte[] bytes = validateAndReadDocumentFile(file);
        String cleanTitle = title != null && !title.isBlank() ? title.trim() : sanitizeFilename(file.getOriginalFilename());
        if (cleanTitle.length() > 200) cleanTitle = cleanTitle.substring(0, 200);
        String cleanCategory = category != null && !category.isBlank() ? category.trim() : "General";
        LocalDate effectiveDate = uploadDate != null ? uploadDate : LocalDate.now();
        User actorUser = userRepository.findById(actor.getId()).orElse(null);

        OffboardingDocument saved = documentRepository.save(OffboardingDocument.builder()
                .company(c.getCompany())
                .offboardingCase(c)
                .resignationRequest(c.getResignationRequestId() != null ? resignationRepository.findById(c.getResignationRequestId()).orElse(null) : null)
                .documentType(ExitDocumentType.CUSTOM_UPLOAD)
                .title(cleanTitle)
                .description(description != null && !description.isBlank() ? description.trim() : null)
                .category(cleanCategory)
                .uploadDate(effectiveDate)
                .filename(sanitizeFilename(file.getOriginalFilename()))
                .contentType(resolveDocumentContentType(file))
                .fileData(bytes)
                .fileSize((long) bytes.length)
                .uploaded(true)
                .generatedBy(actorUser)
                .generatedAt(Instant.now())
                .build());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_DOCUMENT_UPLOADED", "OFFBOARDING_DOCUMENT", saved.getId().toString(),
                "Uploaded document '" + saved.getTitle() + "' (" + saved.getCategory() + ") for " + c.getEmployeeName(), null);
        return toDocumentDto(saved);
    }

    @Transactional
    public OffboardingDocumentDto replaceDocument(
            UUID documentId,
            MultipartFile file,
            String title,
            String description,
            String category,
            LocalDate uploadDate,
            UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingDocument doc = documentRepository.findByIdAndCompanyId(documentId, companyId)
                .orElseThrow(() -> ApiException.notFound("Exit document not found"));
        byte[] bytes = validateAndReadDocumentFile(file);
        if (title != null && !title.isBlank()) {
            String t = title.trim();
            doc.setTitle(t.length() > 200 ? t.substring(0, 200) : t);
        }
        if (description != null) {
            doc.setDescription(description.isBlank() ? null : description.trim());
        }
        if (category != null && !category.isBlank()) {
            doc.setCategory(category.trim());
        }
        if (uploadDate != null) {
            doc.setUploadDate(uploadDate);
        } else if (doc.getUploadDate() == null) {
            doc.setUploadDate(LocalDate.now());
        }
        doc.setFilename(sanitizeFilename(file.getOriginalFilename()));
        doc.setContentType(resolveDocumentContentType(file));
        doc.setFileData(bytes);
        doc.setFileSize((long) bytes.length);
        doc.setContentText(null);
        doc.setUploaded(true);
        doc.setReplacedBy(actor.getId());
        doc.setReplacedAt(Instant.now());
        doc.setUpdatedBy(actor.getId());
        OffboardingDocument saved = documentRepository.save(doc);

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_DOCUMENT_REPLACED", "OFFBOARDING_DOCUMENT", saved.getId().toString(),
                "Replaced document '" + saved.getTitle() + "' with file " + saved.getFilename(), null);
        return toDocumentDto(saved);
    }

    @Transactional
    public void deleteDocument(UUID documentId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingDocument doc = documentRepository.findByIdAndCompanyId(documentId, companyId)
                .orElseThrow(() -> ApiException.notFound("Exit document not found"));
        String title = doc.getTitle();
        String caseCode = doc.getOffboardingCase() != null ? doc.getOffboardingCase().getEmployeeName() : "";
        documentRepository.delete(doc);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_DOCUMENT_DELETED", "OFFBOARDING_DOCUMENT", documentId.toString(),
                "Deleted document '" + title + "'" + (!caseCode.isEmpty() ? " for " + caseCode : ""), null);
    }

    private byte[] validateAndReadDocumentFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Please select a non-empty file to upload");
        }
        if (file.getSize() > 10L * 1024 * 1024) {
            throw ApiException.badRequest("File size exceeds 10MB limit");
        }
        String original = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase(Locale.ROOT) : "";
        boolean allowedExt = original.endsWith(".pdf") || original.endsWith(".doc") || original.endsWith(".docx")
                || original.endsWith(".jpg") || original.endsWith(".jpeg") || original.endsWith(".png");
        if (!allowedExt) {
            throw ApiException.badRequest("Unsupported file format. Allowed formats: PDF, DOC, DOCX, JPG, JPEG, PNG");
        }
        try {
            return file.getBytes();
        } catch (java.io.IOException e) {
            throw ApiException.badRequest("Failed to read uploaded document file");
        }
    }

    private String sanitizeFilename(String filename) {
        if (filename == null || filename.isBlank()) return "document";
        return filename.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private String resolveDocumentContentType(MultipartFile file) {
        String ct = file.getContentType();
        if (ct != null && !ct.isBlank()) return ct;
        String name = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase(Locale.ROOT) : "";
        if (name.endsWith(".pdf")) return "application/pdf";
        if (name.endsWith(".doc")) return "application/msword";
        if (name.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
        return "application/octet-stream";
    }

    @Transactional(readOnly = true)
    public HiringService.ResumeFilePayload downloadDocument(UUID documentId, UserPrincipal actor, boolean canViewAll) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingDocument doc = documentRepository.findByIdAndCompanyId(documentId, companyId)
                .orElseThrow(() -> ApiException.notFound("Exit document not found"));
        boolean isOwner = doc.getOffboardingCase() != null && doc.getOffboardingCase().getEmployeeUser().getId().equals(actor.getId());
        if (!canViewAll && !isOwner) {
            throw ApiException.forbidden("Not authorized to download this exit document");
        }
        byte[] data = doc.getFileData() != null
                ? doc.getFileData()
                : (doc.getContentText() != null ? doc.getContentText().getBytes(java.nio.charset.StandardCharsets.UTF_8) : new byte[0]);
        return new HiringService.ResumeFilePayload(
                data,
                doc.getFilename(),
                doc.getContentType());
    }

    private String buildDocumentContent(OffboardingCase c, ExitDocumentType docType) {
        StringBuilder sb = new StringBuilder();
        sb.append(docType.name().replace('_', ' ')).append("\n");
        sb.append("========================================\n");
        sb.append("Company: ").append(c.getCompany().getName()).append("\n");
        sb.append("Employee Name: ").append(c.getEmployeeName()).append("\n");
        sb.append("Employee ID: ").append(c.getEmployeeIdCode() != null ? c.getEmployeeIdCode() : "N/A").append("\n");
        sb.append("Department: ").append(c.getDepartmentName() != null ? c.getDepartmentName() : "N/A").append("\n");
        sb.append("Designation: ").append(c.getDesignation() != null ? c.getDesignation() : "N/A").append("\n");
        sb.append("Exit Type: ").append(c.getExitType()).append("\n");
        sb.append("Approved Last Working Day: ").append(c.getApprovedLastWorkingDay() != null ? c.getApprovedLastWorkingDay() : c.getProposedLastWorkingDay()).append("\n");
        if (docType == ExitDocumentType.FINAL_SETTLEMENT_STATEMENT) {
            finalSettlementRepository.findByOffboardingCaseId(c.getId()).ifPresent(fs -> {
                sb.append("\n--- Final Settlement Summary ---\n");
                sb.append("Outstanding Salary: ").append(fs.getOutstandingSalary()).append("\n");
                sb.append("Unpaid Salary: ").append(fs.getUnpaidSalary()).append("\n");
                sb.append("Leave Encashment: ").append(fs.getLeaveEncashment()).append("\n");
                sb.append("Approved Reimbursements: ").append(fs.getApprovedReimbursements()).append("\n");
                sb.append("Notice Period Recovery: -").append(fs.getNoticePeriodRecovery()).append("\n");
                sb.append("Asset Recovery Charges: -").append(fs.getAssetRecoveryCharges()).append("\n");
                sb.append("Applicable Deductions: -").append(fs.getApplicableDeductions()).append("\n");
                sb.append("Net Final Settlement: ").append(fs.getNetFinalSettlement()).append("\n");
                sb.append("Status: ").append(fs.getStatus()).append("\n");
            });
        }
        sb.append("\nGenerated At: ").append(Instant.now()).append("\n");
        return sb.toString();
    }

    public List<ResignationTimelineStepDto> buildResignationTimeline(OffboardingResignationRequest r, OffboardingCase c) {
        List<ResignationTimelineStepDto> steps = new ArrayList<>();
        ResignationStatus rs = r != null ? r.getStatus() : null;
        OffboardingStatus os = c != null ? c.getStatus() : null;

        steps.add(ResignationTimelineStepDto.builder().stepNumber(1).key("SUBMITTED").label("Resignation Submitted")
                .status(r != null ? "COMPLETED" : "SKIPPED")
                .timestamp(r != null ? r.getCreatedAt() : null)
                .details(r != null ? "Request " + r.getRequestCode() : "Non-resignation exit").build());

        steps.add(ResignationTimelineStepDto.builder().stepNumber(2).key("HR_REVIEW").label("HR Review")
                .status(rs == ResignationStatus.PENDING_HR_REVIEW || rs == ResignationStatus.UNDER_REVIEW || rs == ResignationStatus.CLARIFICATION_REQUESTED
                        ? "CURRENT" : (r != null && (rs == ResignationStatus.ACCEPTED || rs == ResignationStatus.DECLINED || rs == ResignationStatus.WITHDRAWN) ? "COMPLETED" : "PENDING"))
                .details(rs == ResignationStatus.CLARIFICATION_REQUESTED ? "Clarification requested by HR" : null).build());

        steps.add(ResignationTimelineStepDto.builder().stepNumber(3).key("HR_DECISION").label("HR Decision")
                .status(rs == ResignationStatus.ACCEPTED || rs == ResignationStatus.DECLINED ? "COMPLETED" : "PENDING")
                .timestamp(r != null ? r.getHrReviewedAt() : null)
                .details(r != null ? r.getHrDecisionRemarks() : null).build());

        steps.add(ResignationTimelineStepDto.builder().stepNumber(4).key("ACCEPTED").label("Resignation Accepted")
                .status(rs == ResignationStatus.ACCEPTED ? "COMPLETED" : (rs == ResignationStatus.DECLINED || rs == ResignationStatus.WITHDRAWN ? "SKIPPED" : "PENDING"))
                .timestamp(c != null ? c.getResignationAcceptedAt() : null).build());

        steps.add(ResignationTimelineStepDto.builder().stepNumber(5).key("NOTICE_PERIOD").label("Notice Period")
                .status(os == OffboardingStatus.COMPLETED ? "COMPLETED" : (c != null ? "CURRENT" : "PENDING"))
                .details(c != null && c.getApprovedLastWorkingDay() != null ? "Approved LWD: " + c.getApprovedLastWorkingDay() : null).build());

        boolean deptDone = c != null && buildDepartmentClearances(taskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(c.getId()))
                .stream().allMatch(d -> d.getStatus() == DepartmentClearanceStatus.CLEARED);
        steps.add(ResignationTimelineStepDto.builder().stepNumber(6).key("DEPT_CLEARANCE").label("Department Clearance")
                .status(deptDone ? "COMPLETED" : (c != null ? "CURRENT" : "PENDING")).build());

        boolean assetDone = c != null && c.getAssetClearanceStatus() == AssetClearanceStatus.CLEARED;
        steps.add(ResignationTimelineStepDto.builder().stepNumber(7).key("ASSET_RETURN").label("Asset Return")
                .status(assetDone ? "COMPLETED" : (c != null ? "CURRENT" : "PENDING")).build());

        OffboardingFinalSettlement fs = c != null ? finalSettlementRepository.findByOffboardingCaseId(c.getId()).orElse(null) : null;
        boolean finDone = fs != null && (fs.getStatus() == FinalSettlementStatus.APPROVED || fs.getStatus() == FinalSettlementStatus.PAID);
        steps.add(ResignationTimelineStepDto.builder().stepNumber(8).key("FINAL_SETTLEMENT").label("Final Settlement")
                .status(finDone ? "COMPLETED" : (c != null ? "CURRENT" : "PENDING")).build());

        steps.add(ResignationTimelineStepDto.builder().stepNumber(9).key("OFFBOARDING_APPROVED").label("Offboarding Approved")
                .status(os == OffboardingStatus.COMPLETED ? "COMPLETED" : (os == OffboardingStatus.PENDING_FINAL_APPROVAL ? "CURRENT" : "PENDING"))
                .timestamp(c != null ? c.getCompletedAt() : null).build());

        steps.add(ResignationTimelineStepDto.builder().stepNumber(10).key("EXIT_COMPLETED").label("Employment Exit Completed")
                .status(os == OffboardingStatus.COMPLETED ? "COMPLETED" : "PENDING")
                .timestamp(c != null ? c.getCompletedAt() : null).build());

        return steps;
    }

    private List<DepartmentClearanceSummaryDto> buildDepartmentClearances(List<OffboardingTask> tasks) {
        Map<OffboardingDepartment, List<OffboardingTask>> byDept = tasks.stream()
                .collect(Collectors.groupingBy(OffboardingTask::getAssignedDepartment));
        List<DepartmentClearanceSummaryDto> list = new ArrayList<>();
        for (OffboardingDepartment dept : OffboardingDepartment.values()) {
            List<OffboardingTask> deptTasks = byDept.getOrDefault(dept, List.of());
            if (deptTasks.isEmpty()) continue;
            int total = deptTasks.size();
            int done = (int) deptTasks.stream().filter(t ->
                    t.isApprovalRequired() ? t.getStatus() == OffboardingTaskStatus.APPROVED : DONE_TASK_STATUSES.contains(t.getStatus())).count();
            boolean anyRejected = deptTasks.stream().anyMatch(t -> t.getStatus() == OffboardingTaskStatus.REJECTED);
            DepartmentClearanceStatus st = anyRejected
                    ? DepartmentClearanceStatus.ON_HOLD
                    : (done == total ? DepartmentClearanceStatus.CLEARED : (done > 0 ? DepartmentClearanceStatus.IN_PROGRESS : DepartmentClearanceStatus.PENDING));
            list.add(DepartmentClearanceSummaryDto.builder()
                    .department(dept)
                    .status(st)
                    .totalTasks(total)
                    .completedTasks(done)
                    .pendingTasks(total - done)
                    .build());
        }
        return list;
    }

    // -------------------------------------------------------------------------
    // Helpers & Mappers
    // -------------------------------------------------------------------------
    public record OffboardingProgressResult(
            int totalRequirements,
            int completedRequirements,
            int completionPercentage,
            List<String> blockingReasons
    ) {}

    public OffboardingProgressResult calculateOffboardingProgress(
            OffboardingCase c,
            List<OffboardingTask> tasks,
            List<OffboardingAssetReturn> assets,
            List<OffboardingAssetRecovery> recoveries,
            OffboardingResignationRequest res,
            OffboardingFinalSettlement fs) {
        List<String> blockers = new ArrayList<>();
        int total = 0;
        int completed = 0;

        // 1. Resignation or authorized exception exit
        if (c.getExitType() == ExitType.RESIGNATION && !c.isNonResignationExit() && c.getResignationRequestId() != null) {
            total++;
            if (res != null && res.getStatus() != ResignationStatus.ACCEPTED) {
                blockers.add("Resignation Request (" + res.getStatus() + ")");
            } else {
                completed++;
            }
        }

        // 2. Notice period completion or waiver/early release
        LocalDate effectiveLwd = c.getApprovedLastWorkingDay() != null ? c.getApprovedLastWorkingDay() : c.getProposedLastWorkingDay();
        if (effectiveLwd != null) {
            total++;
            if (LocalDate.now().isBefore(effectiveLwd) && !c.isNoticeWaived() && !c.isEarlyReleaseApproved()) {
                blockers.add("Notice Period (active until " + effectiveLwd + "; waive or approve early release)");
            } else {
                completed++;
            }
        }

        // 3. Assets return & inspection
        for (OffboardingAssetReturn ar : assets) {
            total++;
            if (ar.getReturnStatus() == AssetReturnStatus.PENDING) {
                blockers.add(ar.getAsset().getName() + " (pending return)");
            } else if (ar.getReturnStatus() == AssetReturnStatus.AWAITING_INSPECTION) {
                blockers.add(ar.getAsset().getName() + " (awaiting inspection)");
            } else {
                completed++;
            }
        }

        // 4. Asset recovery charges
        for (OffboardingAssetRecovery rec : recoveries) {
            total++;
            if (rec.getChargeStatus() == RecoveryChargeStatus.PENDING_APPROVAL) {
                blockers.add(rec.getAsset().getName() + " (recovery approval pending)");
            } else if (rec.getChargeStatus() == RecoveryChargeStatus.APPROVED) {
                blockers.add(rec.getAsset().getName() + " (recovery payment pending)");
            } else {
                completed++;
            }
        }

        // 5. Overall Asset Clearance approval
        if (!assets.isEmpty()) {
            total++;
            if (c.getAssetClearanceStatus() != AssetClearanceStatus.CLEARED) {
                blockers.add("Asset Clearance (awaiting Asset Manager/HR approval)");
            } else {
                completed++;
            }
        }

        // 6. Mandatory department / KT / IT revocation / clearance tasks
        for (OffboardingTask t : tasks) {
            if (!t.isMandatory()) continue;
            total++;
            boolean satisfied = t.isApprovalRequired()
                    ? t.getStatus() == OffboardingTaskStatus.APPROVED
                    : DONE_TASK_STATUSES.contains(t.getStatus());
            if (satisfied) {
                completed++;
            } else if (t.isApprovalRequired()) {
                blockers.add(t.getAssignedDepartment() + ": " + t.getTitle() + " (requires approval)");
            } else {
                blockers.add(t.getAssignedDepartment() + ": " + t.getTitle());
            }
        }

        // 7. Final settlement approval (if a settlement record exists)
        if (fs != null) {
            total++;
            if (fs.getStatus() != FinalSettlementStatus.APPROVED && fs.getStatus() != FinalSettlementStatus.PAID) {
                blockers.add("Finance: Final settlement awaiting approval (" + fs.getStatus() + ")");
            } else {
                completed++;
            }
        }

        int pct = total == 0
                ? (c.getStatus() == OffboardingStatus.COMPLETED ? 100 : 0)
                : (int) Math.round((completed * 100.0) / total);
        if (c.getStatus() == OffboardingStatus.COMPLETED) {
            pct = 100;
            completed = total;
        }
        return new OffboardingProgressResult(total, completed, pct, blockers);
    }

    private List<String> evaluateClearanceBlockers(
            OffboardingCase c,
            List<OffboardingTask> tasks,
            List<OffboardingAssetReturn> assets,
            List<OffboardingAssetRecovery> recoveries) {
        OffboardingResignationRequest res = (c.getExitType() == ExitType.RESIGNATION && !c.isNonResignationExit() && c.getResignationRequestId() != null)
                ? resignationRepository.findById(c.getResignationRequestId()).orElse(null)
                : null;
        OffboardingFinalSettlement fs = finalSettlementRepository.findByOffboardingCaseId(c.getId()).orElse(null);
        return calculateOffboardingProgress(c, tasks, assets, recoveries, res, fs).blockingReasons();
    }

    private void refreshCaseProgressStatus(OffboardingCase c) {
        if (c.getStatus() == OffboardingStatus.COMPLETED || c.getStatus() == OffboardingStatus.CANCELLED) {
            return;
        }
        List<OffboardingTask> tasks = taskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(c.getId());
        List<OffboardingAssetReturn> assets = assetReturnRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(c.getId());
        List<OffboardingAssetRecovery> recoveries = recoveryRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(c.getId());
        OffboardingResignationRequest res = (c.getExitType() == ExitType.RESIGNATION && !c.isNonResignationExit() && c.getResignationRequestId() != null)
                ? resignationRepository.findById(c.getResignationRequestId()).orElse(null)
                : null;
        OffboardingFinalSettlement fs = finalSettlementRepository.findByOffboardingCaseId(c.getId()).orElse(null);

        OffboardingProgressResult progress = calculateOffboardingProgress(c, tasks, assets, recoveries, res, fs);
        boolean anyProgress = progress.completedRequirements() > 0
                || tasks.stream().anyMatch(t -> t.getStatus() != OffboardingTaskStatus.PENDING)
                || assets.stream().anyMatch(a -> a.getReturnStatus() != AssetReturnStatus.PENDING)
                || (fs != null && fs.getStatus() != FinalSettlementStatus.DRAFT);

        if (progress.blockingReasons().isEmpty()) {
            c.setStatus(OffboardingStatus.PENDING_FINAL_APPROVAL);
        } else if (anyProgress) {
            c.setStatus(OffboardingStatus.IN_PROGRESS);
        } else {
            c.setStatus(OffboardingStatus.INITIATED);
        }
        caseRepository.save(c);
    }

    private List<OffboardingCaseDto> toCaseDtos(List<OffboardingCase> cases) {
        if (cases.isEmpty()) return List.of();
        List<UUID> caseIds = cases.stream().map(OffboardingCase::getId).toList();
        Map<UUID, List<OffboardingTask>> tasksByCase = taskRepository
                .findAllByOffboardingCaseIdInOrderBySortOrderAscCreatedAtAsc(caseIds)
                .stream()
                .collect(Collectors.groupingBy(t -> t.getOffboardingCase().getId()));
        Map<UUID, List<OffboardingAssetReturn>> assetsByCase = assetReturnRepository
                .findAllByOffboardingCaseIdInOrderByCreatedAtAsc(caseIds)
                .stream()
                .collect(Collectors.groupingBy(a -> a.getOffboardingCase().getId()));
        Map<UUID, List<OffboardingAssetRecovery>> recoveriesByCase = recoveryRepository
                .findAllByOffboardingCaseIdInOrderByCreatedAtAsc(caseIds)
                .stream()
                .collect(Collectors.groupingBy(r -> r.getOffboardingCase().getId()));
        return cases.stream()
                .map(c -> toCaseDtoWithData(
                        c,
                        tasksByCase.getOrDefault(c.getId(), List.of()),
                        assetsByCase.getOrDefault(c.getId(), List.of()),
                        recoveriesByCase.getOrDefault(c.getId(), List.of()),
                        false))
                .toList();
    }

    private OffboardingCaseDto toCaseDto(OffboardingCase c, boolean includeDetails) {
        List<OffboardingTask> tasks = taskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(c.getId());
        List<OffboardingAssetReturn> assets = assetReturnRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(c.getId());
        List<OffboardingAssetRecovery> recoveries = recoveryRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(c.getId());
        return toCaseDtoWithData(c, tasks, assets, recoveries, includeDetails);
    }

    private OffboardingCaseDto toCaseDtoWithData(
            OffboardingCase c,
            List<OffboardingTask> tasks,
            List<OffboardingAssetReturn> assets,
            List<OffboardingAssetRecovery> recoveries,
            boolean includeDetails) {

        int totalTasks = tasks.size();
        int completedTasks = (int) tasks.stream().filter(t ->
                t.isApprovalRequired() ? t.getStatus() == OffboardingTaskStatus.APPROVED : DONE_TASK_STATUSES.contains(t.getStatus())).count();
        int mandatoryTasks = (int) tasks.stream().filter(OffboardingTask::isMandatory).count();
        int completedMandatory = (int) tasks.stream().filter(OffboardingTask::isMandatory).filter(t ->
                t.isApprovalRequired() ? t.getStatus() == OffboardingTaskStatus.APPROVED : DONE_TASK_STATUSES.contains(t.getStatus())).count();

        OffboardingResignationRequest res = (c.getExitType() == ExitType.RESIGNATION && !c.isNonResignationExit() && c.getResignationRequestId() != null)
                ? resignationRepository.findById(c.getResignationRequestId()).orElse(null)
                : null;
        OffboardingFinalSettlement existingFs = finalSettlementRepository.findByOffboardingCaseId(c.getId()).orElse(null);
        OffboardingProgressResult progress = calculateOffboardingProgress(c, tasks, assets, recoveries, res, existingFs);
        int pct = progress.completionPercentage();

        int pendingAssets = (int) assets.stream().filter(a -> a.getReturnStatus() == AssetReturnStatus.PENDING).count();
        int returnedAssets = (int) assets.stream().filter(a -> a.getReturnStatus() == AssetReturnStatus.RETURNED).count();
        int awaitingInspAssets = (int) assets.stream().filter(a -> a.getReturnStatus() == AssetReturnStatus.AWAITING_INSPECTION).count();
        int damagedAssets = (int) assets.stream().filter(a -> a.getReturnStatus() == AssetReturnStatus.DAMAGED).count();
        int missingAssets = (int) assets.stream().filter(a -> a.getReturnStatus() == AssetReturnStatus.LOST).count();
        int pendingRecoveries = (int) recoveries.stream().filter(r ->
                r.getChargeStatus() == RecoveryChargeStatus.PENDING_APPROVAL || r.getChargeStatus() == RecoveryChargeStatus.APPROVED).count();
        int settledRecoveries = (int) recoveries.stream().filter(r ->
                r.getChargeStatus() == RecoveryChargeStatus.SETTLED || r.getChargeStatus() == RecoveryChargeStatus.WAIVED_ADJUSTED).count();

        List<String> blockingReasons = (c.getStatus() == OffboardingStatus.COMPLETED || c.getStatus() == OffboardingStatus.CANCELLED)
                ? List.of()
                : progress.blockingReasons();
        boolean ready = blockingReasons.isEmpty()
                && c.getStatus() != OffboardingStatus.COMPLETED
                && c.getStatus() != OffboardingStatus.CANCELLED;

        Map<UUID, OffboardingAssetRecovery> recByReturnId = recoveries.stream()
                .filter(r -> r.getAssetReturn() != null)
                .collect(Collectors.toMap(r -> r.getAssetReturn().getId(), r -> r, (a, b) -> a));

        LocalDate effLwd = c.getApprovedLastWorkingDay() != null ? c.getApprovedLastWorkingDay() : c.getProposedLastWorkingDay();
        long remainingNotice = effLwd != null ? Math.max(0, java.time.temporal.ChronoUnit.DAYS.between(LocalDate.now(), effLwd)) : 0;
        boolean noticeDone = effLwd == null || !LocalDate.now().isBefore(effLwd) || c.isNoticeWaived() || c.isEarlyReleaseApproved();

        ExitInterviewDto exitInterviewDto = includeDetails
                ? exitInterviewRepository.findByOffboardingCaseId(c.getId()).map(ei -> toExitInterviewDto(ei, true)).orElse(null)
                : null;
        FinalSettlementDto settlementDto = null;
        if (includeDetails) {
            if (existingFs != null) {
                if (existingFs.getStatus() == FinalSettlementStatus.DRAFT || existingFs.getStatus() == FinalSettlementStatus.PENDING_APPROVAL) {
                    syncSettlementAssetRecoveries(existingFs, c.getId());
                    recomputeSettlementNet(existingFs);
                }
                settlementDto = toSettlementDto(existingFs);
            } else {
                OffboardingFinalSettlement preview = OffboardingFinalSettlement.builder()
                        .company(c.getCompany())
                        .offboardingCase(c)
                        .membership(c.getMembership())
                        .noticePeriodRecovery(c.getNoticeBuyoutAmount() != null ? c.getNoticeBuyoutAmount() : BigDecimal.ZERO)
                        .status(FinalSettlementStatus.DRAFT)
                        .build();
                syncSettlementAssetRecoveries(preview, c.getId());
                recomputeSettlementNet(preview);
                settlementDto = toSettlementDto(preview);
            }
        }
        List<OffboardingDocumentDto> docsDto = includeDetails
                ? documentRepository.findAllByOffboardingCaseIdOrderByGeneratedAtDesc(c.getId()).stream().map(this::toDocumentDto).toList()
                : null;
        List<ResignationTimelineStepDto> timelineDto = includeDetails
                ? buildResignationTimeline(
                        c.getResignationRequestId() != null ? resignationRepository.findById(c.getResignationRequestId()).orElse(null) : null,
                        c)
                : null;

        return OffboardingCaseDto.builder()
                .id(c.getId())
                .membershipId(c.getMembership().getId())
                .employeeUserId(c.getEmployeeUser().getId())
                .employeeIdCode(c.getEmployeeIdCode())
                .employeeName(c.getEmployeeName())
                .employeeEmail(c.getEmployeeEmail())
                .departmentName(c.getDepartmentName())
                .designation(c.getDesignation())
                .reportingManagerId(c.getReportingManager() != null ? c.getReportingManager().getId() : null)
                .reportingManagerName(c.getReportingManagerName())
                .exitType(c.getExitType())
                .exitReason(c.getExitReason())
                .resignationDate(c.getResignationDate())
                .proposedLastWorkingDay(c.getProposedLastWorkingDay())
                .actualLastWorkingDay(c.getActualLastWorkingDay())
                .noticePeriodDays(c.getNoticePeriodDays())
                .noticePeriodNotes(c.getNoticePeriodNotes())
                .hrRemarks(c.getHrRemarks())
                .status(c.getStatus())
                .initiatedByName(c.getInitiatedBy() != null ? c.getInitiatedBy().getFullName() : null)
                .initiatedAt(c.getInitiatedAt())
                .completedByName(c.getCompletedBy() != null ? c.getCompletedBy().getFullName() : null)
                .completedAt(c.getCompletedAt())
                .totalTasks(totalTasks)
                .completedTasks(completedTasks)
                .mandatoryTasks(mandatoryTasks)
                .completedMandatoryTasks(completedMandatory)
                .completedRequirements(progress.completedRequirements())
                .totalRequirements(progress.totalRequirements())
                .completionPercentage(pct)
                .totalAssets(assets.size())
                .pendingAssets(pendingAssets)
                .returnedAssets(returnedAssets)
                .awaitingInspectionAssets(awaitingInspAssets)
                .damagedAssets(damagedAssets)
                .missingAssets(missingAssets)
                .pendingRecoveryCharges(pendingRecoveries)
                .settledRecoveryCharges(settledRecoveries)
                .assetClearanceStatus(c.getAssetClearanceStatus())
                .assetClearanceApprovedByName(c.getAssetClearanceApprovedBy() != null ? c.getAssetClearanceApprovedBy().getFullName() : null)
                .assetClearanceApprovedAt(c.getAssetClearanceApprovedAt())
                .assetClearanceRemarks(c.getAssetClearanceRemarks())
                .readyForCompletion(ready)
                .blockingReasons(blockingReasons)
                .resignationRequestId(c.getResignationRequestId())
                .resignationAcceptedAt(c.getResignationAcceptedAt())
                .noticePeriodStartDate(c.getNoticePeriodStartDate())
                .approvedLastWorkingDay(effLwd)
                .remainingNoticeDays(remainingNotice)
                .noticePeriodCompleted(noticeDone)
                .earlyReleaseRequested(c.isEarlyReleaseRequested())
                .earlyReleaseApproved(c.isEarlyReleaseApproved())
                .noticeWaived(c.isNoticeWaived())
                .noticeWaiverReason(c.getNoticeWaiverReason())
                .noticeBuyoutAmount(c.getNoticeBuyoutAmount())
                .hrOwnerName(c.getHrOwner() != null ? c.getHrOwner().getFullName() : null)
                .nonResignationExit(c.isNonResignationExit())
                .exceptionAuthorizationReason(c.getExceptionAuthorizationReason())
                .cancellationReason(c.getCancellationReason())
                .departmentClearances(includeDetails ? buildDepartmentClearances(tasks) : null)
                .exitInterview(exitInterviewDto)
                .finalSettlement(settlementDto)
                .documents(docsDto)
                .timeline(timelineDto)
                .tasks(includeDetails ? tasks.stream().map(this::toTaskDto).toList() : null)
                .assetReturns(includeDetails ? assets.stream().map(ar -> toAssetReturnDto(ar, recByReturnId.get(ar.getId()))).toList() : null)
                .assetRecoveries(includeDetails ? recoveries.stream().map(this::toRecoveryDto).toList() : null)
                .build();
    }

    private ExitInterviewDto toExitInterviewDto(OffboardingExitInterview ei, boolean includeConfidential) {
        return ExitInterviewDto.builder()
                .id(ei.getId())
                .offboardingCaseId(ei.getOffboardingCase().getId())
                .scheduledAt(ei.getScheduledAt())
                .conductedAt(ei.getConductedAt())
                .interviewerUserId(ei.getInterviewerUser() != null ? ei.getInterviewerUser().getId() : null)
                .interviewerName(ei.getInterviewerName())
                .reasonForLeaving(ei.getReasonForLeaving())
                .satisfactionRating(ei.getSatisfactionRating())
                .wouldRecommend(ei.getWouldRecommend())
                .employeeFeedback(ei.getEmployeeFeedback())
                .confidentialHrComments(includeConfidential ? ei.getConfidentialHrComments() : null)
                .status(ei.getStatus())
                .build();
    }

    private FinalSettlementDto toSettlementDto(OffboardingFinalSettlement fs) {
        UUID caseId = fs.getOffboardingCase().getId();
        List<OffboardingAssetRecovery> recs = recoveryRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(caseId);
        List<SettlementRecoveryItemDto> breakdown = recs.stream().map(r -> {
            boolean included = isRecoveryIncludedInSettlement(r, fs.getPayrollRecordId());
            if (fs.getStatus() == FinalSettlementStatus.PAID && r.getRecoveryMethod() == RecoveryMethod.FINAL_SETTLEMENT) {
                included = true;
            }
            String note;
            if (r.getPaymentStatus() == RecoveryPaymentStatus.PAID && r.getRecoveryMethod() != RecoveryMethod.FINAL_SETTLEMENT) {
                note = "Already paid via " + (r.getRecoveryMethod() != null ? r.getRecoveryMethod().name().replace('_', ' ') : "direct payment") + " (not deducted again)";
            } else if (r.getChargeStatus() == RecoveryChargeStatus.WAIVED_ADJUSTED || r.getPaymentStatus() == RecoveryPaymentStatus.ADJUSTED) {
                note = "Waived / adjusted (not deducted)";
            } else if (r.getChargeStatus() == RecoveryChargeStatus.PENDING_APPROVAL) {
                note = "Pending approval";
            } else if (r.getRecoveryMethod() == RecoveryMethod.SALARY_DEDUCTION && r.getPayrollRecordId() != null && r.getPayrollRecordId().equals(fs.getPayrollRecordId())) {
                note = "Already deducted in linked payroll record";
            } else if (included) {
                note = "Included in Final Settlement";
            } else {
                note = r.getChargeStatus().name();
            }
            return SettlementRecoveryItemDto.builder()
                    .recoveryId(r.getId())
                    .assetId(r.getAsset().getId())
                    .assetCode(r.getAsset().getAssetCode())
                    .assetName(r.getAsset().getName())
                    .condition(r.getAsset().getCondition() != null ? r.getAsset().getCondition().name() : null)
                    .reason(r.getReason())
                    .originalAssetValue(r.getOriginalAssetValue())
                    .recoveryAmount(r.getRecoveryAmount())
                    .chargeStatus(r.getChargeStatus())
                    .paymentStatus(r.getPaymentStatus())
                    .recoveryMethod(r.getRecoveryMethod())
                    .includedInSettlement(included)
                    .statusNote(note)
                    .build();
        }).toList();

        return FinalSettlementDto.builder()
                .id(fs.getId())
                .offboardingCaseId(caseId)
                .payrollRecordId(fs.getPayrollRecordId())
                .outstandingSalary(fs.getOutstandingSalary())
                .unpaidSalary(fs.getUnpaidSalary())
                .leaveEncashment(fs.getLeaveEncashment())
                .approvedReimbursements(fs.getApprovedReimbursements())
                .noticePeriodRecovery(fs.getNoticePeriodRecovery())
                .assetRecoveryCharges(fs.getAssetRecoveryCharges())
                .otherRecoveries(fs.getOtherRecoveries())
                .applicableDeductions(fs.getApplicableDeductions())
                .pendingUnverifiedCharges(fs.getPendingUnverifiedCharges())
                .netFinalSettlement(fs.getNetFinalSettlement())
                .status(fs.getStatus())
                .remarks(fs.getRemarks())
                .approvedByName(fs.getApprovedBy() != null ? fs.getApprovedBy().getFullName() : null)
                .approvedAt(fs.getApprovedAt())
                .paidByName(fs.getPaidBy() != null ? fs.getPaidBy().getFullName() : null)
                .paymentDate(fs.getPaymentDate())
                .transactionReference(fs.getTransactionReference())
                .assetRecoveryBreakdown(breakdown)
                .build();
    }

    private OffboardingDocumentDto toDocumentDto(OffboardingDocument d) {
        return OffboardingDocumentDto.builder()
                .id(d.getId())
                .offboardingCaseId(d.getOffboardingCase() != null ? d.getOffboardingCase().getId() : null)
                .resignationRequestId(d.getResignationRequest() != null ? d.getResignationRequest().getId() : null)
                .documentType(d.getDocumentType())
                .title(d.getTitle())
                .description(d.getDescription())
                .category(d.getCategory())
                .uploadDate(d.getUploadDate() != null ? d.getUploadDate() : (d.getGeneratedAt() != null ? d.getGeneratedAt().atZone(java.time.ZoneOffset.UTC).toLocalDate() : null))
                .filename(d.getFilename())
                .contentType(d.getContentType())
                .fileSize(d.getFileSize() != null ? d.getFileSize() : (d.getContentText() != null ? (long) d.getContentText().length() : 0L))
                .uploaded(d.isUploaded())
                .generatedByName(d.getGeneratedBy() != null ? d.getGeneratedBy().getFullName() : null)
                .generatedAt(d.getGeneratedAt())
                .replacedAt(d.getReplacedAt())
                .build();
    }

    private OffboardingTaskDto toTaskDto(OffboardingTask t) {
        OffboardingCase c = t.getOffboardingCase();
        return OffboardingTaskDto.builder()
                .id(t.getId())
                .offboardingCaseId(c.getId())
                .employeeName(c.getEmployeeName())
                .employeeIdCode(c.getEmployeeIdCode())
                .departmentName(c.getDepartmentName())
                .designation(c.getDesignation())
                .proposedLastWorkingDay(c.getProposedLastWorkingDay())
                .category(t.getCategory())
                .title(t.getTitle())
                .description(t.getDescription())
                .mandatory(t.isMandatory())
                .approvalRequired(t.isApprovalRequired())
                .assignedDepartment(t.getAssignedDepartment())
                .assignedToUserId(t.getAssignedToUser() != null ? t.getAssignedToUser().getId() : null)
                .assignedToName(t.getAssignedToUser() != null ? t.getAssignedToUser().getFullName() : null)
                .assignedToMembershipId(t.getAssignedToMembership() != null ? t.getAssignedToMembership().getId() : null)
                .dueDate(t.getDueDate())
                .status(t.getStatus())
                .remarks(t.getRemarks())
                .supportingDocumentName(t.getSupportingDocumentName())
                .supportingDocumentUrl(t.getSupportingDocumentUrl())
                .completedByName(t.getCompletedBy() != null ? t.getCompletedBy().getFullName() : null)
                .completedAt(t.getCompletedAt())
                .approvedByName(t.getApprovedBy() != null ? t.getApprovedBy().getFullName() : null)
                .approvedAt(t.getApprovedAt())
                .approvalNotes(t.getApprovalNotes())
                .rejectedReason(t.getRejectedReason())
                .sortOrder(t.getSortOrder())
                .build();
    }

    private OffboardingAssetReturnDto toAssetReturnDto(OffboardingAssetReturn ar) {
        return toAssetReturnDto(ar, recoveryRepository.findByAssetReturnId(ar.getId()).orElse(null));
    }

    private OffboardingAssetReturnDto toAssetReturnDto(OffboardingAssetReturn ar, OffboardingAssetRecovery rec) {
        Asset asset = ar.getAsset();
        return OffboardingAssetReturnDto.builder()
                .id(ar.getId())
                .offboardingCaseId(ar.getOffboardingCase().getId())
                .allocationId(ar.getAllocation().getId())
                .assetId(asset.getId())
                .assetCode(asset.getAssetCode())
                .assetName(asset.getName())
                .category(asset.getCategory())
                .serialNumber(asset.getSerialNumber())
                .allocationDate(ar.getAllocation().getAllocationDate())
                .conditionAtAllocation(ar.getConditionAtAllocation() != null ? ar.getConditionAtAllocation() : ar.getAllocation().getConditionAtAllocation())
                .currentAssetStatus(asset.getStatus())
                .estimatedAssetValue(asset.getPurchaseCost())
                .returnStatus(ar.getReturnStatus())
                .returnDate(ar.getReturnDate())
                .remarks(ar.getRemarks())
                .confirmedByName(ar.getConfirmedBy() != null ? ar.getConfirmedBy().getFullName() : null)
                .confirmedAt(ar.getConfirmedAt())
                .inspectionStatus(ar.getInspectionStatus())
                .inspectedCondition(ar.getInspectedCondition())
                .inspectionNotes(ar.getInspectionNotes())
                .damageDescription(ar.getDamageDescription())
                .estimatedRepairCost(ar.getEstimatedRepairCost())
                .applicableRecoveryAmount(rec != null ? rec.getRecoveryAmount() : BigDecimal.ZERO)
                .employeeHandoverNotes(ar.getEmployeeHandoverNotes())
                .employeeSubmittedAt(ar.getEmployeeSubmittedAt())
                .inspectedByName(ar.getInspectedBy() != null ? ar.getInspectedBy().getFullName() : null)
                .inspectedAt(ar.getInspectedAt())
                .evidenceFilename(ar.getEvidenceFilename())
                .hasEvidence(ar.getEvidenceData() != null && ar.getEvidenceData().length > 0)
                .build();
    }

    private OffboardingAssetRecoveryDto toRecoveryDto(OffboardingAssetRecovery rec) {
        List<OffboardingRecoveryTransactionDto> txs = recoveryTransactionRepository
                .findAllByRecoveryIdOrderByRecordedAtDesc(rec.getId())
                .stream()
                .map(tx -> OffboardingRecoveryTransactionDto.builder()
                        .id(tx.getId())
                        .recoveryMethod(tx.getRecoveryMethod())
                        .amount(tx.getAmount())
                        .transactionReference(tx.getTransactionReference())
                        .payrollRecordId(tx.getPayrollRecordId())
                        .payrollAdjustmentId(tx.getPayrollAdjustmentId())
                        .notes(tx.getNotes())
                        .recordedByName(tx.getRecordedBy() != null ? tx.getRecordedBy().getFullName() : null)
                        .recordedAt(tx.getRecordedAt())
                        .build())
                .toList();
        return OffboardingAssetRecoveryDto.builder()
                .id(rec.getId())
                .offboardingCaseId(rec.getOffboardingCase().getId())
                .assetReturnId(rec.getAssetReturn().getId())
                .assetId(rec.getAsset().getId())
                .assetCode(rec.getAsset().getAssetCode())
                .assetName(rec.getAsset().getName())
                .serialNumber(rec.getAsset().getSerialNumber())
                .reason(rec.getReason())
                .description(rec.getDescription())
                .originalAssetValue(rec.getOriginalAssetValue())
                .estimatedRepairCost(rec.getEstimatedRepairCost())
                .recoveryAmount(rec.getRecoveryAmount())
                .recoveryMethod(rec.getRecoveryMethod())
                .chargeStatus(rec.getChargeStatus())
                .paymentStatus(rec.getPaymentStatus())
                .amountApprovedByName(rec.getAmountApprovedBy() != null ? rec.getAmountApprovedBy().getFullName() : null)
                .amountApprovedAt(rec.getAmountApprovedAt())
                .approvalRemarks(rec.getApprovalRemarks())
                .settledByName(rec.getSettledBy() != null ? rec.getSettledBy().getFullName() : null)
                .settledAt(rec.getSettledAt())
                .recoveryDate(rec.getRecoveryDate())
                .settlementReference(rec.getSettlementReference())
                .payrollRecordId(rec.getPayrollRecordId())
                .payrollAdjustmentId(rec.getPayrollAdjustmentId())
                .transactions(txs)
                .build();
    }

    private ChecklistTemplateItemDto toTemplateDto(OffboardingChecklistTemplate t) {
        return ChecklistTemplateItemDto.builder()
                .id(t.getId())
                .category(t.getCategory())
                .title(t.getTitle())
                .description(t.getDescription())
                .mandatory(t.isMandatory())
                .approvalRequired(t.isApprovalRequired())
                .assignedDepartment(t.getAssignedDepartment())
                .defaultAssigneeUserId(t.getDefaultAssigneeUser() != null ? t.getDefaultAssigneeUser().getId() : null)
                .defaultAssigneeName(t.getDefaultAssigneeUser() != null ? t.getDefaultAssigneeUser().getFullName() : null)
                .dueDaysBeforeLwd(t.getDueDaysBeforeLwd())
                .sortOrder(t.getSortOrder())
                .enabled(t.isEnabled())
                .build();
    }
}
