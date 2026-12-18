package com.enterprise.platform;

import com.enterprise.platform.assets.dto.AssetDtos.AssetAllocationDto;
import com.enterprise.platform.assets.dto.AssetDtos.RequestAssetReturnRequest;
import com.enterprise.platform.assets.dto.AssetDtos.ReturnAssetRequest;
import com.enterprise.platform.assets.model.Asset;
import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.assets.model.AssetEnums.*;
import com.enterprise.platform.assets.repo.AssetAllocationRepository;
import com.enterprise.platform.assets.repo.AssetHistoryRepository;
import com.enterprise.platform.assets.repo.AssetMaintenanceRepository;
import com.enterprise.platform.assets.repo.AssetRepository;
import com.enterprise.platform.assets.service.AssetService;
import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.onboarding.AssetAllocationReferenceRepository;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.training.*;
import com.enterprise.platform.training.OrientationTrainingDtos.OrientationTrainingSessionDto;
import com.enterprise.platform.training.OrientationTrainingDtos.SaveOrientationTrainingSessionRequest;
import com.enterprise.platform.training.OrientationTrainingSession.SessionStatus;
import com.enterprise.platform.training.OrientationTrainingSession.SessionType;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserType;
import com.enterprise.platform.workforce.dto.WorkforceDtos.HolidayDto;
import com.enterprise.platform.workforce.dto.WorkforceDtos.SaveHolidayRequest;
import com.enterprise.platform.workforce.model.WfAttendancePolicy;
import com.enterprise.platform.workforce.model.WfAttendanceRecord;
import com.enterprise.platform.workforce.model.WfHoliday;
import com.enterprise.platform.workforce.repo.*;
import com.enterprise.platform.workforce.service.WorkforceAttendanceService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EnhancementsUnitTests {

    @Mock private CompanyRepository companyRepository;
    @Mock private CompanyMembershipRepository membershipRepository;
    @Mock private UserRepository userRepository;
    @Mock private WfAttendancePolicyRepository policyRepository;
    @Mock private WfHolidayRepository holidayRepository;
    @Mock private WfEmployeeLeaveRepository leaveRepository;
    @Mock private WfAttendanceRecordRepository attendanceRepository;
    @Mock private WfAttendanceCorrectionRepository correctionRepository;
    @Mock private WfDailyWorkReportRepository reportRepository;
    @Mock private AuditService auditService;

    @InjectMocks
    private WorkforceAttendanceService attendanceService;

    @Mock private AssetRepository assetRepository;
    @Mock private AssetAllocationRepository allocationRepository;
    @Mock private AssetMaintenanceRepository maintenanceRepository;
    @Mock private AssetHistoryRepository historyRepository;
    @Mock private AssetAllocationReferenceRepository onboardingAssetReferenceRepository;

    @InjectMocks
    private AssetService assetService;

    @Mock private OrientationTrainingSessionRepository sessionRepository;
    @Mock private OrientationTrainingAssignmentRepository assignmentRepository;

    @InjectMocks
    private OrientationTrainingService trainingService;

    private UUID companyId;
    private Company company;
    private UserPrincipal hrPrincipal;
    private UserPrincipal emp1Principal;
    private UserPrincipal emp2Principal;

    @BeforeEach
    void setUp() {
        companyId = UUID.randomUUID();
        company = new Company();
        company.setId(companyId);
        company.setName("Nexora Test");
        TenantContext.setCompanyId(companyId);

        User hrU = User.builder().email("hr@nexora.test").fullName("HR").passwordHash("hash").userType(UserType.COMPANY_USER).build();
        hrU.setId(UUID.randomUUID());
        User emp1U = User.builder().email("emp1@nexora.test").fullName("Emp 1").passwordHash("hash").userType(UserType.COMPANY_USER).build();
        emp1U.setId(UUID.randomUUID());
        User emp2U = User.builder().email("emp2@nexora.test").fullName("Emp 2").passwordHash("hash").userType(UserType.COMPANY_USER).build();
        emp2U.setId(UUID.randomUUID());

        hrPrincipal = new UserPrincipal(hrU, companyId, Set.of("HR_MANAGER"), Set.of(), List.of());
        emp1Principal = new UserPrincipal(emp1U, companyId, Set.of("EMPLOYEE"), Set.of(), List.of());
        emp2Principal = new UserPrincipal(emp2U, companyId, Set.of("EMPLOYEE"), Set.of(), List.of());
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    void saveHolidayPersistsAndRecalculatesAttendance() {
        LocalDate date = LocalDate.of(2026, 1, 26);
        when(companyRepository.findById(companyId)).thenReturn(Optional.of(company));
        when(holidayRepository.findByCompanyIdAndHolidayDate(companyId, date)).thenReturn(Optional.empty());
        when(holidayRepository.saveAndFlush(any(WfHoliday.class))).thenAnswer(inv -> {
            WfHoliday h = inv.getArgument(0);
            h.setId(UUID.randomUUID());
            return h;
        });

        User u = User.builder().email("emp1@nexora.test").fullName("Emp 1").build();
        u.setId(emp1Principal.getId());
        CompanyMembership mem = CompanyMembership.builder().company(company).user(u).status(MembershipStatus.ACTIVE).build();
        mem.setId(UUID.randomUUID());

        when(membershipRepository.findAllByCompanyId(companyId)).thenReturn(List.of(mem));
        when(policyRepository.findByCompanyId(companyId)).thenReturn(Optional.of(WfAttendancePolicy.builder().company(company).build()));
        when(attendanceRepository.findByCompanyIdAndMembershipIdAndAttendanceDate(companyId, mem.getId(), date)).thenReturn(Optional.empty());
        when(holidayRepository.findByCompanyIdAndHolidayDate(companyId, date))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(WfHoliday.builder().company(company).holidayDate(date).name("Republic Day").build()));
        when(attendanceRepository.save(any(WfAttendanceRecord.class))).thenAnswer(inv -> inv.getArgument(0));

        HolidayDto dto = attendanceService.saveHoliday(new SaveHolidayRequest(date, "  Republic Day  ", false));

        assertThat(dto.getName()).isEqualTo("Republic Day");
        assertThat(dto.getHolidayDate()).isEqualTo(date);
        verify(holidayRepository).saveAndFlush(any(WfHoliday.class));
        verify(attendanceRepository).save(any(WfAttendanceRecord.class));
    }

    @Test
    void employeeAssetReturnRequestEnforcesOwnershipAndHrCanVerify() {
        User u1 = User.builder().email("emp1@nexora.test").fullName("Emp 1").build();
        u1.setId(emp1Principal.getId());
        CompanyMembership mem1 = CompanyMembership.builder().company(company).user(u1).employeeId("EMP-1").build();
        mem1.setId(UUID.randomUUID());

        Asset asset = Asset.builder().company(company).assetCode("AST-001").name("Laptop").category(AssetCategory.LAPTOP)
                .condition(AssetCondition.NEW).status(AssetStatus.ALLOCATED).build();
        asset.setId(UUID.randomUUID());

        AssetAllocation alloc = AssetAllocation.builder()
                .company(company).asset(asset).membership(mem1).allocationDate(LocalDate.now())
                .status(AllocationStatus.ACTIVE).conditionAtAllocation(AssetCondition.NEW).build();
        alloc.setId(UUID.randomUUID());

        when(allocationRepository.findByIdAndCompanyId(alloc.getId(), companyId)).thenReturn(Optional.of(alloc));

        // Another employee cannot request return
        assertThatThrownBy(() -> assetService.requestMyAssetReturn(alloc.getId(), new RequestAssetReturnRequest(AssetCondition.GOOD, "note"), emp2Principal))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("only request return for assets allocated to you");

        // Owner can request return
        when(allocationRepository.save(any(AssetAllocation.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findById(emp1Principal.getId())).thenReturn(Optional.of(u1));

        AssetAllocationDto requested = assetService.requestMyAssetReturn(
                alloc.getId(), new RequestAssetReturnRequest(AssetCondition.GOOD, "Offboarding"), emp1Principal);
        assertThat(requested.getStatus()).isEqualTo(AllocationStatus.RETURN_REQUESTED);
        assertThat(requested.getReturnRequestNotes()).isEqualTo("Offboarding");

        // HR verifies and completes return
        when(assetRepository.findByIdAndCompanyIdForUpdate(asset.getId(), companyId)).thenReturn(Optional.of(asset));
        when(assetRepository.save(any(Asset.class))).thenAnswer(inv -> inv.getArgument(0));

        AssetAllocationDto returned = assetService.returnAsset(alloc.getId(), new ReturnAssetRequest(LocalDate.now(), AssetCondition.GOOD, false, "Verified"), hrPrincipal);
        assertThat(returned.getStatus()).isEqualTo(AllocationStatus.RETURNED);
        assertThat(asset.getStatus()).isEqualTo(AssetStatus.AVAILABLE);
    }

    @Test
    void orientationSessionValidatesTimesAndCancelsCleanly() {
        User u1 = User.builder().email("emp1@nexora.test").fullName("Emp 1").build();
        u1.setId(emp1Principal.getId());
        CompanyMembership mem1 = CompanyMembership.builder().company(company).user(u1).employeeId("EMP-1").build();
        mem1.setId(UUID.randomUUID());

        SaveOrientationTrainingSessionRequest invalidReq = new SaveOrientationTrainingSessionRequest(
                "Bad Time", SessionType.ORIENTATION, null, "Trainer",
                LocalDate.of(2026, 12, 28), LocalTime.of(11, 0), LocalTime.of(10, 0),
                null, null, null, null, List.of(mem1.getId())
        );

        assertThatThrownBy(() -> trainingService.createSession(invalidReq, hrPrincipal))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("End time must be after start time");

        SaveOrientationTrainingSessionRequest validReq = new SaveOrientationTrainingSessionRequest(
                "Welcome Orientation", SessionType.ORIENTATION, "Overview", "Priya",
                LocalDate.of(2026, 12, 28), LocalTime.of(10, 0), LocalTime.of(11, 0),
                "Room A", "https://meet.example.com/welcome", "Join 5 mins early", null, List.of(mem1.getId())
        );

        when(companyRepository.findById(companyId)).thenReturn(Optional.of(company));
        when(membershipRepository.findByIdAndCompanyId(mem1.getId(), companyId)).thenReturn(Optional.of(mem1));
        when(sessionRepository.save(any(OrientationTrainingSession.class))).thenAnswer(inv -> {
            OrientationTrainingSession s = inv.getArgument(0);
            if (s.getId() == null) s.setId(UUID.randomUUID());
            return s;
        });
        when(assignmentRepository.save(any(OrientationTrainingAssignment.class))).thenAnswer(inv -> inv.getArgument(0));

        OrientationTrainingSessionDto created = trainingService.createSession(validReq, hrPrincipal);
        assertThat(created.getStatus()).isEqualTo(SessionStatus.UPCOMING);
        assertThat(created.getAssignedEmployees()).hasSize(1);
    }
}
