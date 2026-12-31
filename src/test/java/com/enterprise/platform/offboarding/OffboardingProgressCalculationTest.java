package com.enterprise.platform.offboarding;

import com.enterprise.platform.assets.model.Asset;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.offboarding.model.*;
import com.enterprise.platform.offboarding.model.OffboardingEnums.*;
import com.enterprise.platform.offboarding.service.OffboardingService;
import com.enterprise.platform.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@ExtendWith(MockitoExtension.class)
class OffboardingProgressCalculationTest {

    @InjectMocks
    private OffboardingService service;

    private OffboardingCase obCase;
    private OffboardingResignationRequest acceptedResignation;

    @BeforeEach
    void setUp() {
        Company company = new Company();
        company.setId(UUID.randomUUID());
        User emp = new User();
        emp.setId(UUID.randomUUID());
        emp.setFullName("Emp One");
        CompanyMembership membership = new CompanyMembership();
        membership.setId(UUID.randomUUID());

        UUID resId = UUID.randomUUID();
        acceptedResignation = new OffboardingResignationRequest();
        acceptedResignation.setId(resId);
        acceptedResignation.setStatus(ResignationStatus.ACCEPTED);

        obCase = OffboardingCase.builder()
                .company(company)
                .membership(membership)
                .employeeUser(emp)
                .employeeName("Emp One")
                .exitType(ExitType.RESIGNATION)
                .resignationRequestId(resId)
                .approvedLastWorkingDay(LocalDate.now().minusDays(1))
                .status(OffboardingStatus.IN_PROGRESS)
                .assetClearanceStatus(AssetClearanceStatus.CLEARED)
                .build();
        obCase.setId(UUID.randomUUID());
    }

    private OffboardingTask completedTask(OffboardingDepartment dept, String title, boolean mandatory) {
        return OffboardingTask.builder()
                .assignedDepartment(dept)
                .title(title)
                .mandatory(mandatory)
                .approvalRequired(false)
                .status(OffboardingTaskStatus.COMPLETED)
                .build();
    }

    private OffboardingAssetReturn assetReturn(String name, AssetReturnStatus status) {
        Asset a = new Asset();
        a.setId(UUID.randomUUID());
        a.setName(name);
        return OffboardingAssetReturn.builder()
                .asset(a)
                .returnStatus(status)
                .build();
    }

    @Test
    void resignationApprovedAndTasksDone_butAssetPendingReturn_mustNotShow100Percent() {
        OffboardingService.OffboardingProgressResult result = service.calculateOffboardingProgress(
                obCase,
                List.of(completedTask(OffboardingDepartment.IT, "Revoke SSO", true)),
                List.of(assetReturn("Laptop", AssetReturnStatus.PENDING)),
                List.of(),
                acceptedResignation,
                null
        );

        assertThat(result.completionPercentage()).isLessThan(100);
        assertThat(result.blockingReasons()).anyMatch(r -> r.contains("Laptop"));
    }

    @Test
    void assetsReturned_butItAccessRevocationPending_mustNotShow100Percent() {
        OffboardingTask pendingItTask = OffboardingTask.builder()
                .assignedDepartment(OffboardingDepartment.IT)
                .title("Disable Company Email")
                .mandatory(true)
                .approvalRequired(true)
                .status(OffboardingTaskStatus.PENDING)
                .build();

        OffboardingService.OffboardingProgressResult result = service.calculateOffboardingProgress(
                obCase,
                List.of(pendingItTask),
                List.of(assetReturn("Laptop", AssetReturnStatus.RETURNED)),
                List.of(),
                acceptedResignation,
                null
        );

        assertThat(result.completionPercentage()).isLessThan(100);
        assertThat(result.blockingReasons()).anyMatch(r -> r.contains("Disable Company Email"));
    }

    @Test
    void allTasksAndAssetsDone_butFinalSettlementPendingApproval_mustNotShow100Percent() {
        OffboardingFinalSettlement fs = OffboardingFinalSettlement.builder()
                .status(FinalSettlementStatus.PENDING_APPROVAL)
                .netFinalSettlement(BigDecimal.valueOf(50000))
                .build();

        OffboardingService.OffboardingProgressResult result = service.calculateOffboardingProgress(
                obCase,
                List.of(completedTask(OffboardingDepartment.HR, "Exit Interview", true)),
                List.of(assetReturn("Laptop", AssetReturnStatus.RETURNED)),
                List.of(),
                acceptedResignation,
                fs
        );

        assertThat(result.completionPercentage()).isLessThan(100);
        assertThat(result.blockingReasons()).anyMatch(r -> r.contains("Final settlement"));
    }

    @Test
    void allMandatoryClearancesAndSettlementApproved_optionalTaskPendingIgnored_shows100Percent() {
        OffboardingTask optionalTask = OffboardingTask.builder()
                .assignedDepartment(OffboardingDepartment.HR)
                .title("Optional farewell note")
                .mandatory(false)
                .status(OffboardingTaskStatus.PENDING)
                .build();
        OffboardingFinalSettlement fs = OffboardingFinalSettlement.builder()
                .status(FinalSettlementStatus.APPROVED)
                .netFinalSettlement(BigDecimal.valueOf(50000))
                .build();

        OffboardingService.OffboardingProgressResult result = service.calculateOffboardingProgress(
                obCase,
                List.of(completedTask(OffboardingDepartment.IT, "Revoke SSO", true), optionalTask),
                List.of(assetReturn("Laptop", AssetReturnStatus.RETURNED)),
                List.of(),
                acceptedResignation,
                fs
        );

        assertThat(result.completionPercentage()).isEqualTo(100);
        assertThat(result.blockingReasons()).isEmpty();
    }
}
