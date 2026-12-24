package com.enterprise.platform.offboarding;

import com.enterprise.platform.assets.dto.AssetDtos.AllocateAssetRequest;
import com.enterprise.platform.assets.model.Asset;
import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.assets.model.AssetEnums.AllocationStatus;
import com.enterprise.platform.assets.model.AssetEnums.AssetCondition;
import com.enterprise.platform.assets.model.AssetEnums.AssetStatus;
import com.enterprise.platform.assets.repo.AssetAllocationRepository;
import com.enterprise.platform.assets.repo.AssetRepository;
import com.enterprise.platform.assets.service.AssetService;
import com.enterprise.platform.company.*;
import com.enterprise.platform.modulemanagement.CompanyModule;
import com.enterprise.platform.modulemanagement.CompanyModuleRepository;
import com.enterprise.platform.modulemanagement.Module;
import com.enterprise.platform.modulemanagement.ModuleRepository;
import com.enterprise.platform.offboarding.dto.OffboardingDtos.*;
import com.enterprise.platform.offboarding.model.OffboardingEnums.*;
import com.enterprise.platform.offboarding.model.OffboardingTask;
import com.enterprise.platform.offboarding.repo.OffboardingTaskRepository;
import com.enterprise.platform.offboarding.service.OffboardingService;
import com.enterprise.platform.permission.Permission;
import com.enterprise.platform.permission.PermissionRepository;
import com.enterprise.platform.role.Role;
import com.enterprise.platform.role.RoleRepository;
import com.enterprise.platform.role.RoleScope;
import com.enterprise.platform.security.JwtTokenProvider;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import com.enterprise.platform.workforce.model.WfPayrollPeriod;
import com.enterprise.platform.workforce.model.WfPayrollRecord;
import com.enterprise.platform.workforce.model.WorkforceEnums.CompensationModel;
import com.enterprise.platform.workforce.model.WorkforceEnums.PayrollPeriodStatus;
import com.enterprise.platform.workforce.model.WorkforceEnums.PayrollRecordStatus;
import com.enterprise.platform.workforce.repo.WfPayrollPeriodRepository;
import com.enterprise.platform.workforce.repo.WfPayrollRecordRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class OffboardingAssetClearanceIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private CompanyRepository companyRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private CompanyMembershipRepository membershipRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private PermissionRepository permissionRepository;
    @Autowired private ModuleRepository moduleRepository;
    @Autowired private CompanyModuleRepository companyModuleRepository;
    @Autowired private AssetRepository assetRepository;
    @Autowired private AssetAllocationRepository allocationRepository;
    @Autowired private AssetService assetService;
    @Autowired private OffboardingService offboardingService;
    @Autowired private OffboardingTaskRepository taskRepository;
    @Autowired private WfPayrollPeriodRepository payrollPeriodRepository;
    @Autowired private WfPayrollRecordRepository payrollRecordRepository;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private PasswordEncoder passwordEncoder;

    private Company companyA;
    private Company companyB;
    private User hrUserA;
    private User assetMgrA;
    private User financeUserA;
    private User empUserA;
    private User otherEmpA;
    private User hrUserB;

    private CompanyMembership empMembershipA;
    private CompanyMembership otherEmpMembershipA;

    private String tokenHrA;
    private String tokenAssetMgrA;
    private String tokenFinanceA;
    private String tokenEmpA;
    private String tokenHrB;

    @BeforeEach
    void setUp() {
        companyA = companyRepository.save(Company.builder()
                .name("Nexora Alpha").slug("alpha-" + UUID.randomUUID().toString().substring(0, 6))
                .status(CompanyStatus.ACTIVE).build());
        companyB = companyRepository.save(Company.builder()
                .name("Nexora Beta").slug("beta-" + UUID.randomUUID().toString().substring(0, 6))
                .status(CompanyStatus.ACTIVE).build());

        for (String code : List.of("OFFBOARDING", "ASSETS", "WORKFORCE")) {
            moduleRepository.findByCode(code).ifPresent(mod -> {
                companyModuleRepository.save(CompanyModule.builder()
                        .company(companyA).module(mod).enabled(true).assignedAt(Instant.now()).build());
                companyModuleRepository.save(CompanyModule.builder()
                        .company(companyB).module(mod).enabled(true).assignedAt(Instant.now()).build());
            });
        }

        List<Permission> allPerms = permissionRepository.findAll();
        Role hrRole = roleRepository.save(Role.builder()
                .company(companyA).code("HR_TEST_" + UUID.randomUUID().toString().substring(0, 4))
                .name("HR Test").scope(RoleScope.COMPANY)
                .permissions(new HashSet<>(allPerms)).build());

        Set<Permission> assetPerms = new HashSet<>();
        Set<Permission> finPerms = new HashSet<>();
        Set<Permission> empPerms = new HashSet<>();
        for (Permission p : allPerms) {
            if (p.getCode().startsWith("assets.") || p.getCode().startsWith("offboarding.assets.")
                    || p.getCode().equals("offboarding.cases.view") || p.getCode().equals("offboarding.dashboard.view")) {
                assetPerms.add(p);
            }
            if (p.getCode().equals("offboarding.recovery.manage") || p.getCode().equals("offboarding.cases.view")) {
                finPerms.add(p);
            }
            if (p.getCode().equals("offboarding.self.view") || p.getCode().equals("offboarding.tasks.view")
                    || p.getCode().equals("offboarding.tasks.manage")) {
                empPerms.add(p);
            }
        }
        Role assetRole = roleRepository.save(Role.builder()
                .company(companyA).code("ASSET_TEST_" + UUID.randomUUID().toString().substring(0, 4))
                .name("Asset Mgr Test").scope(RoleScope.COMPANY).permissions(assetPerms).build());
        Role finRole = roleRepository.save(Role.builder()
                .company(companyA).code("FIN_TEST_" + UUID.randomUUID().toString().substring(0, 4))
                .name("Finance Test").scope(RoleScope.COMPANY).permissions(finPerms).build());
        Role empRole = roleRepository.save(Role.builder()
                .company(companyA).code("EMP_TEST_" + UUID.randomUUID().toString().substring(0, 4))
                .name("Emp Test").scope(RoleScope.COMPANY).permissions(empPerms).build());
        Role hrRoleB = roleRepository.save(Role.builder()
                .company(companyB).code("HR_B_TEST_" + UUID.randomUUID().toString().substring(0, 4))
                .name("HR B Test").scope(RoleScope.COMPANY).permissions(new HashSet<>(allPerms)).build());

        hrUserA = createUser("hr.a@test.com", "HR Alpha");
        assetMgrA = createUser("asset.a@test.com", "Asset Mgr Alpha");
        financeUserA = createUser("fin.a@test.com", "Finance Alpha");
        empUserA = createUser("emp.a@test.com", "Employee Alpha");
        otherEmpA = createUser("other.a@test.com", "Other Emp Alpha");
        hrUserB = createUser("hr.b@test.com", "HR Beta");

        createMembership(companyA, hrUserA, "EMP-HR1", Set.of(hrRole));
        createMembership(companyA, assetMgrA, "EMP-AM1", Set.of(assetRole));
        createMembership(companyA, financeUserA, "EMP-FN1", Set.of(finRole));
        empMembershipA = createMembership(companyA, empUserA, "EMP-001", Set.of(empRole));
        otherEmpMembershipA = createMembership(companyA, otherEmpA, "EMP-002", Set.of(empRole));
        createMembership(companyB, hrUserB, "EMP-B1", Set.of(hrRoleB));

        tokenHrA = jwtTokenProvider.generateAccessToken(hrUserA.getId(), hrUserA.getEmail(), UserType.COMPANY_USER, companyA.getId());
        tokenAssetMgrA = jwtTokenProvider.generateAccessToken(assetMgrA.getId(), assetMgrA.getEmail(), UserType.COMPANY_USER, companyA.getId());
        tokenFinanceA = jwtTokenProvider.generateAccessToken(financeUserA.getId(), financeUserA.getEmail(), UserType.COMPANY_USER, companyA.getId());
        tokenEmpA = jwtTokenProvider.generateAccessToken(empUserA.getId(), empUserA.getEmail(), UserType.COMPANY_USER, companyA.getId());
        tokenHrB = jwtTokenProvider.generateAccessToken(hrUserB.getId(), hrUserB.getEmail(), UserType.COMPANY_USER, companyB.getId());
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    private User createUser(String email, String name) {
        return userRepository.save(User.builder()
                .email(email).fullName(name)
                .passwordHash(passwordEncoder.encode("Pass@123!"))
                .userType(UserType.COMPANY_USER)
                .status(UserStatus.ACTIVE)
                .emailVerified(true).build());
    }

    private CompanyMembership createMembership(Company company, User user, String empId, Set<Role> roles) {
        return membershipRepository.save(CompanyMembership.builder()
                .company(company).user(user).employeeId(empId)
                .employmentStatus("ACTIVE").status(MembershipStatus.ACTIVE)
                .roles(roles).build());
    }

    private Asset createAndAllocateAsset(Company company, CompanyMembership member, String code, String name, String category, BigDecimal cost) {
        Asset asset = assetRepository.save(Asset.builder()
                .company(company).assetCode(code).name(name).category(category)
                .serialNumber("SN-" + code).purchaseCost(cost)
                .condition(AssetCondition.GOOD).status(AssetStatus.AVAILABLE).build());
        TenantContext.setCompanyId(company.getId());
        UserPrincipal actor = new UserPrincipal(hrUserA, company.getId(), Set.of(), Set.of("assets.allocate"),
                List.of(new SimpleGrantedAuthority("assets.allocate")));
        AllocateAssetRequest req = new AllocateAssetRequest();
        req.setAssetId(asset.getId());
        req.setMembershipId(member.getId());
        req.setAllocationDate(LocalDate.now().minusDays(30));
        req.setConditionAtAllocation(AssetCondition.GOOD);
        assetService.allocateAsset(req, actor);
        return assetRepository.findById(asset.getId()).orElseThrow();
    }

    private OffboardingCaseDto initiateAndClearTasks(CompanyMembership member) {
        TenantContext.setCompanyId(companyA.getId());
        UserPrincipal hrActor = new UserPrincipal(hrUserA, companyA.getId(), Set.of(), Set.of("offboarding.cases.manage"),
                List.of(new SimpleGrantedAuthority("offboarding.cases.manage")));
        InitiateOffboardingRequest req = new InitiateOffboardingRequest();
        req.setMembershipId(member.getId());
        req.setExitType(ExitType.RESIGNATION);
        req.setResignationDate(LocalDate.now().minusDays(10));
        req.setProposedLastWorkingDay(LocalDate.now().plusDays(5));
        OffboardingCaseDto obCase = offboardingService.initiateOffboarding(req, hrActor);

        // Complete/approve all mandatory checklist tasks so we isolate asset clearance testing
        List<OffboardingTask> tasks = taskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(obCase.getId());
        for (OffboardingTask t : tasks) {
            if (t.isApprovalRequired()) {
                ApproveOffboardingTaskRequest app = new ApproveOffboardingTaskRequest(true, "Cleared");
                offboardingService.approveOrRejectTask(t.getId(), app, hrActor);
            } else {
                UpdateOffboardingTaskRequest upd = new UpdateOffboardingTaskRequest();
                upd.setStatus(OffboardingTaskStatus.COMPLETED);
                offboardingService.updateTask(t.getId(), upd, hrActor, true);
            }
        }
        return offboardingService.getCase(obCase.getId());
    }

    @Test
    void scenario1_allAssetsReturnedInGoodCondition_allowsCompletion() throws Exception {
        Asset laptop = createAndAllocateAsset(companyA, empMembershipA, "AST-101", "MacBook Pro", "LAPTOP", new BigDecimal("120000"));
        Asset mouse = createAndAllocateAsset(companyA, empMembershipA, "AST-102", "Logitech Mouse", "MOUSE", new BigDecimal("2500"));
        Asset keyboard = createAndAllocateAsset(companyA, empMembershipA, "AST-103", "Keychron Keyboard", "KEYBOARD", new BigDecimal("8000"));
        Asset idCard = createAndAllocateAsset(companyA, empMembershipA, "AST-104", "Employee ID Card", "ACCESSORY", new BigDecimal("500"));

        OffboardingCaseDto obCase = initiateAndClearTasks(empMembershipA);
        assertThat(obCase.getAssetReturns()).hasSize(4);
        assertThat(obCase.isReadyForCompletion()).isFalse();

        // Employee submits handover for first asset
        mockMvc.perform(post("/api/v1/offboarding/asset-returns/{id}/submit-handover", obCase.getAssetReturns().get(0).getId())
                        .header("Authorization", "Bearer " + tokenEmpA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"notes\":\"Handed over at IT desk\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.returnStatus").value("AWAITING_INSPECTION"));

        // Asset Manager inspects and marks all 4 as RETURNED
        for (OffboardingAssetReturnDto ar : obCase.getAssetReturns()) {
            MockMultipartFile data = new MockMultipartFile("data", "", "application/json",
                    "{\"returnStatus\":\"RETURNED\",\"inspectedCondition\":\"GOOD\",\"remarks\":\"Verified OK\"}".getBytes());
            mockMvc.perform(multipart("/api/v1/offboarding/asset-returns/{id}/inspect", ar.getId())
                            .file(data)
                            .header("Authorization", "Bearer " + tokenAssetMgrA))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.returnStatus").value("RETURNED"));
        }

        // Approve asset clearance
        mockMvc.perform(post("/api/v1/offboarding/cases/{id}/asset-clearance/approve", obCase.getId())
                        .header("Authorization", "Bearer " + tokenAssetMgrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"remarks\":\"All assets verified\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assetClearanceStatus").value("CLEARED"))
                .andExpect(jsonPath("$.data.readyForCompletion").value(true));

        // Complete offboarding
        mockMvc.perform(post("/api/v1/offboarding/cases/{id}/complete", obCase.getId())
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"));

        // Verify all 4 assets are AVAILABLE and allocations are RETURNED
        for (Asset a : List.of(laptop, mouse, keyboard, idCard)) {
            assertThat(assetRepository.findById(a.getId()).orElseThrow().getStatus()).isEqualTo(AssetStatus.AVAILABLE);
        }
        List<AssetAllocation> allocs = allocationRepository.findAllByCompanyIdAndMembershipIdOrderByCreatedAtDesc(companyA.getId(), empMembershipA.getId());
        assertThat(allocs).allMatch(al -> al.getStatus() == AllocationStatus.RETURNED);
    }

    @Test
    void scenario2_damagedAsset_blocksUntilRecoverySettledViaSalaryDeduction() throws Exception {
        Asset laptop = createAndAllocateAsset(companyA, empMembershipA, "AST-201", "Dell Latitude", "LAPTOP", new BigDecimal("85000"));
        OffboardingCaseDto obCase = initiateAndClearTasks(empMembershipA);
        UUID arId = obCase.getAssetReturns().get(0).getId();

        // Create payroll record for salary deduction integration
        WfPayrollPeriod period = payrollPeriodRepository.save(WfPayrollPeriod.builder()
                .company(companyA).name("Dec 2026")
                .startDate(LocalDate.of(2026, 12, 1)).endDate(LocalDate.of(2026, 12, 31))
                .scheduledWorkingDays(22).status(PayrollPeriodStatus.DRAFT).build());
        WfPayrollRecord payrollRecord = payrollRecordRepository.save(WfPayrollRecord.builder()
                .company(companyA).period(period).membership(empMembershipA)
                .compensationModel(CompensationModel.MONTHLY_FIXED)
                .status(PayrollRecordStatus.ESTIMATED)
                .netSalary(new BigDecimal("60000.00")).build());

        // Inspect as DAMAGED with evidence
        MockMultipartFile data = new MockMultipartFile("data", "", "application/json",
                ("{\"returnStatus\":\"DAMAGED\",\"damageDescription\":\"Cracked LCD screen\"," +
                        "\"estimatedRepairCost\":15000,\"recoveryAmount\":12000,\"requiresMaintenance\":true}").getBytes());
        MockMultipartFile photo = new MockMultipartFile("evidence", "crack.jpg", "image/jpeg", "fake-image-bytes".getBytes());

        mockMvc.perform(multipart("/api/v1/offboarding/asset-returns/{id}/inspect", arId)
                        .file(data).file(photo)
                        .header("Authorization", "Bearer " + tokenAssetMgrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.returnStatus").value("DAMAGED"))
                .andExpect(jsonPath("$.data.hasEvidence").value(true));

        assertThat(assetRepository.findById(laptop.getId()).orElseThrow().getStatus()).isEqualTo(AssetStatus.UNDER_MAINTENANCE);

        // Offboarding completion MUST be rejected while recovery is pending
        mockMvc.perform(post("/api/v1/offboarding/cases/{id}/complete", obCase.getId())
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());

        OffboardingCaseDto afterDamage = offboardingService.getCase(obCase.getId());
        UUID recoveryId = afterDamage.getAssetRecoveries().get(0).getId();

        // Approve recovery amount by Finance
        mockMvc.perform(post("/api/v1/offboarding/recoveries/{id}/approve", recoveryId)
                        .header("Authorization", "Bearer " + tokenFinanceA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recoveryAmount\":10000,\"approvalRemarks\":\"Approved screen replacement deduction\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chargeStatus").value("APPROVED"));

        // Settle via Salary Deduction
        mockMvc.perform(post("/api/v1/offboarding/recoveries/{id}/settle", recoveryId)
                        .header("Authorization", "Bearer " + tokenFinanceA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recoveryMethod\":\"SALARY_DEDUCTION\",\"payrollRecordId\":\"" + payrollRecord.getId() + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.chargeStatus").value("SETTLED"))
                .andExpect(jsonPath("$.data.paymentStatus").value("DEDUCTION_AUTHORIZED"));

        // Verify payroll net salary was deducted by 10000
        WfPayrollRecord updatedPayroll = payrollRecordRepository.findById(payrollRecord.getId()).orElseThrow();
        assertThat(updatedPayroll.getNetSalary()).isEqualByComparingTo("50000.00");

        // Approve clearance and complete offboarding
        mockMvc.perform(post("/api/v1/offboarding/cases/{id}/asset-clearance/approve", obCase.getId())
                        .header("Authorization", "Bearer " + tokenAssetMgrA)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/offboarding/cases/{id}/complete", obCase.getId())
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"));
    }

    @Test
    void scenario3_4_5_missingAsset_blocksAllocationAndCompletion_andRejectsDuplicates() throws Exception {
        Asset phone = createAndAllocateAsset(companyA, empMembershipA, "AST-301", "iPhone 15", "MOBILE", new BigDecimal("75000"));
        OffboardingCaseDto obCase = initiateAndClearTasks(empMembershipA);
        UUID arId = obCase.getAssetReturns().get(0).getId();

        // Mark MISSING
        MockMultipartFile missingData = new MockMultipartFile("data", "", "application/json",
                "{\"returnStatus\":\"LOST\",\"damageDescription\":\"Employee lost phone during travel\",\"recoveryAmount\":50000}".getBytes());
        mockMvc.perform(multipart("/api/v1/offboarding/asset-returns/{id}/inspect", arId)
                        .file(missingData)
                        .header("Authorization", "Bearer " + tokenAssetMgrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.returnStatus").value("LOST"));

        // Asset status must be MISSING (never AVAILABLE)
        assertThat(assetRepository.findById(phone.getId()).orElseThrow().getStatus()).isEqualTo(AssetStatus.MISSING);

        // Scenario 5: Attempt to allocate missing asset to another employee -> rejected
        mockMvc.perform(post("/api/v1/assets/allocations")
                        .header("Authorization", "Bearer " + tokenAssetMgrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"assetId\":\"" + phone.getId() + "\",\"membershipId\":\"" + otherEmpMembershipA.getId() + "\"}"))
                .andExpect(status().isBadRequest());

        // Scenario 5: Attempt to return/process the same asset twice -> conflict
        MockMultipartFile dupData = new MockMultipartFile("data", "", "application/json",
                "{\"returnStatus\":\"RETURNED\"}".getBytes());
        mockMvc.perform(multipart("/api/v1/offboarding/asset-returns/{id}/inspect", arId)
                        .file(dupData)
                        .header("Authorization", "Bearer " + tokenAssetMgrA))
                .andExpect(status().isConflict());

        // Scenario 5: Attempt to generate duplicate recovery charge -> conflict
        mockMvc.perform(post("/api/v1/offboarding/asset-returns/{id}/recovery", arId)
                        .header("Authorization", "Bearer " + tokenHrA)
                        .param("recoveryAmount", "50000"))
                .andExpect(status().isConflict());

        // Scenario 4: Attempt final offboarding approval with pending recovery -> rejected with clear reason
        mockMvc.perform(post("/api/v1/offboarding/cases/{id}/complete", obCase.getId())
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("iPhone 15")));

        // Scenario 4: Employee cannot approve their own recovery or clearance
        UUID recId = offboardingService.getCase(obCase.getId()).getAssetRecoveries().get(0).getId();
        mockMvc.perform(post("/api/v1/offboarding/recoveries/{id}/approve", recId)
                        .header("Authorization", "Bearer " + tokenEmpA)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void scenario6_multiTenantIsolation_preventsCrossTenantAccess() throws Exception {
        createAndAllocateAsset(companyA, empMembershipA, "AST-601", "Company A Laptop", "LAPTOP", new BigDecimal("90000"));
        OffboardingCaseDto obCaseA = initiateAndClearTasks(empMembershipA);

        // Company B HR cannot view or complete Company A's offboarding case
        mockMvc.perform(get("/api/v1/offboarding/cases/{id}", obCaseA.getId())
                        .header("Authorization", "Bearer " + tokenHrB))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/v1/offboarding/cases/{id}/complete", obCaseA.getId())
                        .header("Authorization", "Bearer " + tokenHrB)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isNotFound());
    }
}
