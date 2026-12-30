package com.enterprise.platform;

import com.enterprise.platform.assets.dto.AssetDtos.*;
import com.enterprise.platform.assets.model.*;
import com.enterprise.platform.assets.model.AssetEnums.*;
import com.enterprise.platform.assets.repo.*;
import com.enterprise.platform.assets.service.AssetService;
import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.*;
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
import com.enterprise.platform.workforce.dto.WorkforceDtos.*;
import com.enterprise.platform.workforce.model.*;
import com.enterprise.platform.workforce.model.WorkforceEnums.*;
import com.enterprise.platform.workforce.repo.*;
import com.enterprise.platform.workforce.service.WorkforceAttendanceService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NexoraEnhancementsV3UnitTests {

    @Mock private CompanyRepository companyRepository;
    @Mock private CompanyMembershipRepository membershipRepository;
    @Mock private UserRepository userRepository;

    @Mock private AssetRepository assetRepository;
    @Mock private AssetCategoryRepository categoryRepository;
    @Mock private AssetAllocationRepository allocationRepository;
    @Mock private AssetMaintenanceRepository maintenanceRepository;
    @Mock private AssetDamageRepository damageRepository;
    @Mock private AssetMaintenanceDocumentRepository maintenanceDocumentRepository;
    @Mock private AssetHistoryRepository historyRepository;
    @Mock private AssetAllocationReferenceRepository onboardingAssetRefRepository;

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
    @Mock private WfPayrollRecordRepository payrollRecordRepository;
    @Mock private WfPayrollAdjustmentRepository payrollAdjustmentRepository;

    @Mock private WfAttendancePolicyRepository attendancePolicyRepository;
    @Mock private WfHolidayRepository holidayRepository;
    @Mock private WfEmployeeLeaveRepository leaveRepository;
    @Mock private WfLeavePolicyRepository leavePolicyRepository;
    @Mock private WfLeaveCreditRepository leaveCreditRepository;
    @Mock private WfAttendanceRecordRepository attendanceRepository;
    @Mock private WfAttendanceCorrectionRepository correctionRepository;
    @Mock private WfDailyWorkReportRepository reportRepository;

    @Mock private AuditService auditService;

    private AssetService assetService;
    private OffboardingService offboardingService;
    private WorkforceAttendanceService attendanceService;

    private Company company;
    private User hrUser;
    private User empUser;
    private CompanyMembership empMembership;
    private UserPrincipal hrPrincipal;
    private UserPrincipal empPrincipal;

    @BeforeEach
    void setUp() {
        assetService = new AssetService(
                assetRepository, categoryRepository, allocationRepository,
                maintenanceRepository, damageRepository, maintenanceDocumentRepository,
                historyRepository, onboardingAssetRefRepository,
                companyRepository, membershipRepository, userRepository, auditService
        );
        offboardingService = new OffboardingService(
                companyRepository, membershipRepository, userRepository,
                caseRepository, templateRepository, taskRepository, assetReturnRepository,
                inspectionRepository, recoveryRepository, recoveryTransactionRepository,
                notificationRepository, notificationService,
                resignationRepository, exitInterviewRepository, finalSettlementRepository, documentRepository,
                allocationRepository, assetRepository, damageRepository, historyRepository,
                assetService, auditService, payrollRecordRepository, payrollAdjustmentRepository
        );
        attendanceService = new WorkforceAttendanceService(
                companyRepository, membershipRepository, userRepository,
                attendancePolicyRepository, holidayRepository, leaveRepository,
                leavePolicyRepository, leaveCreditRepository,
                attendanceRepository, correctionRepository, reportRepository, auditService
        );

        company = Company.builder().name("Nexora ERP").slug("nexora").status(CompanyStatus.ACTIVE).build();
        company.setId(UUID.randomUUID());
        TenantContext.setCompanyId(company.getId());

        hrUser = User.builder().email("hr@nexora.test").fullName("HR Manager").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        hrUser.setId(UUID.randomUUID());
        hrPrincipal = new UserPrincipal(hrUser, company.getId(), Set.of(), Set.of(),
                List.of(new SimpleGrantedAuthority("offboarding.cases.manage"), new SimpleGrantedAuthority("assets.manage")));

        empUser = User.builder().email("emp@nexora.test").fullName("John Employee").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        empUser.setId(UUID.randomUUID());
        empMembership = CompanyMembership.builder().company(company).user(empUser).employeeId("EMP-001").status(MembershipStatus.ACTIVE)
                .joiningDate(LocalDate.of(2026, 1, 1)).build();
        empMembership.setId(UUID.randomUUID());
        empPrincipal = new UserPrincipal(empUser, company.getId(), Set.of(), Set.of(),
                List.of(new SimpleGrantedAuthority("workforce.self.access")));
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    // Scenario 1: Damage separated from Maintenance -> Vendor Repair -> Return
    @Test
    void damageRegistrationSeparatedFromMaintenanceAndLinkedToVendorRepair() {
        Asset mouse = Asset.builder().company(company).assetCode("AST-0009").name("Mouse")
                .category("MOUSE").purchaseCost(new BigDecimal("1500.00"))
                .condition(AssetCondition.GOOD).status(AssetStatus.ALLOCATED).build();
        mouse.setId(UUID.randomUUID());
        AssetAllocation alloc = AssetAllocation.builder().company(company).asset(mouse).membership(empMembership)
                .allocationDate(LocalDate.of(2026, 2, 1)).status(AllocationStatus.ACTIVE).build();
        alloc.setId(UUID.randomUUID());

        when(allocationRepository.findByIdAndCompanyId(alloc.getId(), company.getId())).thenReturn(Optional.of(alloc));
        when(assetRepository.findByIdAndCompanyIdForUpdate(mouse.getId(), company.getId())).thenReturn(Optional.of(mouse));
        when(allocationRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(assetRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(damageRepository.countByCompanyId(company.getId())).thenReturn(0L);
        when(damageRepository.save(any())).thenAnswer(inv -> {
            AssetDamage d = inv.getArgument(0);
            if (d.getId() == null) d.setId(UUID.randomUUID());
            return d;
        });

        ReturnAssetRequest retReq = new ReturnAssetRequest(LocalDate.of(2026, 12, 30), AssetCondition.DAMAGED, true, "Scroll wheel broken");
        assetService.returnAsset(alloc.getId(), retReq, hrPrincipal);

        // Must create AssetDamage, NOT AssetMaintenance
        verify(damageRepository, times(1)).save(any(AssetDamage.class));
        verify(maintenanceRepository, never()).save(any(AssetMaintenance.class));
        assertThat(mouse.getStatus()).isEqualTo(AssetStatus.DAMAGED);

        // Now send damage for vendor repair
        AssetDamage dmg = AssetDamage.builder().company(company).damageCode("DMG-0001").asset(mouse)
                .membership(empMembership).damageDescription("Scroll wheel broken")
                .inspectionDate(LocalDate.of(2026, 12, 30)).status(DamageStatus.APPROVED).build();
        dmg.setId(UUID.randomUUID());
        when(damageRepository.findByIdAndCompanyId(dmg.getId(), company.getId())).thenReturn(Optional.of(dmg));
        when(allocationRepository.existsByAssetIdAndStatusIn(eq(mouse.getId()), any())).thenReturn(false);
        when(maintenanceRepository.save(any())).thenAnswer(inv -> {
            AssetMaintenance m = inv.getArgument(0);
            if (m.getId() == null) m.setId(UUID.randomUUID());
            return m;
        });

        SendForRepairRequest repairReq = new SendForRepairRequest("TechFix Vendor", "9876543210", "Replace scroll sensor", new BigDecimal("400.00"), LocalDate.of(2027, 1, 5));
        AssetMaintenanceDto maintDto = assetService.sendDamageForRepair(dmg.getId(), repairReq, hrPrincipal);
        assertThat(maintDto.getDamageId()).isEqualTo(dmg.getId());
        assertThat(maintDto.getStatus()).isEqualTo(MaintenanceStatus.PENDING_DISPATCH);
        assertThat(dmg.getStatus()).isEqualTo(DamageStatus.SENT_FOR_REPAIR);
        assertThat(mouse.getStatus()).isEqualTo(AssetStatus.UNDER_MAINTENANCE);

        // Complete repair -> updates asset to AVAILABLE and damage to REPAIRED
        AssetMaintenance maintEntity = AssetMaintenance.builder().company(company).asset(mouse).damageId(dmg.getId())
                .issueDescription("Replace scroll sensor").reportedDate(LocalDate.now()).status(MaintenanceStatus.UNDER_REPAIR).build();
        maintEntity.setId(maintDto.getId());
        when(maintenanceRepository.findByIdAndCompanyId(maintEntity.getId(), company.getId())).thenReturn(Optional.of(maintEntity));

        ResolveMaintenanceRequest resolveReq = new ResolveMaintenanceRequest(MaintenanceStatus.RETURNED, AssetCondition.GOOD, new BigDecimal("350.00"), "Fixed and returned");
        assetService.resolveMaintenance(maintEntity.getId(), resolveReq, hrPrincipal);
        assertThat(mouse.getStatus()).isEqualTo(AssetStatus.AVAILABLE);
        assertThat(mouse.getCondition()).isEqualTo(AssetCondition.GOOD);
        assertThat(dmg.getStatus()).isEqualTo(DamageStatus.REPAIRED);
    }

    // Scenario 2 & 3: Asset Recovery in F&F Settlement (Paid not deducted twice; Approved automatically deducted) + Dynamic Document Upload
    @Test
    void finalSettlementDeductsOnlyUnpaidApprovedRecoveriesAndSupportsDynamicDocuments() {
        OffboardingCase obCase = OffboardingCase.builder().company(company).membership(empMembership)
                .employeeUser(empUser).employeeName("John Employee").employeeIdCode("EMP-001")
                .exitType(ExitType.RESIGNATION).proposedLastWorkingDay(LocalDate.of(2027, 1, 15))
                .noticeBuyoutAmount(BigDecimal.ZERO).build();
        obCase.setId(UUID.randomUUID());

        Asset mouse = Asset.builder().company(company).assetCode("AST-0009").name("Mouse")
                .purchaseCost(new BigDecimal("1500.00")).condition(AssetCondition.DAMAGED).build();
        mouse.setId(UUID.randomUUID());
        Asset keyboard = Asset.builder().company(company).assetCode("AST-0010").name("Keyboard")
                .purchaseCost(new BigDecimal("2000.00")).condition(AssetCondition.DAMAGED).build();
        keyboard.setId(UUID.randomUUID());

        // Recovery 1: Approved & Unpaid -> ₹1,200 MUST be deducted in F&F
        OffboardingAssetRecovery unpaidRec = OffboardingAssetRecovery.builder()
                .company(company).offboardingCase(obCase).asset(mouse).membership(empMembership)
                .reason(RecoveryReason.DAMAGED).originalAssetValue(new BigDecimal("1500.00"))
                .recoveryAmount(new BigDecimal("1200.00"))
                .chargeStatus(RecoveryChargeStatus.APPROVED).paymentStatus(RecoveryPaymentStatus.PENDING).build();
        unpaidRec.setId(UUID.randomUUID());

        // Recovery 2: Already Paid via Direct Payment -> ₹800 MUST NOT be deducted again!
        OffboardingAssetRecovery paidRec = OffboardingAssetRecovery.builder()
                .company(company).offboardingCase(obCase).asset(keyboard).membership(empMembership)
                .reason(RecoveryReason.DAMAGED).originalAssetValue(new BigDecimal("2000.00"))
                .recoveryAmount(new BigDecimal("800.00"))
                .chargeStatus(RecoveryChargeStatus.SETTLED).paymentStatus(RecoveryPaymentStatus.PAID)
                .recoveryMethod(RecoveryMethod.DIRECT_PAYMENT).build();
        paidRec.setId(UUID.randomUUID());

        when(caseRepository.findByIdAndCompanyId(obCase.getId(), company.getId())).thenReturn(Optional.of(obCase));
        when(finalSettlementRepository.findByOffboardingCaseId(obCase.getId())).thenReturn(Optional.empty());
        when(recoveryRepository.findAllByOffboardingCaseIdOrderByCreatedAtAsc(obCase.getId())).thenReturn(List.of(unpaidRec, paidRec));
        when(damageRepository.findAllByCompanyIdAndMembershipIdAndEmployeeLiableTrueAndRecoveryStatus(any(), any(), any())).thenReturn(List.of());
        when(finalSettlementRepository.save(any())).thenAnswer(inv -> {
            OffboardingFinalSettlement fs = inv.getArgument(0);
            if (fs.getId() == null) fs.setId(UUID.randomUUID());
            return fs;
        });

        SaveFinalSettlementRequest fsReq = new SaveFinalSettlementRequest();
        fsReq.setOutstandingSalary(new BigDecimal("50000.00"));
        fsReq.setSubmitForApproval(true);
        FinalSettlementDto dto = offboardingService.saveFinalSettlement(obCase.getId(), fsReq, hrPrincipal);

        assertThat(dto.getAssetRecoveryCharges()).isEqualByComparingTo("1200.00");
        assertThat(dto.getNetFinalSettlement()).isEqualByComparingTo("48800.00");
        assertThat(dto.getAssetRecoveryBreakdown()).hasSize(2);

        // Dynamic Document Upload & Replace
        when(documentRepository.save(any())).thenAnswer(inv -> {
            OffboardingDocument d = inv.getArgument(0);
            if (d.getId() == null) d.setId(UUID.randomUUID());
            return d;
        });
        MockMultipartFile pdf = new MockMultipartFile("file", "noc.pdf", "application/pdf", "PDF-DATA".getBytes());
        OffboardingDocumentDto uploaded = offboardingService.uploadDocument(obCase.getId(), pdf, "IT NOC Form", "Signed IT NOC", "Clearance", LocalDate.of(2026, 12, 30), hrPrincipal);
        assertThat(uploaded.isUploaded()).isTrue();
        assertThat(uploaded.getCategory()).isEqualTo("Clearance");
        assertThat(uploaded.getDocumentType()).isEqualTo(ExitDocumentType.CUSTOM_UPLOAD);
    }

    // Scenario 4 & 5: Recurring & One-Time Holiday Management (No duplicates + Leap year + Single-year override)
    @Test
    void recurringHolidaysGenerateNextYearWithoutDuplicatesAndHandleLeapYears() {
        WfHoliday christmas2026 = WfHoliday.builder()
                .company(company).holidayDate(LocalDate.of(2026, 12, 25)).name("Christmas")
                .recurrenceType("EVERY_YEAR").recurrenceMonth(12).recurrenceDay(25).status("ACTIVE").build();
        christmas2026.setId(UUID.randomUUID());

        WfHoliday leapHoliday2024 = WfHoliday.builder()
                .company(company).holidayDate(LocalDate.of(2024, 2, 29)).name("Leap Day")
                .recurrenceType("EVERY_YEAR").recurrenceMonth(2).recurrenceDay(29).status("ACTIVE").build();
        leapHoliday2024.setId(UUID.randomUUID());

        when(holidayRepository.findAllByCompanyIdAndRecurrenceTypeAndParentHolidayIdIsNull(company.getId(), "EVERY_YEAR"))
                .thenReturn(List.of(christmas2026, leapHoliday2024));
        when(holidayRepository.findByCompanyIdAndHolidayDate(eq(company.getId()), any())).thenReturn(Optional.empty());
        when(holidayRepository.existsByCompanyIdAndParentHolidayIdAndHolidayDateBetween(eq(company.getId()), any(), any(), any())).thenReturn(false);

        List<WfHoliday> savedHolidays = new ArrayList<>();
        when(holidayRepository.save(any())).thenAnswer(inv -> {
            WfHoliday h = inv.getArgument(0);
            savedHolidays.add(h);
            return h;
        });

        attendanceService.ensureRecurringHolidaysForYear(company.getId(), 2027);
        assertThat(savedHolidays).hasSize(2);
        assertThat(savedHolidays.get(0).getHolidayDate()).isEqualTo(LocalDate.of(2027, 12, 25));
        assertThat(savedHolidays.get(1).getHolidayDate()).isEqualTo(LocalDate.of(2027, 2, 28)); // Leap year handled safely!
    }

    // Scenario 6 & 7: Monthly Leave Credit + No Duplicate Credits + Apply + Approve + Cancel Restoration
    @Test
    void monthlyLeaveCreditsAndCancellationRestoreBalance() {
        WfLeavePolicy casualMonthly = WfLeavePolicy.builder()
                .company(company).leaveType("CASUAL").displayName("Casual Leave")
                .allocationPeriod("MONTHLY").quotaAmount(new BigDecimal("1.00"))
                .prorateOnJoinExit(false).active(true).build();
        casualMonthly.setId(UUID.randomUUID());

        when(membershipRepository.findByUserIdAndCompanyIdWithRoles(empUser.getId(), company.getId()))
                .thenReturn(Optional.of(empMembership));
        when(leavePolicyRepository.findAllByCompanyIdOrderByLeaveTypeAsc(company.getId()))
                .thenReturn(List.of(casualMonthly));

        List<WfLeaveCredit> ledger = new ArrayList<>();
        when(leaveCreditRepository.findAllByCompanyIdAndMembershipIdAndCreditYear(company.getId(), empMembership.getId(), 2026))
                .thenAnswer(inv -> new ArrayList<>(ledger));
        when(leaveCreditRepository.existsByCompanyIdAndMembershipIdAndLeaveTypeAndPeriodKey(eq(company.getId()), eq(empMembership.getId()), eq("CASUAL"), anyString()))
                .thenAnswer(inv -> {
                    String key = inv.getArgument(3);
                    return ledger.stream().anyMatch(c -> c.getPeriodKey().equals(key));
                });
        when(leaveCreditRepository.save(any())).thenAnswer(inv -> {
            WfLeaveCredit c = inv.getArgument(0);
            ledger.add(c);
            return c;
        });

        List<WfEmployeeLeave> leaves = new ArrayList<>();
        when(leaveRepository.findAllByCompanyIdAndMembershipIdOrderByStartDateDesc(company.getId(), empMembership.getId()))
                .thenAnswer(inv -> new ArrayList<>(leaves));

        List<LeaveBalanceDto> balances = attendanceService.getMyLeaveBalances(empPrincipal, 2026);
        assertThat(balances).isNotEmpty();
        LeaveBalanceDto casualBal = balances.stream().filter(b -> "CASUAL".equals(b.getLeaveType())).findFirst().orElseThrow();
        int currentMonth = LocalDate.now().getMonthValue();
        assertThat(casualBal.getCreditedDays()).isEqualByComparingTo(BigDecimal.valueOf(currentMonth));
        assertThat(casualBal.getAvailableDays()).isEqualByComparingTo(BigDecimal.valueOf(currentMonth));

        // Calling again must NOT create duplicate monthly credits
        attendanceService.getMyLeaveBalances(empPrincipal, 2026);
        assertThat(ledger).hasSize(currentMonth);

        // Apply 2-day leave -> pendingDays = 2, available reduced by 2
        WfEmployeeLeave pendingLeave = WfEmployeeLeave.builder()
                .company(company).membership(empMembership).leaveType("CASUAL")
                .startDate(LocalDate.of(2026, 12, 31)).endDate(LocalDate.of(2027, 1, 1))
                .status(LeaveStatus.PENDING).reason("New Year").build();
        pendingLeave.setId(UUID.randomUUID());
        leaves.add(pendingLeave);

        List<LeaveBalanceDto> afterApply = attendanceService.getMyLeaveBalances(empPrincipal, 2026);
        LeaveBalanceDto casualAfterApply = afterApply.stream().filter(b -> "CASUAL".equals(b.getLeaveType())).findFirst().orElseThrow();
        assertThat(casualAfterApply.getPendingDays()).isEqualTo(1L); // 2026-12-31 is 1 day in 2026!

        // Cancel leave -> balance restored
        when(leaveRepository.findByIdAndCompanyId(pendingLeave.getId(), company.getId())).thenReturn(Optional.of(pendingLeave));
        when(leaveRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        attendanceService.cancelMyLeave(pendingLeave.getId(), empPrincipal);

        List<LeaveBalanceDto> afterCancel = attendanceService.getMyLeaveBalances(empPrincipal, 2026);
        LeaveBalanceDto casualAfterCancel = afterCancel.stream().filter(b -> "CASUAL".equals(b.getLeaveType())).findFirst().orElseThrow();
        assertThat(casualAfterCancel.getPendingDays()).isEqualTo(0L);
        assertThat(casualAfterCancel.getAvailableDays()).isEqualByComparingTo(BigDecimal.valueOf(currentMonth));
    }
}
