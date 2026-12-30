package com.enterprise.platform.offboarding;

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
import com.enterprise.platform.offboarding.service.OffboardingNotificationService;
import com.enterprise.platform.offboarding.service.OffboardingService;
import com.enterprise.platform.offboarding.service.ResignationService;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import com.enterprise.platform.workforce.repo.WfPayrollAdjustmentRepository;
import com.enterprise.platform.workforce.repo.WfPayrollRecordRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.time.LocalDate;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CorporateResignationWorkflowUnitTests {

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
    @Mock private OffboardingResignationHistoryRepository historyRepository;
    @Mock private OffboardingExitInterviewRepository exitInterviewRepository;
    @Mock private OffboardingFinalSettlementRepository finalSettlementRepository;
    @Mock private OffboardingDocumentRepository documentRepository;
    @Mock private AssetAllocationRepository assetAllocationRepository;
    @Mock private AssetRepository assetRepository;
    @Mock private AssetHistoryRepository assetHistoryRepository;
    @Mock private AssetService assetService;
    @Mock private com.enterprise.platform.assets.repo.AssetDamageRepository assetDamageRepository;
    @Mock private AuditService auditService;
    @Mock private WfPayrollRecordRepository payrollRecordRepository;
    @Mock private WfPayrollAdjustmentRepository payrollAdjustmentRepository;

    private OffboardingService offboardingService;
    private ResignationService resignationService;

    private Company companyA;
    private Company companyB;
    private User hrUserA;
    private User mgrUserA;
    private User empUserA;
    private User otherEmpA;
    private CompanyMembership empMemA;
    private UserPrincipal hrPrincipalA;
    private UserPrincipal mgrPrincipalA;
    private UserPrincipal empPrincipalA;
    private UserPrincipal otherEmpPrincipalA;

    @BeforeEach
    void setUp() {
        offboardingService = new OffboardingService(
                companyRepository, membershipRepository, userRepository,
                caseRepository, templateRepository, taskRepository, assetReturnRepository,
                inspectionRepository, recoveryRepository, recoveryTransactionRepository,
                notificationRepository, notificationService,
                resignationRepository, exitInterviewRepository, finalSettlementRepository, documentRepository,
                assetAllocationRepository, assetRepository, assetDamageRepository, assetHistoryRepository,
                assetService, auditService, payrollRecordRepository, payrollAdjustmentRepository
        );
        resignationService = new ResignationService(
                companyRepository, membershipRepository, userRepository,
                resignationRepository, historyRepository, caseRepository, documentRepository,
                offboardingService, notificationService, auditService
        );

        companyA = Company.builder().name("Alpha").slug("alpha").status(CompanyStatus.ACTIVE).build();
        companyA.setId(UUID.randomUUID());
        companyB = Company.builder().name("Beta").slug("beta").status(CompanyStatus.ACTIVE).build();
        companyB.setId(UUID.randomUUID());

        hrUserA = User.builder().email("hr@alpha.com").fullName("HR Alpha").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        hrUserA.setId(UUID.randomUUID());
        mgrUserA = User.builder().email("mgr@alpha.com").fullName("Mgr Alpha").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        mgrUserA.setId(UUID.randomUUID());
        empUserA = User.builder().email("emp@alpha.com").fullName("Emp Alpha").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        empUserA.setId(UUID.randomUUID());
        otherEmpA = User.builder().email("other@alpha.com").fullName("Other Emp").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        otherEmpA.setId(UUID.randomUUID());

        empMemA = CompanyMembership.builder().company(companyA).user(empUserA).employeeId("EMP-101")
                .reportingManager(mgrUserA).noticePeriodDays(30)
                .employmentStatus("ACTIVE").status(MembershipStatus.ACTIVE).build();
        empMemA.setId(UUID.randomUUID());

        hrPrincipalA = new UserPrincipal(hrUserA, companyA.getId(), Set.of(), Set.of(),
                List.of(new SimpleGrantedAuthority("offboarding.resignation.manage"), new SimpleGrantedAuthority("offboarding.cases.manage")));
        mgrPrincipalA = new UserPrincipal(mgrUserA, companyA.getId(), Set.of(), Set.of(),
                List.of(new SimpleGrantedAuthority("offboarding.resignation.manager")));
        empPrincipalA = new UserPrincipal(empUserA, companyA.getId(), Set.of(), Set.of(),
                List.of(new SimpleGrantedAuthority("offboarding.resignation.self")));
        otherEmpPrincipalA = new UserPrincipal(otherEmpA, companyA.getId(), Set.of(), Set.of(),
                List.of(new SimpleGrantedAuthority("offboarding.resignation.self")));

        TenantContext.setCompanyId(companyA.getId());
        lenient().when(companyRepository.findById(companyA.getId())).thenReturn(Optional.of(companyA));
        lenient().when(membershipRepository.findByUserIdAndCompanyIdWithRoles(empUserA.getId(), companyA.getId())).thenReturn(Optional.of(empMemA));
        lenient().when(userRepository.findById(hrUserA.getId())).thenReturn(Optional.of(hrUserA));
        lenient().when(userRepository.findById(mgrUserA.getId())).thenReturn(Optional.of(mgrUserA));
        lenient().when(userRepository.findById(empUserA.getId())).thenReturn(Optional.of(empUserA));
        lenient().when(resignationRepository.save(any())).thenAnswer(inv -> {
            OffboardingResignationRequest r = inv.getArgument(0);
            if (r.getId() == null) r.setId(UUID.randomUUID());
            return r;
        });
        lenient().when(caseRepository.save(any())).thenAnswer(inv -> {
            OffboardingCase c = inv.getArgument(0);
            if (c.getId() == null) c.setId(UUID.randomUUID());
            return c;
        });
        lenient().when(finalSettlementRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    private MockMultipartFile pdfLetter() {
        return new MockMultipartFile("letter", "resignation.pdf", "application/pdf", "%PDF-1.4 test".getBytes());
    }

    @Test
    void scenarioA_normalResignation_acceptCreatesNoticePeriodOffboarding() {
        SubmitResignationRequest req = new SubmitResignationRequest(
                LocalDate.now().plusDays(30), "Career Growth", "Moving to a new role");
        ResignationRequestDto submitted = resignationService.submitResignation(req, pdfLetter(), null, empPrincipalA);

        assertThat(submitted.getStatus()).isEqualTo(ResignationStatus.PENDING_HR_REVIEW);
        assertThat(submitted.getRequestCode()).isEqualTo("RES-0001");

        OffboardingResignationRequest entity = OffboardingResignationRequest.builder()
                .company(companyA).requestCode("RES-0001").membership(empMemA).employeeUser(empUserA)
                .employeeName("Emp Alpha").reportingManager(mgrUserA)
                .submissionDate(LocalDate.now()).proposedLastWorkingDay(req.getProposedLastWorkingDay())
                .contractualNoticeDays(30).reason("Career Growth").detailedExplanation("Moving")
                .letterFilename("resignation.pdf").letterContentType("application/pdf").letterData("pdf".getBytes())
                .status(ResignationStatus.PENDING_HR_REVIEW).build();
        entity.setId(submitted.getId());

        when(resignationRepository.findByIdAndCompanyIdForUpdate(entity.getId(), companyA.getId())).thenReturn(Optional.of(entity));
        when(templateRepository.countByCompanyId(companyA.getId())).thenReturn(1L);

        // Manager submits advisory recommendation
        resignationService.submitManagerReview(entity.getId(),
                new ManagerReviewRequest(ManagerRecommendation.RECOMMEND_ACCEPTANCE, "Smooth transition"), mgrPrincipalA);
        assertThat(entity.getManagerRecommendation()).isEqualTo(ManagerRecommendation.RECOMMEND_ACCEPTANCE);

        // HR accepts resignation -> creates OffboardingCase in NOTICE_PERIOD; employee stays ACTIVE
        ResignationRequestDto accepted = resignationService.acceptResignation(entity.getId(), new AcceptResignationRequest(), hrPrincipalA);
        assertThat(accepted.getStatus()).isEqualTo(ResignationStatus.ACCEPTED);
        assertThat(accepted.getOffboardingCaseId()).isNotNull();
        assertThat(empMemA.getEmploymentStatus()).isEqualTo("ACTIVE");

        // Duplicate acceptance is blocked
        assertThatThrownBy(() -> resignationService.acceptResignation(entity.getId(), new AcceptResignationRequest(), hrPrincipalA))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("already accepted");
    }

    @Test
    void scenarioB_hrDeclinesResignation_createsNoOffboardingAndKeepsEmployeeActive() {
        OffboardingResignationRequest entity = OffboardingResignationRequest.builder()
                .company(companyA).requestCode("RES-0002").membership(empMemA).employeeUser(empUserA)
                .employeeName("Emp Alpha").submissionDate(LocalDate.now())
                .proposedLastWorkingDay(LocalDate.now().plusDays(15)).contractualNoticeDays(30)
                .reason("Personal").detailedExplanation("Details")
                .letterFilename("res.pdf").letterContentType("application/pdf").letterData("pdf".getBytes())
                .status(ResignationStatus.PENDING_HR_REVIEW).build();
        entity.setId(UUID.randomUUID());
        when(resignationRepository.findByIdAndCompanyIdForUpdate(entity.getId(), companyA.getId())).thenReturn(Optional.of(entity));

        ResignationRequestDto declined = resignationService.declineResignation(
                entity.getId(), new DeclineResignationRequest("Project critical period"), hrPrincipalA);
        assertThat(declined.getStatus()).isEqualTo(ResignationStatus.DECLINED);
        assertThat(declined.getOffboardingCaseId()).isNull();
        assertThat(empMemA.getEmploymentStatus()).isEqualTo("ACTIVE");
        verify(caseRepository, never()).save(any());
    }

    @Test
    void scenarioC_clarificationWorkflow_transitionsCorrectly() {
        OffboardingResignationRequest entity = OffboardingResignationRequest.builder()
                .company(companyA).requestCode("RES-0003").membership(empMemA).employeeUser(empUserA)
                .employeeName("Emp Alpha").submissionDate(LocalDate.now())
                .proposedLastWorkingDay(LocalDate.now().plusDays(20)).contractualNoticeDays(30)
                .reason("Relocation").detailedExplanation("Details")
                .letterFilename("res.pdf").letterContentType("application/pdf").letterData("pdf".getBytes())
                .status(ResignationStatus.PENDING_HR_REVIEW).build();
        entity.setId(UUID.randomUUID());
        when(resignationRepository.findByIdAndCompanyIdForUpdate(entity.getId(), companyA.getId())).thenReturn(Optional.of(entity));

        resignationService.requestClarification(entity.getId(), new ClarificationRequest("Please confirm handover plan"), hrPrincipalA);
        assertThat(entity.getStatus()).isEqualTo(ResignationStatus.CLARIFICATION_REQUESTED);

        resignationService.respondToClarification(entity.getId(), new ClarificationRequest("Handover doc attached"), null, empPrincipalA);
        assertThat(entity.getStatus()).isEqualTo(ResignationStatus.UNDER_REVIEW);
    }

    @Test
    void scenarioD_and_F_withdrawalAndLwdAmendment() {
        OffboardingCase obCase = OffboardingCase.builder()
                .company(companyA).membership(empMemA).employeeUser(empUserA)
                .employeeName("Emp Alpha").exitType(ExitType.RESIGNATION)
                .approvedLastWorkingDay(LocalDate.now().plusDays(30))
                .status(OffboardingStatus.NOTICE_PERIOD).build();
        obCase.setId(UUID.randomUUID());

        OffboardingResignationRequest entity = OffboardingResignationRequest.builder()
                .company(companyA).requestCode("RES-0004").membership(empMemA).employeeUser(empUserA)
                .employeeName("Emp Alpha").submissionDate(LocalDate.now())
                .proposedLastWorkingDay(LocalDate.now().plusDays(30))
                .approvedLastWorkingDay(LocalDate.now().plusDays(30)).contractualNoticeDays(30)
                .reason("Growth").detailedExplanation("Details")
                .letterFilename("res.pdf").letterContentType("application/pdf").letterData("pdf".getBytes())
                .status(ResignationStatus.ACCEPTED).offboardingCase(obCase).build();
        entity.setId(UUID.randomUUID());

        when(resignationRepository.findByIdAndCompanyIdForUpdate(entity.getId(), companyA.getId())).thenReturn(Optional.of(entity));
        when(caseRepository.findByIdAndCompanyIdForUpdate(obCase.getId(), companyA.getId())).thenReturn(Optional.of(obCase));

        // Scenario F: Amend LWD
        LocalDate extended = LocalDate.now().plusDays(45);
        resignationService.amendApprovedLwd(entity.getId(), new AmendLwdRequest(extended, "Knowledge transfer extension"), hrPrincipalA);
        assertThat(entity.getApprovedLastWorkingDay()).isEqualTo(extended);
        assertThat(obCase.getApprovedLastWorkingDay()).isEqualTo(extended);

        // Scenario D: Withdrawal
        resignationService.requestWithdrawal(entity.getId(), new WithdrawalRequest("Decided to stay"), empPrincipalA);
        assertThat(entity.getStatus()).isEqualTo(ResignationStatus.WITHDRAWAL_REQUESTED);

        resignationService.reviewWithdrawal(entity.getId(), new WithdrawalDecisionRequest(true, "Approved retention"), hrPrincipalA);
        assertThat(entity.getStatus()).isEqualTo(ResignationStatus.WITHDRAWN);
        assertThat(obCase.getStatus()).isEqualTo(OffboardingStatus.CANCELLED);
        assertThat(obCase.getCancellationReason()).isEqualTo("Approved retention");
    }

    @Test
    void scenarioG_unauthorizedAndCrossTenantAccessRejected() {
        OffboardingResignationRequest entity = OffboardingResignationRequest.builder()
                .company(companyA).requestCode("RES-0005").membership(empMemA).employeeUser(empUserA)
                .employeeName("Emp Alpha").reportingManager(mgrUserA).submissionDate(LocalDate.now())
                .proposedLastWorkingDay(LocalDate.now().plusDays(30)).contractualNoticeDays(30)
                .reason("Growth").detailedExplanation("Details")
                .letterFilename("res.pdf").letterContentType("application/pdf").letterData("pdf".getBytes())
                .status(ResignationStatus.PENDING_HR_REVIEW).build();
        entity.setId(UUID.randomUUID());

        when(resignationRepository.findByIdAndCompanyId(entity.getId(), companyA.getId())).thenReturn(Optional.of(entity));
        when(resignationRepository.findByIdAndCompanyIdForUpdate(entity.getId(), companyA.getId())).thenReturn(Optional.of(entity));

        // Other employee cannot view
        assertThatThrownBy(() -> resignationService.getResignation(entity.getId(), otherEmpPrincipalA, false))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("not authorized");

        // Employee cannot approve own resignation
        assertThatThrownBy(() -> resignationService.acceptResignation(entity.getId(), new AcceptResignationRequest(), empPrincipalA))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("cannot approve their own resignation");

        // Cross-tenant access rejected
        TenantContext.setCompanyId(companyB.getId());
        when(resignationRepository.findByIdAndCompanyId(entity.getId(), companyB.getId())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> resignationService.getResignation(entity.getId(), hrPrincipalA, true))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("not found");
    }
}
