package com.enterprise.platform.offboarding;

import com.enterprise.platform.assets.dto.AssetDtos.AllocateAssetRequest;
import com.enterprise.platform.assets.dto.AssetDtos.ReturnAssetRequest;
import com.enterprise.platform.assets.model.Asset;
import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.assets.model.AssetEnums.AllocationStatus;
import com.enterprise.platform.assets.model.AssetEnums.AssetCondition;
import com.enterprise.platform.assets.model.AssetEnums.AssetStatus;
import com.enterprise.platform.assets.repo.AssetAllocationRepository;
import com.enterprise.platform.assets.repo.AssetCategoryRepository;
import com.enterprise.platform.assets.repo.AssetHistoryRepository;
import com.enterprise.platform.assets.repo.AssetMaintenanceRepository;
import com.enterprise.platform.assets.repo.AssetRepository;
import com.enterprise.platform.assets.service.AssetService;
import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.CompanyStatus;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.offboarding.dto.OffboardingDtos.*;
import com.enterprise.platform.offboarding.model.*;
import com.enterprise.platform.offboarding.model.OffboardingEnums.*;
import com.enterprise.platform.offboarding.repo.*;
import com.enterprise.platform.offboarding.service.OffboardingNotificationService;
import com.enterprise.platform.offboarding.service.OffboardingService;
import com.enterprise.platform.onboarding.AssetAllocationReferenceRepository;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import com.enterprise.platform.workforce.model.WfPayrollAdjustment;
import com.enterprise.platform.workforce.model.WfPayrollPeriod;
import com.enterprise.platform.workforce.model.WfPayrollRecord;
import com.enterprise.platform.workforce.model.WorkforceEnums.CompensationModel;
import com.enterprise.platform.workforce.model.WorkforceEnums.PayrollRecordStatus;
import com.enterprise.platform.workforce.repo.WfPayrollAdjustmentRepository;
import com.enterprise.platform.workforce.repo.WfPayrollRecordRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OffboardingAssetClearanceUnitTests {

    @Mock private CompanyRepository companyRepository;
    @Mock private CompanyMembershipRepository membershipRepository;
    @Mock private UserRepository userRepository;
    @Mock private OffboardingCaseRepository caseRepository;
    @Mock private OffboardingChecklistTemplateRepository templateRepository;
    @Mock private OffboardingTaskRepository taskRepository;
    @Mock private OffboardingAssetReturnRepository assetReturnRepository;
    @Mock private OffboardingAssetInspectionRepository inspectionRepository;
    @Mock private OffboardingAssetRecoveryRepository recoveryRepository;
    @Mock private OffboardingRecoveryTransactionRepository recoveryTransactionRepository;
    @Mock private OffboardingNotificationRepository notificationRepository;
    @Mock private OffboardingNotificationService notificationService;
    @Mock private OffboardingResignationRequestRepository resignationRepository;
    @Mock private OffboardingExitInterviewRepository exitInterviewRepository;
    @Mock private OffboardingFinalSettlementRepository finalSettlementRepository;
    @Mock private OffboardingDocumentRepository documentRepository;
    @Mock private AssetAllocationRepository assetAllocationRepository;
    @Mock private AssetRepository assetRepository;
    @Mock private AssetHistoryRepository assetHistoryRepository;
    @Mock private AssetCategoryRepository assetCategoryRepository;
    @Mock private AssetMaintenanceRepository assetMaintenanceRepository;
    @Mock private com.enterprise.platform.assets.repo.AssetDamageRepository assetDamageRepository;
    @Mock private com.enterprise.platform.assets.repo.AssetMaintenanceDocumentRepository assetMaintenanceDocumentRepository;
    @Mock private AssetAllocationReferenceRepository onboardingAssetRefRepository;
    @Mock private AuditService auditService;
    @Mock private WfPayrollRecordRepository payrollRecordRepository;
    @Mock private WfPayrollAdjustmentRepository payrollAdjustmentRepository;

    private AssetService assetService;
    private OffboardingService offboardingService;

    private Company companyA;
    private Company companyB;
    private User hrUserA;
    private User assetMgrA;
    private User empUserA;
    private CompanyMembership empMemA;
    private UserPrincipal hrPrincipalA;
    private UserPrincipal assetPrincipalA;
    private UserPrincipal empPrincipalA;

    @BeforeEach
    void setUp() {
        assetService = new AssetService(
                assetRepository, assetCategoryRepository, assetAllocationRepository,
                assetMaintenanceRepository, assetDamageRepository, assetMaintenanceDocumentRepository,
                assetHistoryRepository, onboardingAssetRefRepository,
                companyRepository, membershipRepository, userRepository, auditService
        );
        offboardingService = new OffboardingService(
                companyRepository, membershipRepository, userRepository,
                caseRepository, templateRepository, taskRepository, assetReturnRepository,
                inspectionRepository, recoveryRepository, recoveryTransactionRepository,
                notificationRepository, notificationService,
                resignationRepository, exitInterviewRepository, finalSettlementRepository, documentRepository,
                assetAllocationRepository, assetRepository, assetDamageRepository, assetHistoryRepository,
                assetService, auditService, payrollRecordRepository, payrollAdjustmentRepository
        );

        companyA = Company.builder().name("Alpha").slug("alpha").status(CompanyStatus.ACTIVE).build();
        companyA.setId(UUID.randomUUID());
        companyB = Company.builder().name("Beta").slug("beta").status(CompanyStatus.ACTIVE).build();
        companyB.setId(UUID.randomUUID());

        hrUserA = User.builder().email("hr@alpha.com").fullName("HR Alpha").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        hrUserA.setId(UUID.randomUUID());
        assetMgrA = User.builder().email("asset@alpha.com").fullName("Asset Mgr").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        assetMgrA.setId(UUID.randomUUID());
        empUserA = User.builder().email("emp@alpha.com").fullName("Emp Alpha").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        empUserA.setId(UUID.randomUUID());

        empMemA = CompanyMembership.builder().company(companyA).user(empUserA).employeeId("EMP-100")
                .employmentStatus("ACTIVE").status(MembershipStatus.ACTIVE).build();
        empMemA.setId(UUID.randomUUID());

        hrPrincipalA = new UserPrincipal(hrUserA, companyA.getId(), Set.of(), Set.of(),
                List.of(new SimpleGrantedAuthority("offboarding.cases.manage"), new SimpleGrantedAuthority("offboarding.recovery.manage")));
        assetPrincipalA = new UserPrincipal(assetMgrA, companyA.getId(), Set.of(), Set.of(),
                List.of(new SimpleGrantedAuthority("offboarding.assets.inspect")));
        empPrincipalA = new UserPrincipal(empUserA, companyA.getId(), Set.of(), Set.of(),
                List.of(new SimpleGrantedAuthority("offboarding.self.view")));

        TenantContext.setCompanyId(companyA.getId());
        lenient().when(userRepository.findById(hrUserA.getId())).thenReturn(Optional.of(hrUserA));
        lenient().when(userRepository.findById(assetMgrA.getId())).thenReturn(Optional.of(assetMgrA));
        lenient().when(userRepository.findById(empUserA.getId())).thenReturn(Optional.of(empUserA));
        lenient().when(assetAllocationRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(assetRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(assetReturnRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(caseRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(recoveryRepository.save(any())).thenAnswer(inv -> {
            OffboardingAssetRecovery r = inv.getArgument(0);
            if (r.getId() == null) r.setId(UUID.randomUUID());
            return r;
        });
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    private Asset makeAsset(String code, String name, BigDecimal cost) {
        Asset a = Asset.builder().company(companyA).assetCode(code).name(name).category("LAPTOP")
                .purchaseCost(cost).condition(AssetCondition.GOOD).status(AssetStatus.ALLOCATED).build();
        a.setId(UUID.randomUUID());
        return a;
    }

    private AssetAllocation makeAlloc(Asset a) {
        AssetAllocation al = AssetAllocation.builder().company(companyA).asset(a).membership(empMemA)
                .allocationDate(LocalDate.now().minusDays(20)).status(AllocationStatus.ACTIVE)
                .conditionAtAllocation(AssetCondition.GOOD).build();
        al.setId(UUID.randomUUID());
        return al;
    }

    private OffboardingCase makeCase() {
        OffboardingCase c = OffboardingCase.builder().company(companyA).membership(empMemA)
                .employeeUser(empUserA).employeeName("Emp Alpha").exitType(ExitType.RESIGNATION)
                .status(OffboardingStatus.IN_PROGRESS).assetClearanceStatus(AssetClearanceStatus.PENDING).build();
        c.setId(UUID.randomUUID());
        return c;
    }

    private OffboardingAssetReturn makeReturn(OffboardingCase c, AssetAllocation al, Asset a) {
        OffboardingAssetReturn ar = OffboardingAssetReturn.builder().company(companyA).offboardingCase(c)
                .allocation(al).asset(a).returnStatus(AssetReturnStatus.PENDING)
                .inspectionStatus(AssetInspectionStatus.PENDING).build();
        ar.setId(UUID.randomUUID());
        return ar;
    }

    @Test
    void scenario1_allAssetsReturned_setsAvailableAndAllowsCompletion() {
        OffboardingCase obCase = makeCase();
        Asset laptop = makeAsset("AST-1", "Laptop", new BigDecimal("90000"));
        AssetAllocation alloc = makeAlloc(laptop);
        OffboardingAssetReturn ar = makeReturn(obCase, alloc, laptop);

        when(assetReturnRepository.findByIdAndCompanyIdForUpdate(ar.getId(), companyA.getId())).thenReturn(Optional.of(ar));
        when(caseRepository.findByIdAndCompanyIdForUpdate(obCase.getId(), companyA.getId())).thenReturn(Optional.of(obCase));
        when(assetRepository.findByIdAndCompanyIdForUpdate(laptop.getId(), companyA.getId())).thenReturn(Optional.of(laptop));
        when(assetAllocationRepository.findByIdAndCompanyId(alloc.getId(), companyA.getId())).thenReturn(Optional.of(alloc));
        when(taskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(obCase.getId())).thenReturn(List.of());
        when(assetReturnRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(obCase.getId())).thenReturn(List.of(ar));
        when(recoveryRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(obCase.getId())).thenReturn(List.of());

        UpdateAssetReturnRequest req = new UpdateAssetReturnRequest();
        req.setReturnStatus(AssetReturnStatus.RETURNED);
        req.setInspectedCondition(AssetCondition.GOOD);
        req.setRemarks("Clean");

        OffboardingAssetReturnDto res = offboardingService.processAssetReturn(ar.getId(), req, null, assetPrincipalA);
        assertThat(res.getReturnStatus()).isEqualTo(AssetReturnStatus.RETURNED);
        assertThat(laptop.getStatus()).isEqualTo(AssetStatus.AVAILABLE);
        assertThat(alloc.getStatus()).isEqualTo(AllocationStatus.RETURNED);

        offboardingService.approveAssetClearance(obCase.getId(), new ApproveAssetClearanceRequest("OK"), assetPrincipalA);
        assertThat(obCase.getAssetClearanceStatus()).isEqualTo(AssetClearanceStatus.CLEARED);

        OffboardingCaseDto completed = offboardingService.completeOffboarding(obCase.getId(), new CompleteOffboardingRequest(), hrPrincipalA);
        assertThat(completed.getStatus()).isEqualTo(OffboardingStatus.COMPLETED);
        assertThat(empMemA.getEmploymentStatus()).isEqualTo("EXITED");
    }

    @Test
    void scenario2_damagedAsset_blocksCompletionUntilRecoverySettledViaPayroll() {
        OffboardingCase obCase = makeCase();
        Asset laptop = makeAsset("AST-2", "MacBook", new BigDecimal("100000"));
        AssetAllocation alloc = makeAlloc(laptop);
        OffboardingAssetReturn ar = makeReturn(obCase, alloc, laptop);

        when(assetReturnRepository.findByIdAndCompanyIdForUpdate(ar.getId(), companyA.getId())).thenReturn(Optional.of(ar));
        when(caseRepository.findByIdAndCompanyIdForUpdate(obCase.getId(), companyA.getId())).thenReturn(Optional.of(obCase));
        when(assetRepository.findByIdAndCompanyIdForUpdate(laptop.getId(), companyA.getId())).thenReturn(Optional.of(laptop));
        when(assetAllocationRepository.findByIdAndCompanyId(alloc.getId(), companyA.getId())).thenReturn(Optional.of(alloc));
        when(taskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(obCase.getId())).thenReturn(List.of());
        when(assetReturnRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(obCase.getId())).thenReturn(List.of(ar));

        UpdateAssetReturnRequest dmgReq = new UpdateAssetReturnRequest();
        dmgReq.setReturnStatus(AssetReturnStatus.DAMAGED);
        dmgReq.setDamageDescription("Broken screen");
        dmgReq.setEstimatedRepairCost(new BigDecimal("15000"));
        dmgReq.setRecoveryAmount(new BigDecimal("12000"));
        offboardingService.processAssetReturn(ar.getId(), dmgReq, null, assetPrincipalA);

        assertThat(laptop.getStatus()).isEqualTo(AssetStatus.DAMAGED);

        OffboardingAssetRecovery recovery = OffboardingAssetRecovery.builder()
                .company(companyA).offboardingCase(obCase).assetReturn(ar).asset(laptop).allocation(alloc)
                .membership(empMemA).reason(RecoveryReason.DAMAGED)
                .recoveryAmount(new BigDecimal("12000"))
                .chargeStatus(RecoveryChargeStatus.PENDING_APPROVAL)
                .paymentStatus(RecoveryPaymentStatus.PENDING).build();
        recovery.setId(UUID.randomUUID());

        when(recoveryRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(obCase.getId())).thenReturn(List.of(recovery));
        when(recoveryRepository.findByIdAndCompanyIdForUpdate(recovery.getId(), companyA.getId())).thenReturn(Optional.of(recovery));

        // Scenario 4: Blocked with clear reason
        assertThatThrownBy(() -> offboardingService.completeOffboarding(obCase.getId(), null, hrPrincipalA))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("MacBook");

        // Employee cannot approve own recovery
        assertThatThrownBy(() -> offboardingService.approveRecoveryCharge(recovery.getId(), new ApproveRecoveryChargeRequest(), empPrincipalA))
                .isInstanceOf(ApiException.class);

        // Approve and settle via salary deduction
        offboardingService.approveRecoveryCharge(recovery.getId(), new ApproveRecoveryChargeRequest(new BigDecimal("10000"), "Approved"), hrPrincipalA);

        WfPayrollPeriod period = WfPayrollPeriod.builder().company(companyA).name("Dec 2026").build();
        WfPayrollRecord pr = WfPayrollRecord.builder().company(companyA).period(period).membership(empMemA)
                .compensationModel(CompensationModel.MONTHLY_FIXED).status(PayrollRecordStatus.ESTIMATED)
                .netSalary(new BigDecimal("50000")).adjustmentsTotal(BigDecimal.ZERO).build();
        pr.setId(UUID.randomUUID());
        when(payrollRecordRepository.findByIdAndCompanyId(pr.getId(), companyA.getId())).thenReturn(Optional.of(pr));
        when(payrollAdjustmentRepository.save(any())).thenAnswer(inv -> {
            WfPayrollAdjustment a = inv.getArgument(0);
            a.setId(UUID.randomUUID());
            return a;
        });

        SettleRecoveryChargeRequest settleReq = new SettleRecoveryChargeRequest();
        settleReq.setRecoveryMethod(RecoveryMethod.SALARY_DEDUCTION);
        settleReq.setPayrollRecordId(pr.getId());
        offboardingService.settleRecoveryCharge(recovery.getId(), settleReq, hrPrincipalA);

        assertThat(recovery.getChargeStatus()).isEqualTo(RecoveryChargeStatus.SETTLED);
        assertThat(pr.getNetSalary()).isEqualByComparingTo("40000");

        offboardingService.approveAssetClearance(obCase.getId(), null, assetPrincipalA);
        OffboardingCaseDto completed = offboardingService.completeOffboarding(obCase.getId(), null, hrPrincipalA);
        assertThat(completed.getStatus()).isEqualTo(OffboardingStatus.COMPLETED);
    }

    @Test
    void scenario3_5_6_missingAsset_duplicatePrevention_andMultiTenantIsolation() {
        OffboardingCase obCase = makeCase();
        Asset phone = makeAsset("AST-3", "iPhone", new BigDecimal("70000"));
        AssetAllocation alloc = makeAlloc(phone);
        OffboardingAssetReturn ar = makeReturn(obCase, alloc, phone);

        when(assetReturnRepository.findByIdAndCompanyIdForUpdate(ar.getId(), companyA.getId())).thenReturn(Optional.of(ar));
        when(caseRepository.findByIdAndCompanyIdForUpdate(obCase.getId(), companyA.getId())).thenReturn(Optional.of(obCase));
        when(assetRepository.findByIdAndCompanyIdForUpdate(phone.getId(), companyA.getId())).thenReturn(Optional.of(phone));
        when(taskRepository.findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(obCase.getId())).thenReturn(List.of());
        when(assetReturnRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(obCase.getId())).thenReturn(List.of(ar));

        UpdateAssetReturnRequest lostReq = new UpdateAssetReturnRequest();
        lostReq.setReturnStatus(AssetReturnStatus.LOST);
        lostReq.setDamageDescription("Lost in transit");
        lostReq.setRecoveryAmount(new BigDecimal("50000"));
        offboardingService.processAssetReturn(ar.getId(), lostReq, null, assetPrincipalA);

        assertThat(phone.getStatus()).isEqualTo(AssetStatus.MISSING);

        // Attempt to allocate MISSING asset -> rejected
        AllocateAssetRequest allocReq = new AllocateAssetRequest();
        allocReq.setAssetId(phone.getId());
        allocReq.setMembershipId(empMemA.getId());
        assertThatThrownBy(() -> assetService.allocateAsset(allocReq, assetPrincipalA))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("not available for allocation");

        // Attempt duplicate return -> rejected
        UpdateAssetReturnRequest dupReq = new UpdateAssetReturnRequest();
        dupReq.setReturnStatus(AssetReturnStatus.RETURNED);
        assertThatThrownBy(() -> offboardingService.processAssetReturn(ar.getId(), dupReq, null, assetPrincipalA))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("already been processed");

        // Attempt duplicate recovery charge -> rejected
        when(recoveryRepository.existsByAssetReturnId(ar.getId())).thenReturn(true);
        assertThatThrownBy(() -> offboardingService.createRecoveryCharge(ar.getId(), new BigDecimal("50000"), "dup", hrPrincipalA))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Duplicate recovery charge");

        // Multi-tenant isolation: Company B cannot access Company A's case
        TenantContext.setCompanyId(companyB.getId());
        when(caseRepository.findByIdAndCompanyId(obCase.getId(), companyB.getId())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> offboardingService.getCase(obCase.getId()))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("not found");
    }
}
