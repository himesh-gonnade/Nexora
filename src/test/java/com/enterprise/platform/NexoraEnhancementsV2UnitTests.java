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
import com.enterprise.platform.offboarding.dto.OffboardingDtos.*;
import com.enterprise.platform.offboarding.model.*;
import com.enterprise.platform.offboarding.model.OffboardingEnums.*;
import com.enterprise.platform.offboarding.repo.*;
import com.enterprise.platform.offboarding.service.OffboardingService;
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
    @Mock private AssetAllocationRepository assetAllocationRepository;
    @Mock private AssetRepository assetRepository;
    @Mock private AssetHistoryRepository assetHistoryRepository;
    @Mock private AssetService assetService;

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
                assetAllocationRepository, assetRepository, assetHistoryRepository,
                assetService, auditService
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
}
