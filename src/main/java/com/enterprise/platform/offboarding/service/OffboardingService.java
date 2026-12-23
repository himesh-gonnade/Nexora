package com.enterprise.platform.offboarding.service;

import com.enterprise.platform.assets.dto.AssetDtos.ReturnAssetRequest;
import com.enterprise.platform.assets.model.Asset;
import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.assets.model.AssetEnums.AllocationStatus;
import com.enterprise.platform.assets.model.AssetEnums.AssetCondition;
import com.enterprise.platform.assets.model.AssetEnums.AssetStatus;
import com.enterprise.platform.assets.model.AssetHistory;
import com.enterprise.platform.assets.repo.AssetAllocationRepository;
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
import com.enterprise.platform.offboarding.dto.OffboardingDtos.*;
import com.enterprise.platform.offboarding.model.*;
import com.enterprise.platform.offboarding.model.OffboardingEnums.*;
import com.enterprise.platform.offboarding.repo.*;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OffboardingService {

    private static final Set<OffboardingStatus> ACTIVE_CASE_STATUSES = EnumSet.of(
            OffboardingStatus.INITIATED,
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
    private final AssetAllocationRepository assetAllocationRepository;
    private final AssetRepository assetRepository;
    private final AssetHistoryRepository assetHistoryRepository;
    private final AssetService assetService;
    private final AuditService auditService;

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
        if (req.getResignationDate() != null && req.getProposedLastWorkingDay() != null
                && req.getProposedLastWorkingDay().isBefore(req.getResignationDate())) {
            throw ApiException.badRequest("Proposed last working day cannot be earlier than resignation date");
        }

        ensureDefaultChecklistSeeded(company);
        User actorUser = userRepository.findById(actor.getId()).orElse(null);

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
                .proposedLastWorkingDay(req.getProposedLastWorkingDay())
                .actualLastWorkingDay(req.getActualLastWorkingDay())
                .noticePeriodDays(req.getNoticePeriodDays())
                .noticePeriodNotes(req.getNoticePeriodNotes())
                .hrRemarks(req.getHrRemarks())
                .status(OffboardingStatus.INITIATED)
                .initiatedBy(actorUser)
                .initiatedAt(Instant.now())
                .build());

        // Instantiate configurable checklist tasks
        List<OffboardingChecklistTemplate> templates =
                templateRepository.findAllByCompanyIdAndEnabledTrueOrderByCategoryAscSortOrderAscCreatedAtAsc(companyId);
        LocalDate baseLwd = req.getProposedLastWorkingDay() != null ? req.getProposedLastWorkingDay() : LocalDate.now().plusDays(14);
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

        // Sync currently allocated assets from Asset Management (no duplicate asset DB)
        List<AssetAllocation> allocations = assetAllocationRepository.findAllByCompanyIdAndMembershipIdOrderByCreatedAtDesc(
                companyId, membership.getId());
        for (AssetAllocation alloc : allocations) {
            if (alloc.getStatus() == AllocationStatus.ACTIVE
                    || alloc.getStatus() == AllocationStatus.RESERVED
                    || alloc.getStatus() == AllocationStatus.RETURN_REQUESTED) {
                assetReturnRepository.save(OffboardingAssetReturn.builder()
                        .company(company)
                        .offboardingCase(savedCase)
                        .allocation(alloc)
                        .asset(alloc.getAsset())
                        .returnStatus(AssetReturnStatus.PENDING)
                        .build());
            }
        }

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_INITIATED", "OFFBOARDING_CASE", savedCase.getId().toString(),
                "Initiated off-boarding for " + savedCase.getEmployeeName() + " (" + req.getExitType() + ")", null);
        return toCaseDto(savedCase, true);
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

    @Transactional(readOnly = true)
    public OffboardingCaseDto getCase(UUID caseId) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        return toCaseDto(c, true);
    }

    @Transactional(readOnly = true)
    public OffboardingCaseDto getMyOffboarding(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        return caseRepository.findFirstByCompanyIdAndEmployeeUserIdOrderByCreatedAtDesc(companyId, actor.getId())
                .map(c -> toCaseDto(c, true))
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
        OffboardingCase c = caseRepository.findByIdAndCompanyId(caseId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding case not found"));
        if (c.getStatus() == OffboardingStatus.COMPLETED) {
            throw ApiException.badRequest("Off-boarding is already completed");
        }
        if (c.getStatus() == OffboardingStatus.CANCELLED) {
            throw ApiException.badRequest("Cancelled off-boarding case cannot be completed");
        }

        List<OffboardingTask> tasks = taskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(caseId);
        List<String> blockingTasks = new ArrayList<>();
        for (OffboardingTask t : tasks) {
            if (!t.isMandatory()) continue;
            if (t.isApprovalRequired()) {
                if (t.getStatus() != OffboardingTaskStatus.APPROVED) {
                    blockingTasks.add(t.getTitle() + " (requires approval)");
                }
            } else if (!DONE_TASK_STATUSES.contains(t.getStatus())) {
                blockingTasks.add(t.getTitle());
            }
        }
        if (!blockingTasks.isEmpty()) {
            throw ApiException.badRequest("Cannot complete off-boarding. Pending mandatory tasks/approvals: "
                    + String.join(", ", blockingTasks));
        }

        List<OffboardingAssetReturn> assetReturns = assetReturnRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(caseId);
        long pendingAssets = assetReturns.stream().filter(a -> a.getReturnStatus() == AssetReturnStatus.PENDING).count();
        if (pendingAssets > 0) {
            throw ApiException.badRequest("Cannot complete off-boarding. " + pendingAssets + " allocated asset(s) still pending return confirmation.");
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
    // Asset Return Integration (Uses Existing Asset Management Tables)
    // -------------------------------------------------------------------------
    @Transactional
    public OffboardingAssetReturnDto updateAssetReturn(UUID assetReturnId, UpdateAssetReturnRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingAssetReturn ar = assetReturnRepository.findByIdAndCompanyId(assetReturnId, companyId)
                .orElseThrow(() -> ApiException.notFound("Off-boarding asset return record not found"));
        AssetAllocation alloc = ar.getAllocation();
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        LocalDate returnDate = req.getReturnDate() != null ? req.getReturnDate() : LocalDate.now();

        if (req.getReturnStatus() == AssetReturnStatus.RETURNED) {
            if (alloc.getStatus() == AllocationStatus.ACTIVE
                    || alloc.getStatus() == AllocationStatus.RESERVED
                    || alloc.getStatus() == AllocationStatus.RETURN_REQUESTED) {
                ReturnAssetRequest r = new ReturnAssetRequest();
                r.setConditionAtReturn(AssetCondition.GOOD);
                r.setReturnDate(returnDate);
                r.setReturnNotes(req.getRemarks());
                r.setRequiresMaintenance(false);
                assetService.returnAsset(alloc.getId(), r, actor);
            }
            ar.setReturnStatus(AssetReturnStatus.RETURNED);
            ar.setReturnDate(returnDate);
            ar.setConfirmedBy(actorUser);
            ar.setConfirmedAt(Instant.now());
        } else if (req.getReturnStatus() == AssetReturnStatus.DAMAGED) {
            if (alloc.getStatus() == AllocationStatus.ACTIVE
                    || alloc.getStatus() == AllocationStatus.RESERVED
                    || alloc.getStatus() == AllocationStatus.RETURN_REQUESTED) {
                ReturnAssetRequest r = new ReturnAssetRequest();
                r.setConditionAtReturn(AssetCondition.DAMAGED);
                r.setReturnDate(returnDate);
                r.setReturnNotes(req.getRemarks());
                r.setRequiresMaintenance(true);
                assetService.returnAsset(alloc.getId(), r, actor);
            }
            ar.setReturnStatus(AssetReturnStatus.DAMAGED);
            ar.setReturnDate(returnDate);
            ar.setConfirmedBy(actorUser);
            ar.setConfirmedAt(Instant.now());
        } else if (req.getReturnStatus() == AssetReturnStatus.LOST) {
            Asset asset = assetRepository.findByIdAndCompanyIdForUpdate(ar.getAsset().getId(), companyId)
                    .orElseThrow(() -> ApiException.notFound("Asset not found"));
            if (alloc.getStatus() == AllocationStatus.ACTIVE
                    || alloc.getStatus() == AllocationStatus.RESERVED
                    || alloc.getStatus() == AllocationStatus.RETURN_REQUESTED) {
                alloc.setStatus(AllocationStatus.RETURNED);
                alloc.setActualReturnDate(returnDate);
                alloc.setReturnNotes("Marked LOST during off-boarding" + (req.getRemarks() != null ? ": " + req.getRemarks() : ""));
                alloc.setReturnedBy(actorUser);
                assetAllocationRepository.save(alloc);
            }
            asset.setStatus(AssetStatus.RETIRED);
            assetRepository.save(asset);
            assetHistoryRepository.save(AssetHistory.builder()
                    .company(asset.getCompany())
                    .asset(asset)
                    .membership(alloc.getMembership())
                    .actorUser(actorUser)
                    .action("ASSET_LOST_OFFBOARDING")
                    .details("Asset " + asset.getAssetCode() + " marked LOST during off-boarding")
                    .build());
            ar.setReturnStatus(AssetReturnStatus.LOST);
            ar.setReturnDate(returnDate);
            ar.setConfirmedBy(actorUser);
            ar.setConfirmedAt(Instant.now());
        } else {
            ar.setReturnStatus(AssetReturnStatus.PENDING);
            ar.setReturnDate(null);
            ar.setConfirmedBy(null);
            ar.setConfirmedAt(null);
        }

        ar.setRemarks(req.getRemarks());
        OffboardingAssetReturn saved = assetReturnRepository.save(ar);
        refreshCaseProgressStatus(saved.getOffboardingCase());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "OFFBOARDING_ASSET_RETURN_UPDATED", "OFFBOARDING_ASSET_RETURN", saved.getId().toString(),
                "Asset " + saved.getAsset().getAssetCode() + " marked " + saved.getReturnStatus(), null);
        return toAssetReturnDto(saved);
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
    // Helpers & Mappers
    // -------------------------------------------------------------------------
    private void refreshCaseProgressStatus(OffboardingCase c) {
        if (c.getStatus() == OffboardingStatus.COMPLETED || c.getStatus() == OffboardingStatus.CANCELLED) {
            return;
        }
        List<OffboardingTask> tasks = taskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(c.getId());
        List<OffboardingAssetReturn> assets = assetReturnRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(c.getId());
        boolean anyProgress = tasks.stream().anyMatch(t -> t.getStatus() != OffboardingTaskStatus.PENDING)
                || assets.stream().anyMatch(a -> a.getReturnStatus() != AssetReturnStatus.PENDING);
        boolean allMandatoryDone = tasks.stream().filter(OffboardingTask::isMandatory).allMatch(t ->
                t.isApprovalRequired() ? t.getStatus() == OffboardingTaskStatus.APPROVED : DONE_TASK_STATUSES.contains(t.getStatus()));
        boolean allAssetsDone = assets.stream().noneMatch(a -> a.getReturnStatus() == AssetReturnStatus.PENDING);

        if (allMandatoryDone && allAssetsDone) {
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
        java.util.Map<UUID, List<OffboardingTask>> tasksByCase = taskRepository
                .findAllByOffboardingCaseIdInOrderBySortOrderAscCreatedAtAsc(caseIds)
                .stream()
                .collect(java.util.stream.Collectors.groupingBy(t -> t.getOffboardingCase().getId()));
        java.util.Map<UUID, List<OffboardingAssetReturn>> assetsByCase = assetReturnRepository
                .findAllByOffboardingCaseIdInOrderByCreatedAtAsc(caseIds)
                .stream()
                .collect(java.util.stream.Collectors.groupingBy(a -> a.getOffboardingCase().getId()));
        return cases.stream()
                .map(c -> toCaseDtoWithData(
                        c,
                        tasksByCase.getOrDefault(c.getId(), List.of()),
                        assetsByCase.getOrDefault(c.getId(), List.of()),
                        false))
                .toList();
    }

    private OffboardingCaseDto toCaseDto(OffboardingCase c, boolean includeDetails) {
        List<OffboardingTask> tasks = taskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(c.getId());
        List<OffboardingAssetReturn> assets = assetReturnRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(c.getId());
        return toCaseDtoWithData(c, tasks, assets, includeDetails);
    }

    private OffboardingCaseDto toCaseDtoWithData(
            OffboardingCase c,
            List<OffboardingTask> tasks,
            List<OffboardingAssetReturn> assets,
            boolean includeDetails) {

        int totalTasks = tasks.size();
        int completedTasks = (int) tasks.stream().filter(t ->
                t.isApprovalRequired() ? t.getStatus() == OffboardingTaskStatus.APPROVED : DONE_TASK_STATUSES.contains(t.getStatus())).count();
        int mandatoryTasks = (int) tasks.stream().filter(OffboardingTask::isMandatory).count();
        int completedMandatory = (int) tasks.stream().filter(OffboardingTask::isMandatory).filter(t ->
                t.isApprovalRequired() ? t.getStatus() == OffboardingTaskStatus.APPROVED : DONE_TASK_STATUSES.contains(t.getStatus())).count();
        int pct = totalTasks == 0 ? 100 : (int) Math.round((completedTasks * 100.0) / totalTasks);

        int pendingAssets = (int) assets.stream().filter(a -> a.getReturnStatus() == AssetReturnStatus.PENDING).count();
        boolean ready = completedMandatory == mandatoryTasks && pendingAssets == 0 && c.getStatus() != OffboardingStatus.COMPLETED;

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
                .completionPercentage(pct)
                .totalAssets(assets.size())
                .pendingAssets(pendingAssets)
                .readyForCompletion(ready)
                .tasks(includeDetails ? tasks.stream().map(this::toTaskDto).toList() : null)
                .assetReturns(includeDetails ? assets.stream().map(this::toAssetReturnDto).toList() : null)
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
                .returnStatus(ar.getReturnStatus())
                .returnDate(ar.getReturnDate())
                .remarks(ar.getRemarks())
                .confirmedByName(ar.getConfirmedBy() != null ? ar.getConfirmedBy().getFullName() : null)
                .confirmedAt(ar.getConfirmedAt())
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
