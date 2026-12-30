package com.enterprise.platform;

import com.enterprise.platform.assets.dto.AssetDtos.ReturnAssetRequest;
import com.enterprise.platform.assets.model.Asset;
import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.assets.model.AssetEnums.AllocationStatus;
import com.enterprise.platform.assets.model.AssetEnums.AssetCondition;
import com.enterprise.platform.assets.model.AssetEnums.AssetStatus;
import com.enterprise.platform.assets.repo.AssetAllocationRepository;
import com.enterprise.platform.assets.repo.AssetHistoryRepository;
import com.enterprise.platform.assets.repo.AssetRepository;
import com.enterprise.platform.assets.service.AssetService;
import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.*;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.exception.ErrorCode;
import com.enterprise.platform.offboarding.dto.OffboardingDtos.*;
import com.enterprise.platform.offboarding.model.*;
import com.enterprise.platform.offboarding.model.OffboardingEnums.*;
import com.enterprise.platform.offboarding.repo.*;
import com.enterprise.platform.offboarding.service.OffboardingNotificationService;
import com.enterprise.platform.offboarding.service.OffboardingService;
import com.enterprise.platform.onboarding.BankEncryptionUtil;
import com.enterprise.platform.onboarding.OnboardingRecordRepository;
import com.enterprise.platform.onboarding.PayrollOnboardingDetailsRepository;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import com.enterprise.platform.workforce.dto.WorkforceDtos.*;
import com.enterprise.platform.workforce.model.*;
import com.enterprise.platform.workforce.model.WorkforceEnums.*;
import com.enterprise.platform.workforce.repo.*;
import com.enterprise.platform.workforce.service.WorkforceAttendanceService;
import com.enterprise.platform.workforce.service.WorkforcePayrollService;
import com.enterprise.platform.workforce.service.WorkforceProjectService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NexoraEnhancementsV2UnitTests {

    @Mock private CompanyRepository companyRepository;
    @Mock private CompanyMembershipRepository membershipRepository;
    @Mock private UserRepository userRepository;
    @Mock private WfProjectRepository projectRepository;
    @Mock private WfProjectMemberRepository memberRepository;
    @Mock private WfProjectTaskRepository taskRepository;
    @Mock private WfProjectTaskAssigneeRepository taskAssigneeRepository;
    @Mock private WfProjectMilestoneRepository milestoneRepository;
    @Mock private WfProjectMilestoneAssigneeRepository milestoneAssigneeRepository;
    @Mock private WfProjectDocumentRepository documentRepository;
    @Mock private WfProjectActivityRepository activityRepository;
    @Mock private WfWorkReportEntryRepository workReportEntryRepository;
    @Mock private AuditService auditService;

    @Mock private OffboardingCaseRepository caseRepository;
    @Mock private OffboardingChecklistTemplateRepository templateRepository;
    @Mock private OffboardingTaskRepository obTaskRepository;
    @Mock private OffboardingAssetReturnRepository assetReturnRepository;
    @Mock private OffboardingAssetInspectionRepository inspectionRepository;
    @Mock private OffboardingAssetRecoveryRepository recoveryRepository;
    @Mock private OffboardingRecoveryTransactionRepository recoveryTransactionRepository;
    @Mock private OffboardingNotificationRepository notificationRepository;
    @Mock private OffboardingNotificationService notificationService;
    @Mock private OffboardingResignationRequestRepository resignationRepository;
    @Mock private OffboardingExitInterviewRepository exitInterviewRepository;
    @Mock private OffboardingFinalSettlementRepository finalSettlementRepository;
    @Mock private OffboardingDocumentRepository obDocumentRepository;
    @Mock private AssetAllocationRepository assetAllocationRepository;
    @Mock private AssetRepository assetRepository;
    @Mock private com.enterprise.platform.assets.repo.AssetDamageRepository assetDamageRepository;
    @Mock private AssetHistoryRepository assetHistoryRepository;
    @Mock private AssetService assetService;
    @Mock private com.enterprise.platform.workforce.repo.WfPayrollRecordRepository payrollRecordRepository;
    @Mock private com.enterprise.platform.workforce.repo.WfPayrollAdjustmentRepository payrollAdjustmentRepository;

    private WorkforceProjectService projectService;
    private OffboardingService offboardingService;

    private Company company;
    private User hrUser;
    private User emp1User;
    private User emp2User;
    private CompanyMembership emp1Mem;
    private CompanyMembership emp2Mem;
    private UserPrincipal hrPrincipal;

    @BeforeEach
    void setUp() {
        projectService = new WorkforceProjectService(
                companyRepository, membershipRepository, userRepository,
                projectRepository, memberRepository, taskRepository, taskAssigneeRepository,
                milestoneRepository, milestoneAssigneeRepository, documentRepository,
                activityRepository, workReportEntryRepository, auditService
        );
        offboardingService = new OffboardingService(
                companyRepository, membershipRepository, userRepository,
                caseRepository, templateRepository, obTaskRepository, assetReturnRepository,
                inspectionRepository, recoveryRepository, recoveryTransactionRepository,
                notificationRepository, notificationService,
                resignationRepository, exitInterviewRepository, finalSettlementRepository, obDocumentRepository,
                assetAllocationRepository, assetRepository, assetDamageRepository, assetHistoryRepository,
                assetService, auditService, payrollRecordRepository, payrollAdjustmentRepository
        );

        company = Company.builder().name("Nexora Corp").slug("nexora").status(CompanyStatus.ACTIVE).build();
        company.setId(UUID.randomUUID());
        TenantContext.setCompanyId(company.getId());

        hrUser = User.builder().email("hr@nexora.test").fullName("HR Lead").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        hrUser.setId(UUID.randomUUID());
        hrPrincipal = new UserPrincipal(hrUser, company.getId(), Set.of(), Set.of(), List.of(new SimpleGrantedAuthority("offboarding.cases.manage")));

        Department eng = Department.builder().company(company).name("Engineering").code("ENG").active(true).build();
        eng.setId(UUID.randomUUID());

        emp1User = User.builder().email("alice@nexora.test").fullName("Alice Dev").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        emp1User.setId(UUID.randomUUID());
        emp1Mem = CompanyMembership.builder()
                .company(company).user(emp1User).department(eng)
                .employeeId("EMP-001").designation("Senior Dev")
                .reportingManager(hrUser).status(MembershipStatus.ACTIVE).employmentStatus("ACTIVE")
                .build();
        emp1Mem.setId(UUID.randomUUID());

        emp2User = User.builder().email("bob@nexora.test").fullName("Bob QA").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        emp2User.setId(UUID.randomUUID());
        emp2Mem = CompanyMembership.builder()
                .company(company).user(emp2User).department(eng)
                .employeeId("EMP-002").designation("QA Lead")
                .reportingManager(hrUser).status(MembershipStatus.ACTIVE).employmentStatus("ACTIVE")
                .build();
        emp2Mem.setId(UUID.randomUUID());
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    void createTaskWithMultipleEmployees_deduplicatesAndSyncsAssignees() {
        WfProject project = WfProject.builder().company(company).name("ERP Revamp").build();
        project.setId(UUID.randomUUID());

        when(projectRepository.findByIdAndCompanyId(project.getId(), company.getId())).thenReturn(Optional.of(project));
        when(userRepository.findById(hrUser.getId())).thenReturn(Optional.of(hrUser));
        when(membershipRepository.findByIdAndCompanyId(emp1Mem.getId(), company.getId())).thenReturn(Optional.of(emp1Mem));
        when(membershipRepository.findByIdAndCompanyId(emp2Mem.getId(), company.getId())).thenReturn(Optional.of(emp2Mem));

        List<WfProjectTaskAssignee> storedAssignees = new ArrayList<>();
        when(taskRepository.save(any(WfProjectTask.class))).thenAnswer(inv -> {
            WfProjectTask t = inv.getArgument(0);
            if (t.getId() == null) t.setId(UUID.randomUUID());
            return t;
        });
        when(taskAssigneeRepository.save(any(WfProjectTaskAssignee.class))).thenAnswer(inv -> {
            WfProjectTaskAssignee a = inv.getArgument(0);
            if (a.getId() == null) a.setId(UUID.randomUUID());
            storedAssignees.add(a);
            return a;
        });
        when(taskAssigneeRepository.findAllByTaskIdOrderByAssignedAtAsc(any())).thenAnswer(inv -> storedAssignees);

        SaveProjectTaskRequest req = new SaveProjectTaskRequest();
        req.setTitle("Shared API Task");
        // Duplicate emp1Mem ID should be deduplicated
        req.setAssigneeMembershipIds(List.of(emp1Mem.getId(), emp2Mem.getId(), emp1Mem.getId()));
        req.setEstimatedHours(new BigDecimal("8"));

        ProjectTaskDto dto = projectService.createTask(project.getId(), req, hrPrincipal);

        assertThat(dto.getAssigneeMembershipIds()).containsExactly(emp1Mem.getId(), emp2Mem.getId());
        assertThat(dto.getAssignees()).hasSize(2);
        assertThat(dto.getAssigneeName()).isEqualTo("Alice Dev, Bob QA");
    }

    @Test
    void createMilestoneWithMultipleEmployees_storesDistinctAssignees() {
        WfProject project = WfProject.builder().company(company).name("ERP Revamp").build();
        project.setId(UUID.randomUUID());

        when(projectRepository.findByIdAndCompanyId(project.getId(), company.getId())).thenReturn(Optional.of(project));
        when(membershipRepository.findByIdAndCompanyId(emp1Mem.getId(), company.getId())).thenReturn(Optional.of(emp1Mem));
        when(membershipRepository.findByIdAndCompanyId(emp2Mem.getId(), company.getId())).thenReturn(Optional.of(emp2Mem));

        List<WfProjectMilestoneAssignee> stored = new ArrayList<>();
        when(milestoneRepository.save(any(WfProjectMilestone.class))).thenAnswer(inv -> {
            WfProjectMilestone m = inv.getArgument(0);
            if (m.getId() == null) m.setId(UUID.randomUUID());
            return m;
        });
        when(milestoneAssigneeRepository.save(any(WfProjectMilestoneAssignee.class))).thenAnswer(inv -> {
            WfProjectMilestoneAssignee a = inv.getArgument(0);
            if (a.getId() == null) a.setId(UUID.randomUUID());
            stored.add(a);
            return a;
        });
        when(milestoneAssigneeRepository.findAllByMilestoneIdOrderByAssignedAtAsc(any())).thenAnswer(inv -> stored);

        SaveMilestoneRequest req = new SaveMilestoneRequest();
        req.setTitle("Release 1.0");
        req.setAmount(new BigDecimal("2500"));
        req.setMembershipIds(List.of(emp1Mem.getId(), emp2Mem.getId(), emp2Mem.getId()));

        MilestoneDto dto = projectService.saveMilestone(project.getId(), req, hrPrincipal);

        assertThat(dto.getMembershipIds()).containsExactly(emp1Mem.getId(), emp2Mem.getId());
        assertThat(dto.getAssignees()).hasSize(2);
        assertThat(dto.getEmployeeName()).isEqualTo("Alice Dev, Bob QA");
    }

    @Test
    void offboardingWorkflow_autoFetchesEmployeeAndAssets_enforcesClearanceAndMarksExited() {
        when(companyRepository.findById(company.getId())).thenReturn(Optional.of(company));
        when(membershipRepository.findByIdAndCompanyId(emp1Mem.getId(), company.getId())).thenReturn(Optional.of(emp1Mem));
        when(caseRepository.existsByCompanyIdAndMembershipIdAndStatusIn(eq(company.getId()), eq(emp1Mem.getId()), any())).thenReturn(false);
        when(templateRepository.countByCompanyId(company.getId())).thenReturn(1L);
        when(userRepository.findById(hrUser.getId())).thenReturn(Optional.of(hrUser));

        OffboardingChecklistTemplate tpl = OffboardingChecklistTemplate.builder()
                .company(company)
                .category(OffboardingCategory.IT_SECURITY)
                .title("Revoke VPN Access")
                .mandatory(true)
                .approvalRequired(true)
                .assignedDepartment(OffboardingDepartment.IT)
                .dueDaysBeforeLwd(0)
                .sortOrder(1)
                .enabled(true)
                .build();
        tpl.setId(UUID.randomUUID());
        when(templateRepository.findAllByCompanyIdAndEnabledTrueOrderByCategoryAscSortOrderAscCreatedAtAsc(company.getId()))
                .thenReturn(List.of(tpl));

        Asset laptop = Asset.builder().company(company).assetCode("LAP-01").name("ThinkPad X1").category("LAPTOP").status(AssetStatus.ALLOCATED).condition(AssetCondition.GOOD).build();
        laptop.setId(UUID.randomUUID());
        AssetAllocation alloc = AssetAllocation.builder().company(company).asset(laptop).membership(emp1Mem).allocationDate(LocalDate.now().minusMonths(3)).status(AllocationStatus.ACTIVE).build();
        alloc.setId(UUID.randomUUID());
        when(assetAllocationRepository.findAllByCompanyIdAndMembershipIdOrderByCreatedAtDesc(company.getId(), emp1Mem.getId()))
                .thenReturn(List.of(alloc));

        List<OffboardingTask> savedTasks = new ArrayList<>();
        List<OffboardingAssetReturn> savedAssets = new ArrayList<>();
        when(caseRepository.save(any(OffboardingCase.class))).thenAnswer(inv -> {
            OffboardingCase c = inv.getArgument(0);
            if (c.getId() == null) c.setId(UUID.randomUUID());
            return c;
        });
        when(obTaskRepository.save(any(OffboardingTask.class))).thenAnswer(inv -> {
            OffboardingTask t = inv.getArgument(0);
            if (t.getId() == null) t.setId(UUID.randomUUID());
            savedTasks.add(t);
            return t;
        });
        when(assetReturnRepository.save(any(OffboardingAssetReturn.class))).thenAnswer(inv -> {
            OffboardingAssetReturn ar = inv.getArgument(0);
            if (ar.getId() == null) ar.setId(UUID.randomUUID());
            savedAssets.add(ar);
            return ar;
        });
        when(obTaskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(any())).thenAnswer(inv -> savedTasks);
        when(assetReturnRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(any())).thenAnswer(inv -> savedAssets);

        InitiateOffboardingRequest initReq = new InitiateOffboardingRequest();
        initReq.setMembershipId(emp1Mem.getId());
        initReq.setExitType(ExitType.RESIGNATION);
        initReq.setProposedLastWorkingDay(LocalDate.now().plusDays(7));

        OffboardingCaseDto initiated = offboardingService.initiateOffboarding(initReq, hrPrincipal);
        assertThat(initiated.getEmployeeName()).isEqualTo("Alice Dev");
        assertThat(initiated.getDepartmentName()).isEqualTo("Engineering");
        assertThat(initiated.getAssetReturns()).hasSize(1);
        assertThat(initiated.isReadyForCompletion()).isFalse();

        // Cannot complete before mandatory tasks and asset returns are resolved
        OffboardingCase caseEntity = OffboardingCase.builder()
                .company(company).membership(emp1Mem).employeeUser(emp1User)
                .employeeName("Alice Dev").exitType(ExitType.RESIGNATION).status(OffboardingStatus.IN_PROGRESS)
                .build();
        caseEntity.setId(initiated.getId());
        when(caseRepository.findByIdAndCompanyId(initiated.getId(), company.getId())).thenReturn(Optional.of(caseEntity));

        assertThatThrownBy(() -> offboardingService.completeOffboarding(initiated.getId(), new CompleteOffboardingRequest(), hrPrincipal))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Pending mandatory tasks");

        // Approve task & return asset
        OffboardingTask task = savedTasks.get(0);
        task.setStatus(OffboardingTaskStatus.APPROVED);
        OffboardingAssetReturn ar = savedAssets.get(0);
        when(assetReturnRepository.findByIdAndCompanyId(ar.getId(), company.getId())).thenReturn(Optional.of(ar));

        UpdateAssetReturnRequest arReq = new UpdateAssetReturnRequest();
        arReq.setReturnStatus(AssetReturnStatus.RETURNED);
        arReq.setReturnDate(LocalDate.now());
        offboardingService.updateAssetReturn(ar.getId(), arReq, hrPrincipal);
        verify(assetService).returnAsset(eq(alloc.getId()), any(ReturnAssetRequest.class), eq(hrPrincipal));

        CompleteOffboardingRequest compReq = new CompleteOffboardingRequest();
        compReq.setActualLastWorkingDay(LocalDate.now());
        OffboardingCaseDto completed = offboardingService.completeOffboarding(initiated.getId(), compReq, hrPrincipal);

        assertThat(completed.getStatus()).isEqualTo(OffboardingStatus.COMPLETED);
        assertThat(emp1Mem.getEmploymentStatus()).isEqualTo("EXITED");
        assertThat(emp1Mem.getStatus()).isEqualTo(MembershipStatus.INACTIVE);
    }

    @Test
    void tenantContext_requireCompanyId_throwsTenantDeniedWhenMissing() {
        TenantContext.clear();
        assertThatThrownBy(TenantContext::requireCompanyId)
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getErrorCode()).isEqualTo(ErrorCode.TENANT_ACCESS_DENIED));
    }

    @Test
    void bankEncryptionUtil_preservesLegacyFallbackDecryption() {
        String legacyKey = "nexora-default-bank-encryption-key";
        String newKey = "prod-dedicated-bank-key-64-chars-minimum-secret-value-for-aes-256";
        String encryptedWithLegacy = BankEncryptionUtil.encrypt("123456789012", legacyKey);
        assertThat(BankEncryptionUtil.decryptWithLegacyFallback(encryptedWithLegacy, newKey, legacyKey))
                .isEqualTo("123456789012");

        String encryptedWithNew = BankEncryptionUtil.encrypt("987654321098", newKey);
        assertThat(BankEncryptionUtil.decryptWithLegacyFallback(encryptedWithNew, newKey, legacyKey))
                .isEqualTo("987654321098");
    }

    @Test
    void crossTenantUserAssignment_rejectedInWorkforceProjectService() {
        UUID foreignUserId = UUID.randomUUID();
        when(companyRepository.findById(company.getId())).thenReturn(Optional.of(company));
        when(membershipRepository.findByUserIdAndCompanyIdWithRoles(foreignUserId, company.getId())).thenReturn(Optional.empty());

        SaveProjectRequest req = new SaveProjectRequest();
        req.setName("Cross-Tenant Test");
        req.setManagerUserId(foreignUserId);

        assertThatThrownBy(() -> projectService.createProject(req, hrPrincipal))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("does not belong to this company");
    }

    @Test
    void payrollProcessPeriod_linksApprovedMilestoneAndPreventsDuplicatePayout() {
        WfSalaryStructureRepository structureRepo = mock(WfSalaryStructureRepository.class);
        WfSalaryStructureVersionRepository versionRepo = mock(WfSalaryStructureVersionRepository.class);
        WfEmployeeCompensationRepository compRepo = mock(WfEmployeeCompensationRepository.class);
        WfPayrollPeriodRepository periodRepo = mock(WfPayrollPeriodRepository.class);
        WfPayrollRecordRepository recordRepo = mock(WfPayrollRecordRepository.class);
        WfPayrollAdjustmentRepository adjRepo = mock(WfPayrollAdjustmentRepository.class);
        WfDailyWorkReportRepository reportRepo = mock(WfDailyWorkReportRepository.class);
        OnboardingRecordRepository obRepo = mock(OnboardingRecordRepository.class);
        PayrollOnboardingDetailsRepository payObRepo = mock(PayrollOnboardingDetailsRepository.class);
        WfAttendancePolicyRepository policyRepo = mock(WfAttendancePolicyRepository.class);
        WfHolidayRepository holidayRepo = mock(WfHolidayRepository.class);
        WorkforceAttendanceService attService = mock(WorkforceAttendanceService.class);

        WorkforcePayrollService payrollSvc = new WorkforcePayrollService(
                companyRepository, membershipRepository, userRepository,
                structureRepo, versionRepo, compRepo, periodRepo, recordRepo, adjRepo,
                milestoneRepository, memberRepository, taskRepository, taskAssigneeRepository,
                projectRepository, reportRepo, obRepo, payObRepo, policyRepo, holidayRepo,
                attService, projectService, auditService
        );

        UUID period1Id = UUID.randomUUID();
        UUID period2Id = UUID.randomUUID();
        WfPayrollPeriod period1 = WfPayrollPeriod.builder().company(company).name("Dec 2026").startDate(LocalDate.of(2026, 12, 1)).endDate(LocalDate.of(2026, 12, 31)).scheduledWorkingDays(22).status(PayrollPeriodStatus.DRAFT).build();
        period1.setId(period1Id);
        WfPayrollPeriod period2 = WfPayrollPeriod.builder().company(company).name("Jan 2027").startDate(LocalDate.of(2027, 1, 1)).endDate(LocalDate.of(2027, 1, 31)).scheduledWorkingDays(22).status(PayrollPeriodStatus.DRAFT).build();
        period2.setId(period2Id);

        WfEmployeeCompensation comp = WfEmployeeCompensation.builder()
                .company(company).membership(emp1Mem)
                .compensationModel(CompensationModel.MONTHLY_FIXED)
                .monthlySalary(new BigDecimal("22000"))
                .basicSalary(new BigDecimal("22000"))
                .active(true)
                .build();

        WfProjectMilestone ms = WfProjectMilestone.builder()
                .company(company).membership(emp1Mem).title("M1")
                .amount(new BigDecimal("3000")).status(MilestoneStatus.APPROVED)
                .build();
        ms.setId(UUID.randomUUID());

        when(periodRepo.findByIdAndCompanyIdForUpdate(period1Id, company.getId())).thenReturn(Optional.of(period1));
        when(periodRepo.findByIdAndCompanyIdForUpdate(period2Id, company.getId())).thenReturn(Optional.of(period2));
        when(policyRepo.findByCompanyId(company.getId())).thenReturn(Optional.of(WfAttendancePolicy.builder().company(company).weeklyOffDays("SATURDAY,SUNDAY").build()));
        when(holidayRepo.findAllByCompanyIdAndHolidayDateBetweenOrderByHolidayDateAsc(eq(company.getId()), any(), any())).thenReturn(List.of());
        when(compRepo.findAllByCompanyIdAndActiveTrueOrderByEffectiveFromDesc(company.getId())).thenReturn(List.of(comp));
        when(attService.summarize(any(), any(), eq(emp1Mem.getId()))).thenReturn(
                AttendanceSummaryDto.builder().totalPayableDays(new BigDecimal("22")).presentDays(22).halfDays(0).totalApprovedHours(new BigDecimal("176")).build()
        );
        when(milestoneRepository.findAllByCompanyIdAndMembershipIdAndStatus(company.getId(), emp1Mem.getId(), MilestoneStatus.APPROVED))
                .thenReturn(List.of(ms));
        when(recordRepo.save(any(WfPayrollRecord.class))).thenAnswer(inv -> {
            WfPayrollRecord r = inv.getArgument(0);
            if (r.getId() == null) r.setId(UUID.randomUUID());
            return r;
        });

        List<PayrollRecordDto> p1Results = payrollSvc.processPeriod(period1Id, hrPrincipal);
        assertThat(p1Results).hasSize(1);
        assertThat(p1Results.get(0).getProjectEarnings()).isEqualByComparingTo("3000.00");
        assertThat(p1Results.get(0).getNetSalary()).isEqualByComparingTo("25000.00");
        assertThat(ms.getPayrollRecordId()).isEqualTo(p1Results.get(0).getId());

        // Second period must NOT double-pay the already-linked milestone
        List<PayrollRecordDto> p2Results = payrollSvc.processPeriod(period2Id, hrPrincipal);
        assertThat(p2Results).hasSize(1);
        assertThat(p2Results.get(0).getProjectEarnings()).isEqualByComparingTo("0");
        assertThat(p2Results.get(0).getNetSalary()).isEqualByComparingTo("22000.00");
    }
}
