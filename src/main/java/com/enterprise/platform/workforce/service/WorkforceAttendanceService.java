package com.enterprise.platform.workforce.service;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.common.PageResponse;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.user.UserType;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.workforce.dto.WorkforceDtos.*;
import com.enterprise.platform.workforce.model.*;
import com.enterprise.platform.workforce.model.WorkforceEnums.*;
import com.enterprise.platform.workforce.repo.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
public class WorkforceAttendanceService {

    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final WfAttendancePolicyRepository policyRepository;
    private final WfHolidayRepository holidayRepository;
    private final WfEmployeeLeaveRepository leaveRepository;
    private final WfLeavePolicyRepository leavePolicyRepository;
    private final WfLeaveCreditRepository leaveCreditRepository;
    private final WfAttendanceRecordRepository attendanceRepository;
    private final WfAttendanceCorrectionRepository correctionRepository;
    private final WfDailyWorkReportRepository reportRepository;
    private final AuditService auditService;

    @Transactional
    public WfAttendancePolicy getOrCreatePolicy(UUID companyId) {
        return policyRepository.findByCompanyId(companyId).orElseGet(() -> {
            Company company = companyRepository.findById(companyId)
                    .orElseThrow(() -> ApiException.notFound("Company not found"));
            return policyRepository.save(WfAttendancePolicy.builder().company(company).build());
        });
    }

    @Transactional
    public AttendancePolicyDto getPolicyDto() {
        return toPolicyDto(getOrCreatePolicy(TenantContext.requireCompanyId()));
    }

    @Transactional
    public AttendancePolicyDto updatePolicy(AttendancePolicyDto req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfAttendancePolicy p = getOrCreatePolicy(companyId);
        if (req.getFullDayHours() != null) p.setFullDayHours(req.getFullDayHours());
        if (req.getHalfDayHours() != null) p.setHalfDayHours(req.getHalfDayHours());
        if (req.getDailyWorkingHours() != null) p.setDailyWorkingHours(req.getDailyWorkingHours());
        if (req.getWeeklyOffDays() != null) p.setWeeklyOffDays(req.getWeeklyOffDays().toUpperCase(Locale.ROOT));
        p.setMinReportRequired(req.isMinReportRequired());
        p.setReviewDeadlineDays(Math.max(1, req.getReviewDeadlineDays()));
        if (req.getDefaultInternalApproverId() != null) {
            CompanyMembership mgrMem = membershipRepository.findByUserIdAndCompanyIdWithRoles(req.getDefaultInternalApproverId(), companyId)
                    .orElseThrow(() -> ApiException.badRequest("Default internal approver does not belong to this company"));
            if (mgrMem.getStatus() != MembershipStatus.ACTIVE || "EXITED".equalsIgnoreCase(mgrMem.getEmploymentStatus())
                    || mgrMem.getUser().getUserType() != UserType.COMPANY_USER) {
                throw ApiException.badRequest("Default internal approver must be an active company user");
            }
            p.setDefaultInternalApprover(mgrMem.getUser());
        }
        if (req.getTimezone() != null && !req.getTimezone().isBlank()) p.setTimezone(req.getTimezone().trim());
        if (req.getBelowThresholdPolicy() != null && !req.getBelowThresholdPolicy().isBlank()) {
            p.setBelowThresholdPolicy(req.getBelowThresholdPolicy().trim().toUpperCase(Locale.ROOT));
        }
        if (req.getMaxDailyReportHours() != null && req.getMaxDailyReportHours().compareTo(BigDecimal.ZERO) > 0) {
            p.setMaxDailyReportHours(req.getMaxDailyReportHours());
        }
        if (req.getAnnualPaidLeaves() != null && req.getAnnualPaidLeaves() >= 0) {
            p.setAnnualPaidLeaves(req.getAnnualPaidLeaves());
            syncLegacyLeavePolicy(companyId, p.getCompany(), "PAID", "Paid Leave", req.getAnnualPaidLeaves());
        }
        if (req.getAnnualSickLeaves() != null && req.getAnnualSickLeaves() >= 0) {
            p.setAnnualSickLeaves(req.getAnnualSickLeaves());
            syncLegacyLeavePolicy(companyId, p.getCompany(), "SICK", "Sick Leave", req.getAnnualSickLeaves());
        }
        if (req.getAnnualCasualLeaves() != null && req.getAnnualCasualLeaves() >= 0) {
            p.setAnnualCasualLeaves(req.getAnnualCasualLeaves());
            syncLegacyLeavePolicy(companyId, p.getCompany(), "CASUAL", "Casual Leave", req.getAnnualCasualLeaves());
        }
        WfAttendancePolicy saved = policyRepository.save(p);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_ATTENDANCE_POLICY_UPDATED", "WF_ATTENDANCE_POLICY", saved.getId().toString(),
                "fullDay=" + saved.getFullDayHours() + "h, halfDay=" + saved.getHalfDayHours() + "h", null);
        return toPolicyDto(saved);
    }

    private void syncLegacyLeavePolicy(UUID companyId, Company company, String leaveType, String displayName, int annualDays) {
        WfLeavePolicy lp = leavePolicyRepository.findByCompanyIdAndLeaveType(companyId, leaveType)
                .orElseGet(() -> WfLeavePolicy.builder()
                        .company(company)
                        .leaveType(leaveType)
                        .displayName(displayName)
                        .allocationPeriod("ANNUAL")
                        .build());
        if ("ANNUAL".equalsIgnoreCase(lp.getAllocationPeriod())) {
            lp.setQuotaAmount(BigDecimal.valueOf(annualDays));
            leavePolicyRepository.save(lp);
        }
    }

    @Transactional
    public List<WfLeavePolicy> getOrCreateLeavePolicies(UUID companyId) {
        List<WfLeavePolicy> existing = leavePolicyRepository.findAllByCompanyIdOrderByLeaveTypeAsc(companyId);
        if (!existing.isEmpty()) return existing;
        WfAttendancePolicy p = getOrCreatePolicy(companyId);
        List<WfLeavePolicy> seeded = List.of(
                WfLeavePolicy.builder().company(p.getCompany()).leaveType("PAID").displayName("Paid Leave")
                        .allocationPeriod("ANNUAL").quotaAmount(BigDecimal.valueOf(p.getAnnualPaidLeaves())).build(),
                WfLeavePolicy.builder().company(p.getCompany()).leaveType("SICK").displayName("Sick Leave")
                        .allocationPeriod("ANNUAL").quotaAmount(BigDecimal.valueOf(p.getAnnualSickLeaves())).build(),
                WfLeavePolicy.builder().company(p.getCompany()).leaveType("CASUAL").displayName("Casual Leave")
                        .allocationPeriod("ANNUAL").quotaAmount(BigDecimal.valueOf(p.getAnnualCasualLeaves())).build()
        );
        return leavePolicyRepository.saveAll(seeded);
    }

    @Transactional
    public List<LeavePolicyDto> listLeavePolicies() {
        UUID companyId = TenantContext.requireCompanyId();
        return getOrCreateLeavePolicies(companyId).stream().map(this::toLeavePolicyDto).toList();
    }

    @Transactional
    public List<LeavePolicyDto> saveLeavePolicies(SaveLeavePoliciesRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        WfAttendancePolicy attPolicy = getOrCreatePolicy(companyId);
        List<WfLeavePolicy> savedList = new ArrayList<>();

        for (LeavePolicyDto dto : req.getPolicies()) {
            String type = dto.getLeaveType().trim().toUpperCase(Locale.ROOT);
            if ("UNPAID".equals(type)) continue;
            String period = dto.getAllocationPeriod() != null ? dto.getAllocationPeriod().trim().toUpperCase(Locale.ROOT) : "ANNUAL";
            if (!Set.of("ANNUAL", "MONTHLY", "CUSTOM").contains(period)) {
                throw ApiException.badRequest("Invalid allocationPeriod: " + period + ". Must be ANNUAL, MONTHLY, or CUSTOM");
            }
            if ("CUSTOM".equals(period) && (dto.getCustomPeriodMonths() == null || dto.getCustomPeriodMonths() < 1 || dto.getCustomPeriodMonths() > 12)) {
                throw ApiException.badRequest("customPeriodMonths must be between 1 and 12 for CUSTOM allocation period");
            }
            WfLeavePolicy lp = leavePolicyRepository.findByCompanyIdAndLeaveType(companyId, type)
                    .orElseGet(() -> WfLeavePolicy.builder().company(company).leaveType(type).build());
            lp.setDisplayName(dto.getDisplayName() != null && !dto.getDisplayName().isBlank() ? dto.getDisplayName().trim() : type);
            lp.setAllocationPeriod(period);
            lp.setQuotaAmount(dto.getQuotaAmount() != null ? dto.getQuotaAmount() : BigDecimal.ZERO);
            lp.setCustomPeriodMonths("CUSTOM".equals(period) ? dto.getCustomPeriodMonths() : null);
            lp.setProrateOnJoinExit(dto.isProrateOnJoinExit());
            lp.setCarryForwardEnabled(dto.isCarryForwardEnabled());
            lp.setMaxCarryForward(dto.getMaxCarryForward() != null ? dto.getMaxCarryForward() : BigDecimal.ZERO);
            lp.setMaxAccumulation(dto.getMaxAccumulation());
            lp.setExpiryMonths(dto.getExpiryMonths());
            lp.setEncashmentEnabled(dto.isEncashmentEnabled());
            lp.setMaxEncashmentDays(dto.getMaxEncashmentDays() != null ? dto.getMaxEncashmentDays() : BigDecimal.ZERO);
            lp.setActive(dto.isActive());
            WfLeavePolicy saved = leavePolicyRepository.save(lp);
            savedList.add(saved);

            int annualized = computeAnnualizedDays(saved);
            if ("PAID".equals(type)) attPolicy.setAnnualPaidLeaves(annualized);
            else if ("SICK".equals(type)) attPolicy.setAnnualSickLeaves(annualized);
            else if ("CASUAL".equals(type)) attPolicy.setAnnualCasualLeaves(annualized);
        }
        policyRepository.save(attPolicy);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_LEAVE_POLICIES_UPDATED", "WF_LEAVE_POLICY", companyId.toString(),
                "Updated " + savedList.size() + " leave policies", null);
        return savedList.stream().map(this::toLeavePolicyDto).toList();
    }

    private int computeAnnualizedDays(WfLeavePolicy lp) {
        if (!lp.isActive()) return 0;
        return switch (lp.getAllocationPeriod()) {
            case "MONTHLY" -> lp.getQuotaAmount().multiply(BigDecimal.valueOf(12)).setScale(0, RoundingMode.HALF_UP).intValue();
            case "CUSTOM" -> {
                int step = lp.getCustomPeriodMonths() != null && lp.getCustomPeriodMonths() > 0 ? lp.getCustomPeriodMonths() : 3;
                int periods = Math.max(1, 12 / step);
                yield lp.getQuotaAmount().multiply(BigDecimal.valueOf(periods)).setScale(0, RoundingMode.HALF_UP).intValue();
            }
            default -> lp.getQuotaAmount().setScale(0, RoundingMode.HALF_UP).intValue();
        };
    }

    @Transactional
    public int syncCompanyLeaveCredits(LocalDate asOfDate) {
        UUID companyId = TenantContext.requireCompanyId();
        LocalDate effective = asOfDate != null ? asOfDate : LocalDate.now();
        List<CompanyMembership> members = membershipRepository.findAllByCompanyId(companyId);
        int count = 0;
        for (CompanyMembership m : members) {
            if (m.getStatus() == MembershipStatus.ACTIVE && !"EXITED".equalsIgnoreCase(m.getEmploymentStatus())) {
                count += ensureLeaveCreditsForMember(companyId, m, effective);
            }
        }
        return count;
    }

    @Transactional
    public int ensureLeaveCreditsForMember(UUID companyId, CompanyMembership member, LocalDate asOfDate) {
        List<WfLeavePolicy> policies = getOrCreateLeavePolicies(companyId);
        int year = asOfDate.getYear();
        LocalDate joinDate = member.getJoiningDate() != null
                ? member.getJoiningDate()
                : (member.getCreatedAt() != null ? member.getCreatedAt().atZone(java.time.ZoneOffset.UTC).toLocalDate() : LocalDate.of(year, 1, 1));
        if (joinDate.isAfter(asOfDate)) {
            return 0;
        }
        int createdCount = 0;
        List<WfLeaveCredit> yearCredits = new ArrayList<>(leaveCreditRepository.findAllByCompanyIdAndMembershipIdAndCreditYear(companyId, member.getId(), year));
        List<WfEmployeeLeave> allLeaves = leaveRepository.findAllByCompanyIdAndMembershipIdOrderByStartDateDesc(companyId, member.getId());

        for (WfLeavePolicy p : policies) {
            if (!p.isActive() || p.getQuotaAmount().compareTo(BigDecimal.ZERO) <= 0) continue;
            String type = p.getLeaveType();

            // 1. Carry-forward from previous year (if enabled and employee joined before this year)
            if (p.isCarryForwardEnabled() && p.getMaxCarryForward().compareTo(BigDecimal.ZERO) > 0 && joinDate.getYear() < year) {
                String cfKey = year + "-CF";
                if (!leaveCreditRepository.existsByCompanyIdAndMembershipIdAndLeaveTypeAndPeriodKey(companyId, member.getId(), type, cfKey)) {
                    int prevYear = year - 1;
                    BigDecimal prevCredited = leaveCreditRepository.findAllByCompanyIdAndMembershipIdAndCreditYear(companyId, member.getId(), prevYear).stream()
                            .filter(c -> type.equalsIgnoreCase(c.getLeaveType()))
                            .map(c -> c.getCreditedDays().subtract(c.getExpiredDays()).subtract(c.getEncashedDays()))
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                    BigDecimal prevUsed = BigDecimal.valueOf(countLeaveDaysInYear(allLeaves, type, prevYear, LeaveStatus.APPROVED));
                    BigDecimal unused = prevCredited.subtract(prevUsed).max(BigDecimal.ZERO);
                    BigDecimal cf = unused.min(p.getMaxCarryForward());
                    if (cf.compareTo(BigDecimal.ZERO) > 0) {
                        WfLeaveCredit cfCredit = leaveCreditRepository.save(WfLeaveCredit.builder()
                                .company(member.getCompany()).membership(member).leaveType(type)
                                .periodKey(cfKey).creditYear(year).creditedDays(cf)
                                .expiresOn(p.getExpiryMonths() != null ? LocalDate.of(year, 1, 1).plusMonths(p.getExpiryMonths()).minusDays(1) : null)
                                .notes("Carried forward from " + prevYear)
                                .build());
                        yearCredits.add(cfCredit);
                        createdCount++;
                    }
                }
            }

            // 2. Period-based credits
            if ("MONTHLY".equalsIgnoreCase(p.getAllocationPeriod())) {
                int maxMonth = year < LocalDate.now().getYear() ? 12 : asOfDate.getMonthValue();
                for (int m = 1; m <= maxMonth; m++) {
                    LocalDate monthEnd = java.time.YearMonth.of(year, m).atEndOfMonth();
                    if (joinDate.isAfter(monthEnd)) continue;
                    String key = String.format("%04d-%02d", year, m);
                    if (leaveCreditRepository.existsByCompanyIdAndMembershipIdAndLeaveTypeAndPeriodKey(companyId, member.getId(), type, key)) {
                        continue;
                    }
                    BigDecimal amount = p.getQuotaAmount();
                    boolean prorated = false;
                    if (p.isProrateOnJoinExit() && joinDate.getYear() == year && joinDate.getMonthValue() == m && joinDate.getDayOfMonth() > 1) {
                        int totalDays = java.time.YearMonth.of(year, m).lengthOfMonth();
                        int activeDays = totalDays - joinDate.getDayOfMonth() + 1;
                        amount = amount.multiply(BigDecimal.valueOf(activeDays))
                                .divide(BigDecimal.valueOf(totalDays), 2, RoundingMode.HALF_UP);
                        prorated = true;
                    }
                    amount = capByMaxAccumulation(p, amount, yearCredits, allLeaves, year);
                    if (amount.compareTo(BigDecimal.ZERO) > 0) {
                        WfLeaveCredit c = leaveCreditRepository.save(WfLeaveCredit.builder()
                                .company(member.getCompany()).membership(member).leaveType(type)
                                .periodKey(key).creditYear(year).creditMonth(m).creditedDays(amount).prorated(prorated)
                                .expiresOn(p.getExpiryMonths() != null ? LocalDate.of(year, m, 1).plusMonths(p.getExpiryMonths()).minusDays(1) : null)
                                .notes(prorated ? "Monthly prorated credit" : "Monthly credit")
                                .build());
                        yearCredits.add(c);
                        createdCount++;
                    }
                }
            } else if ("CUSTOM".equalsIgnoreCase(p.getAllocationPeriod())) {
                int step = p.getCustomPeriodMonths() != null && p.getCustomPeriodMonths() > 0 ? p.getCustomPeriodMonths() : 3;
                int maxMonth = year < LocalDate.now().getYear() ? 12 : asOfDate.getMonthValue();
                int periodIdx = 1;
                for (int m = 1; m <= maxMonth; m += step) {
                    LocalDate periodEnd = LocalDate.of(year, m, 1).plusMonths(step).minusDays(1);
                    if (joinDate.isAfter(periodEnd)) {
                        periodIdx++;
                        continue;
                    }
                    String key = String.format("%04d-P%d", year, periodIdx);
                    periodIdx++;
                    if (leaveCreditRepository.existsByCompanyIdAndMembershipIdAndLeaveTypeAndPeriodKey(companyId, member.getId(), type, key)) {
                        continue;
                    }
                    BigDecimal amount = p.getQuotaAmount();
                    boolean prorated = false;
                    LocalDate periodStart = LocalDate.of(year, m, 1);
                    if (p.isProrateOnJoinExit() && joinDate.isAfter(periodStart)) {
                        long totalDays = java.time.temporal.ChronoUnit.DAYS.between(periodStart, periodEnd) + 1;
                        long activeDays = java.time.temporal.ChronoUnit.DAYS.between(joinDate, periodEnd) + 1;
                        amount = amount.multiply(BigDecimal.valueOf(activeDays))
                                .divide(BigDecimal.valueOf(totalDays), 2, RoundingMode.HALF_UP);
                        prorated = true;
                    }
                    amount = capByMaxAccumulation(p, amount, yearCredits, allLeaves, year);
                    if (amount.compareTo(BigDecimal.ZERO) > 0) {
                        WfLeaveCredit c = leaveCreditRepository.save(WfLeaveCredit.builder()
                                .company(member.getCompany()).membership(member).leaveType(type)
                                .periodKey(key).creditYear(year).creditMonth(m).creditedDays(amount).prorated(prorated)
                                .expiresOn(p.getExpiryMonths() != null ? periodStart.plusMonths(p.getExpiryMonths()).minusDays(1) : null)
                                .notes(prorated ? "Custom period prorated credit" : "Custom period credit")
                                .build());
                        yearCredits.add(c);
                        createdCount++;
                    }
                }
            } else {
                // ANNUAL
                String key = String.valueOf(year);
                if (!leaveCreditRepository.existsByCompanyIdAndMembershipIdAndLeaveTypeAndPeriodKey(companyId, member.getId(), type, key)) {
                    BigDecimal amount = p.getQuotaAmount();
                    boolean prorated = false;
                    if (p.isProrateOnJoinExit() && joinDate.getYear() == year && joinDate.getMonthValue() > 1) {
                        int remainingMonths = 12 - joinDate.getMonthValue() + 1;
                        amount = amount.multiply(BigDecimal.valueOf(remainingMonths))
                                .divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP);
                        prorated = true;
                    }
                    amount = capByMaxAccumulation(p, amount, yearCredits, allLeaves, year);
                    if (amount.compareTo(BigDecimal.ZERO) > 0) {
                        WfLeaveCredit c = leaveCreditRepository.save(WfLeaveCredit.builder()
                                .company(member.getCompany()).membership(member).leaveType(type)
                                .periodKey(key).creditYear(year).creditedDays(amount).prorated(prorated)
                                .expiresOn(p.getExpiryMonths() != null ? LocalDate.of(year, 1, 1).plusMonths(p.getExpiryMonths()).minusDays(1) : null)
                                .notes(prorated ? "Annual prorated credit" : "Annual credit")
                                .build());
                        yearCredits.add(c);
                        createdCount++;
                    }
                }
            }
        }
        return createdCount;
    }

    private BigDecimal capByMaxAccumulation(
            WfLeavePolicy p,
            BigDecimal newCredit,
            List<WfLeaveCredit> yearCredits,
            List<WfEmployeeLeave> allLeaves,
            int year) {
        if (p.getMaxAccumulation() == null || p.getMaxAccumulation().compareTo(BigDecimal.ZERO) <= 0) {
            return newCredit;
        }
        BigDecimal currentCredited = yearCredits.stream()
                .filter(c -> p.getLeaveType().equalsIgnoreCase(c.getLeaveType()))
                .map(c -> c.getCreditedDays().subtract(c.getExpiredDays()).subtract(c.getEncashedDays()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal used = BigDecimal.valueOf(countLeaveDaysInYear(allLeaves, p.getLeaveType(), year, LeaveStatus.APPROVED));
        BigDecimal currentAvail = currentCredited.subtract(used).max(BigDecimal.ZERO);
        BigDecimal headroom = p.getMaxAccumulation().subtract(currentAvail).max(BigDecimal.ZERO);
        return newCredit.min(headroom);
    }

    private long countLeaveDaysInYear(List<WfEmployeeLeave> leaves, String type, int year, LeaveStatus status) {
        LocalDate yearStart = LocalDate.of(year, 1, 1);
        LocalDate yearEnd = LocalDate.of(year, 12, 31);
        return leaves.stream()
                .filter(l -> l.getStatus() == status && type.equalsIgnoreCase(l.getLeaveType()))
                .mapToLong(l -> {
                    LocalDate s = l.getStartDate().isBefore(yearStart) ? yearStart : l.getStartDate();
                    LocalDate e = l.getEndDate().isAfter(yearEnd) ? yearEnd : l.getEndDate();
                    return e.isBefore(s) ? 0 : java.time.temporal.ChronoUnit.DAYS.between(s, e) + 1;
                })
                .sum();
    }

    private LeavePolicyDto toLeavePolicyDto(WfLeavePolicy p) {
        return LeavePolicyDto.builder()
                .id(p.getId())
                .leaveType(p.getLeaveType())
                .displayName(p.getDisplayName())
                .allocationPeriod(p.getAllocationPeriod())
                .quotaAmount(p.getQuotaAmount())
                .customPeriodMonths(p.getCustomPeriodMonths())
                .prorateOnJoinExit(p.isProrateOnJoinExit())
                .carryForwardEnabled(p.isCarryForwardEnabled())
                .maxCarryForward(p.getMaxCarryForward())
                .maxAccumulation(p.getMaxAccumulation())
                .expiryMonths(p.getExpiryMonths())
                .encashmentEnabled(p.isEncashmentEnabled())
                .maxEncashmentDays(p.getMaxEncashmentDays())
                .active(p.isActive())
                .build();
    }

    @Transactional
    public List<HolidayDto> listHolidays() {
        return listHolidays(null);
    }

    @Transactional
    public List<HolidayDto> listHolidays(Integer year) {
        UUID companyId = TenantContext.requireCompanyId();
        int currentYear = LocalDate.now().getYear();
        if (year != null) {
            ensureRecurringHolidaysForYear(companyId, year);
        } else {
            ensureRecurringHolidaysForYear(companyId, currentYear);
            ensureRecurringHolidaysForYear(companyId, currentYear + 1);
        }
        return holidayRepository.findAllByCompanyIdOrderByHolidayDateAsc(companyId).stream()
                .filter(h -> year == null || h.getHolidayDate().getYear() == year)
                .map(this::toHolidayDto)
                .toList();
    }

    @Transactional
    public void ensureRecurringHolidaysForYear(UUID companyId, int year) {
        if (year < 2000 || year > 2100) return;
        List<WfHoliday> masters = holidayRepository.findAllByCompanyIdAndRecurrenceTypeAndParentHolidayIdIsNull(companyId, "EVERY_YEAR");
        if (masters.isEmpty()) return;
        LocalDate yearStart = LocalDate.of(year, 1, 1);
        LocalDate yearEnd = LocalDate.of(year, 12, 31);
        for (WfHoliday master : masters) {
            if ("CANCELLED".equalsIgnoreCase(master.getStatus())) continue;
            if (master.getHolidayDate().getYear() > year) continue;
            int month = master.getRecurrenceMonth() != null ? master.getRecurrenceMonth() : master.getHolidayDate().getMonthValue();
            int day = master.getRecurrenceDay() != null ? master.getRecurrenceDay() : master.getHolidayDate().getDayOfMonth();
            java.time.YearMonth ym = java.time.YearMonth.of(year, month);
            int safeDay = Math.min(day, ym.lengthOfMonth());
            LocalDate targetDate = LocalDate.of(year, month, safeDay);

            if (targetDate.equals(master.getHolidayDate())) continue;
            if (holidayRepository.findByCompanyIdAndHolidayDate(companyId, targetDate).isPresent()) continue;
            if (holidayRepository.existsByCompanyIdAndParentHolidayIdAndHolidayDateBetween(companyId, master.getId(), yearStart, yearEnd)) {
                continue;
            }
            holidayRepository.save(WfHoliday.builder()
                    .company(master.getCompany())
                    .holidayDate(targetDate)
                    .name(master.getName())
                    .optional(master.isOptional())
                    .description(master.getDescription())
                    .holidayType(master.getHolidayType())
                    .status("ACTIVE")
                    .applicableDepartmentIds(master.getApplicableDepartmentIds())
                    .recurrenceType("EVERY_YEAR")
                    .parentHolidayId(master.getId())
                    .override(false)
                    .recurrenceMonth(month)
                    .recurrenceDay(day)
                    .build());
        }
    }

    @Transactional
    public HolidayDto saveHoliday(SaveHolidayRequest req) {
        UUID companyId = TenantContext.requireCompanyId();
        if (req.getHolidayDate() == null) {
            throw ApiException.badRequest("Holiday date is required");
        }
        String cleanName = req.getName() != null ? req.getName().trim() : "";
        if (cleanName.isBlank()) {
            throw ApiException.badRequest("Holiday name is required");
        }
        if (cleanName.length() > 150) {
            throw ApiException.badRequest("Holiday name must be 150 characters or less");
        }
        Company company = companyRepository.findById(companyId).orElseThrow(() -> ApiException.notFound("Company not found"));

        WfHoliday h;
        if (req.getId() != null) {
            h = holidayRepository.findByIdAndCompanyId(req.getId(), companyId)
                    .orElseThrow(() -> ApiException.notFound("Holiday not found"));
            // Check duplicate on new date if date changed
            holidayRepository.findByCompanyIdAndHolidayDate(companyId, req.getHolidayDate())
                    .ifPresent(existing -> {
                        if (!existing.getId().equals(h.getId()) && !"CANCELLED".equalsIgnoreCase(existing.getStatus())) {
                            throw ApiException.conflict("Another active holiday already exists on " + req.getHolidayDate());
                        }
                    });
            h.setHolidayDate(req.getHolidayDate());
        } else {
            Optional<WfHoliday> existingOpt = holidayRepository.findByCompanyIdAndHolidayDate(companyId, req.getHolidayDate());
            if (existingOpt.isPresent() && !"CANCELLED".equalsIgnoreCase(existingOpt.get().getStatus())) {
                throw ApiException.conflict("A holiday already exists on " + req.getHolidayDate());
            }
            h = existingOpt.orElseGet(() -> WfHoliday.builder().company(company).holidayDate(req.getHolidayDate()).build());
        }

        String recurrenceType = req.getRecurrenceType() != null && "EVERY_YEAR".equalsIgnoreCase(req.getRecurrenceType().trim())
                ? "EVERY_YEAR"
                : "ONE_TIME";

        h.setName(cleanName);
        h.setOptional(req.isOptional());
        h.setDescription(req.getDescription() != null ? req.getDescription().trim() : null);
        h.setHolidayType(req.getHolidayType() != null && !req.getHolidayType().isBlank() ? req.getHolidayType().trim().toUpperCase(Locale.ROOT) : "PUBLIC");
        h.setStatus(req.getStatus() != null && !req.getStatus().isBlank() ? req.getStatus().trim().toUpperCase(Locale.ROOT) : "ACTIVE");
        if (req.getApplicableDepartmentIds() != null && !req.getApplicableDepartmentIds().isEmpty()) {
            h.setApplicableDepartmentIds(req.getApplicableDepartmentIds().stream().map(UUID::toString).collect(java.util.stream.Collectors.joining(",")));
        } else {
            h.setApplicableDepartmentIds(null);
        }
        if (h.getParentHolidayId() != null) {
            // Editing an individual generated occurrence marks it as an override so other years are untouched
            h.setOverride(true);
        } else {
            h.setRecurrenceType(recurrenceType);
            if ("EVERY_YEAR".equals(recurrenceType)) {
                h.setRecurrenceMonth(h.getHolidayDate().getMonthValue());
                h.setRecurrenceDay(h.getHolidayDate().getDayOfMonth());
            } else {
                h.setRecurrenceMonth(null);
                h.setRecurrenceDay(null);
            }
        }
        WfHoliday saved = holidayRepository.saveAndFlush(h);

        if ("EVERY_YEAR".equals(saved.getRecurrenceType()) && saved.getParentHolidayId() == null) {
            int baseYear = saved.getHolidayDate().getYear();
            int curYear = LocalDate.now().getYear();
            ensureRecurringHolidaysForYear(companyId, Math.max(baseYear, curYear));
            ensureRecurringHolidaysForYear(companyId, Math.max(baseYear, curYear) + 1);
            if (req.isApplyToFutureOccurrences()) {
                List<WfHoliday> children = holidayRepository.findAllByCompanyIdOrderByHolidayDateAsc(companyId).stream()
                        .filter(ch -> saved.getId().equals(ch.getParentHolidayId())
                                && !ch.isOverride()
                                && ch.getHolidayDate().isAfter(LocalDate.now()))
                        .toList();
                for (WfHoliday ch : children) {
                    ch.setName(saved.getName());
                    ch.setOptional(saved.isOptional());
                    ch.setDescription(saved.getDescription());
                    ch.setHolidayType(saved.getHolidayType());
                    ch.setApplicableDepartmentIds(saved.getApplicableDepartmentIds());
                    holidayRepository.save(ch);
                }
            }
        }

        List<CompanyMembership> members = membershipRepository.findAllByCompanyId(companyId);
        for (CompanyMembership m : members) {
            if (m.getStatus() == com.enterprise.platform.company.MembershipStatus.ACTIVE) {
                recalculateForEmployeeDate(companyId, m, saved.getHolidayDate());
            }
        }
        return toHolidayDto(saved);
    }

    @Transactional
    public HolidayDto cancelHoliday(UUID holidayId) {
        UUID companyId = TenantContext.requireCompanyId();
        WfHoliday h = holidayRepository.findByIdAndCompanyId(holidayId, companyId)
                .orElseThrow(() -> ApiException.notFound("Holiday not found"));
        h.setStatus("CANCELLED");
        h.setOverride(true);
        WfHoliday saved = holidayRepository.saveAndFlush(h);
        List<CompanyMembership> members = membershipRepository.findAllByCompanyId(companyId);
        for (CompanyMembership m : members) {
            if (m.getStatus() == com.enterprise.platform.company.MembershipStatus.ACTIVE) {
                recalculateForEmployeeDate(companyId, m, saved.getHolidayDate());
            }
        }
        return toHolidayDto(saved);
    }

    @Transactional
    public void deleteHoliday(UUID holidayId) {
        UUID companyId = TenantContext.requireCompanyId();
        WfHoliday h = holidayRepository.findByIdAndCompanyId(holidayId, companyId)
                .orElseThrow(() -> ApiException.notFound("Holiday not found"));
        LocalDate date = h.getHolidayDate();
        holidayRepository.delete(h);
        holidayRepository.flush();

        List<CompanyMembership> members = membershipRepository.findAllByCompanyId(companyId);
        for (CompanyMembership m : members) {
            if (m.getStatus() == com.enterprise.platform.company.MembershipStatus.ACTIVE) {
                recalculateForEmployeeDate(companyId, m, date);
            }
        }
    }

    @Transactional(readOnly = true)
    public List<LeaveDto> listLeaves() {
        UUID companyId = TenantContext.requireCompanyId();
        List<WfEmployeeLeave> all = leaveRepository.findAllByCompanyIdOrderByStartDateDesc(companyId);
        return all.stream().map(l -> toLeaveDto(l, all)).toList();
    }

    @Transactional(readOnly = true)
    public List<LeaveDto> listMyLeaves(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership me = membershipRepository.findByUserIdAndCompanyIdWithRoles(actor.getId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Employee membership not found"));
        return leaveRepository.findAllByCompanyIdAndMembershipIdOrderByStartDateDesc(companyId, me.getId()).stream()
                .map(l -> toLeaveDto(l, List.of()))
                .toList();
    }

    @Transactional
    public List<LeaveBalanceDto> getMyLeaveBalances(UserPrincipal actor, Integer year) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership me = membershipRepository.findByUserIdAndCompanyIdWithRoles(actor.getId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Employee membership not found"));
        int targetYear = year != null ? year : LocalDate.now().getYear();
        LocalDate asOf = targetYear < LocalDate.now().getYear()
                ? LocalDate.of(targetYear, 12, 31)
                : (targetYear > LocalDate.now().getYear() ? LocalDate.of(targetYear, 1, 1) : LocalDate.now());
        ensureLeaveCreditsForMember(companyId, me, asOf);

        List<WfLeavePolicy> policies = getOrCreateLeavePolicies(companyId);
        List<WfLeaveCredit> credits = leaveCreditRepository.findAllByCompanyIdAndMembershipIdAndCreditYear(companyId, me.getId(), targetYear);
        List<WfEmployeeLeave> myLeaves = leaveRepository.findAllByCompanyIdAndMembershipIdOrderByStartDateDesc(companyId, me.getId());

        List<LeaveBalanceDto> result = new ArrayList<>();
        for (WfLeavePolicy p : policies) {
            if (!p.isActive()) continue;
            result.add(buildBalanceFromPolicy(p, credits, myLeaves, targetYear));
        }
        result.add(buildBalance("UNPAID", 0, myLeaves.stream().filter(l -> l.getStartDate().getYear() == targetYear || l.getEndDate().getYear() == targetYear).toList()));
        return result;
    }

    private LeaveBalanceDto buildBalanceFromPolicy(
            WfLeavePolicy p,
            List<WfLeaveCredit> credits,
            List<WfEmployeeLeave> leaves,
            int year) {
        String type = p.getLeaveType();
        LocalDate today = LocalDate.now();
        BigDecimal totalCredited = BigDecimal.ZERO;
        BigDecimal cfDays = BigDecimal.ZERO;
        BigDecimal expired = BigDecimal.ZERO;
        BigDecimal encashed = BigDecimal.ZERO;
        for (WfLeaveCredit c : credits) {
            if (!type.equalsIgnoreCase(c.getLeaveType())) continue;
            if (c.getExpiresOn() != null && c.getExpiresOn().isBefore(today) && c.getExpiredDays().compareTo(BigDecimal.ZERO) == 0) {
                expired = expired.add(c.getCreditedDays());
            } else {
                expired = expired.add(c.getExpiredDays());
            }
            encashed = encashed.add(c.getEncashedDays());
            totalCredited = totalCredited.add(c.getCreditedDays());
            if (c.getPeriodKey() != null && c.getPeriodKey().endsWith("-CF")) {
                cfDays = cfDays.add(c.getCreditedDays());
            }
        }
        long used = countLeaveDaysInYear(leaves, type, year, LeaveStatus.APPROVED);
        long pending = countLeaveDaysInYear(leaves, type, year, LeaveStatus.PENDING);
        BigDecimal available = totalCredited.subtract(expired).subtract(encashed)
                .subtract(BigDecimal.valueOf(used))
                .subtract(BigDecimal.valueOf(pending))
                .max(BigDecimal.ZERO);
        return LeaveBalanceDto.builder()
                .leaveType(type)
                .displayName(p.getDisplayName())
                .allocationPeriod(p.getAllocationPeriod())
                .annualAllowance(totalCredited.setScale(0, RoundingMode.HALF_UP).intValue())
                .usedDays(used)
                .pendingDays(pending)
                .remainingDays(available.setScale(0, RoundingMode.FLOOR).longValue())
                .creditedDays(totalCredited)
                .consumedDays(BigDecimal.valueOf(used))
                .pendingBalanceDays(BigDecimal.valueOf(pending))
                .availableDays(available)
                .carriedForwardDays(cfDays)
                .expiredDays(expired)
                .encashedDays(encashed)
                .maxAccumulation(p.getMaxAccumulation())
                .build();
    }

    @Transactional
    public LeaveDto applyLeave(ApplyLeaveRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership me = membershipRepository.findByUserIdAndCompanyIdWithRoles(actor.getId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Employee membership not found"));
        validateLeaveDatesAndOverlap(companyId, me.getId(), req.getStartDate(), req.getEndDate());

        String leaveType = req.getLeaveType().trim().toUpperCase(Locale.ROOT);
        long requestedDays = java.time.temporal.ChronoUnit.DAYS.between(req.getStartDate(), req.getEndDate()) + 1;
        if (!"UNPAID".equals(leaveType)) {
            List<LeaveBalanceDto> balances = getMyLeaveBalances(actor, req.getStartDate().getYear());
            balances.stream()
                    .filter(b -> b.getLeaveType().equalsIgnoreCase(leaveType))
                    .findFirst()
                    .ifPresent(b -> {
                        if (requestedDays > b.getRemainingDays()) {
                            throw ApiException.badRequest("Insufficient " + leaveType + " leave balance (" + b.getRemainingDays() + " days remaining)");
                        }
                    });
        }

        WfEmployeeLeave leave = leaveRepository.save(WfEmployeeLeave.builder()
                .company(me.getCompany())
                .membership(me)
                .startDate(req.getStartDate())
                .endDate(req.getEndDate())
                .leaveType(leaveType)
                .status(LeaveStatus.PENDING)
                .reason(req.getReason().trim())
                .build());
        return toLeaveDto(leave, List.of());
    }

    @Transactional
    public LeaveDto cancelMyLeave(UUID leaveId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership me = membershipRepository.findByUserIdAndCompanyIdWithRoles(actor.getId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Employee membership not found"));
        WfEmployeeLeave leave = leaveRepository.findByIdAndCompanyId(leaveId, companyId)
                .orElseThrow(() -> ApiException.notFound("Leave application not found"));
        if (!leave.getMembership().getId().equals(me.getId())) {
            throw ApiException.forbidden("You can only cancel your own leave requests");
        }
        boolean wasApproved = leave.getStatus() == LeaveStatus.APPROVED;
        if (leave.getStatus() != LeaveStatus.PENDING && !(wasApproved && !leave.getStartDate().isBefore(LocalDate.now()))) {
            throw ApiException.badRequest("Only pending or upcoming approved leave requests can be cancelled");
        }
        leave.setStatus(LeaveStatus.CANCELLED);
        leave.setCancelledAt(Instant.now());
        WfEmployeeLeave saved = leaveRepository.save(leave);
        if (wasApproved) {
            LocalDate d = saved.getStartDate();
            while (!d.isAfter(saved.getEndDate())) {
                recalculateForEmployeeDate(companyId, saved.getMembership(), d);
                d = d.plusDays(1);
            }
        }
        return toLeaveDto(saved, List.of());
    }

    @Transactional
    public LeaveDto cancelLeaveByHr(UUID leaveId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfEmployeeLeave leave = leaveRepository.findByIdAndCompanyId(leaveId, companyId)
                .orElseThrow(() -> ApiException.notFound("Leave application not found"));
        if (leave.getStatus() == LeaveStatus.CANCELLED || leave.getStatus() == LeaveStatus.REJECTED) {
            throw ApiException.badRequest("Leave request is already " + leave.getStatus());
        }
        boolean wasApproved = leave.getStatus() == LeaveStatus.APPROVED;
        leave.setStatus(LeaveStatus.CANCELLED);
        leave.setCancelledAt(Instant.now());
        leave.setApprovedBy(userRepository.findById(actor.getId()).orElse(null));
        WfEmployeeLeave saved = leaveRepository.save(leave);
        if (wasApproved) {
            LocalDate d = saved.getStartDate();
            while (!d.isAfter(saved.getEndDate())) {
                recalculateForEmployeeDate(companyId, saved.getMembership(), d);
                d = d.plusDays(1);
            }
        }
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_LEAVE_CANCELLED", "WF_EMPLOYEE_LEAVE", saved.getId().toString(),
                "Cancelled leave for " + saved.getMembership().getUser().getFullName(), null);
        return toLeaveDto(saved, List.of());
    }

    @Transactional
    public LeaveDto reviewLeave(UUID leaveId, ReviewLeaveRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfEmployeeLeave leave = leaveRepository.findByIdAndCompanyId(leaveId, companyId)
                .orElseThrow(() -> ApiException.notFound("Leave application not found"));
        if (leave.getStatus() != LeaveStatus.PENDING) {
            throw ApiException.badRequest("Only pending leave applications can be reviewed");
        }
        if (req.getStatus() == LeaveStatus.REJECTED && (req.getRejectionReason() == null || req.getRejectionReason().isBlank())) {
            throw ApiException.badRequest("Rejection reason is required when rejecting a leave request");
        }
        if (req.getStatus() != LeaveStatus.APPROVED && req.getStatus() != LeaveStatus.REJECTED) {
            throw ApiException.badRequest("Review status must be APPROVED or REJECTED");
        }
        leave.setStatus(req.getStatus());
        leave.setRejectionReason(req.getStatus() == LeaveStatus.REJECTED ? req.getRejectionReason().trim() : null);
        leave.setApprovedBy(userRepository.findById(actor.getId()).orElse(null));
        leave.setReviewedAt(Instant.now());
        WfEmployeeLeave saved = leaveRepository.save(leave);

        if (saved.getStatus() == LeaveStatus.APPROVED) {
            LocalDate d = saved.getStartDate();
            while (!d.isAfter(saved.getEndDate())) {
                recalculateForEmployeeDate(companyId, saved.getMembership(), d);
                d = d.plusDays(1);
            }
        }
        return toLeaveDto(saved, List.of());
    }

    @Transactional
    public LeaveDto saveLeave(SaveLeaveRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership m = membershipRepository.findByIdAndCompanyId(req.getMembershipId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Employee not found"));
        validateLeaveDatesAndOverlap(companyId, m.getId(), req.getStartDate(), req.getEndDate());
        WfEmployeeLeave leave = leaveRepository.save(WfEmployeeLeave.builder()
                .company(m.getCompany())
                .membership(m)
                .startDate(req.getStartDate())
                .endDate(req.getEndDate())
                .leaveType(req.getLeaveType() != null ? req.getLeaveType() : "PAID")
                .status(req.getStatus() != null ? req.getStatus() : LeaveStatus.APPROVED)
                .reason(req.getReason())
                .approvedBy(userRepository.findById(actor.getId()).orElse(null))
                .reviewedAt(Instant.now())
                .build());
        if (leave.getStatus() == LeaveStatus.APPROVED) {
            LocalDate d = leave.getStartDate();
            while (!d.isAfter(leave.getEndDate())) {
                recalculateForEmployeeDate(companyId, m, d);
                d = d.plusDays(1);
            }
        }
        return toLeaveDto(leave, List.of());
    }

    /**
     * Core automatic attendance calculation derived ONLY from approved work report minutes,
     * configured thresholds, holidays, approved leaves, and weekly offs.
     */
    @Transactional
    public WfAttendanceRecord recalculateForEmployeeDate(UUID companyId, CompanyMembership member, LocalDate date) {
        WfAttendancePolicy policy = getOrCreatePolicy(companyId);
        WfAttendanceRecord rec = attendanceRepository.findByCompanyIdAndMembershipIdAndAttendanceDate(companyId, member.getId(), date)
                .orElseGet(() -> WfAttendanceRecord.builder()
                        .company(member.getCompany())
                        .membership(member)
                        .attendanceDate(date)
                        .build());

        if (rec.isManualOverride()) {
            return rec;
        }

        // 1. Holiday check (ensure recurring holidays exist for date's year, then check active & applicable)
        ensureRecurringHolidaysForYear(companyId, date.getYear());
        Optional<WfHoliday> holidayOpt = holidayRepository.findByCompanyIdAndHolidayDate(companyId, date)
                .filter(h -> !"CANCELLED".equalsIgnoreCase(h.getStatus()))
                .filter(h -> {
                    if (h.getApplicableDepartmentIds() == null || h.getApplicableDepartmentIds().isBlank()) return true;
                    if (member.getDepartment() == null) return false;
                    return Arrays.asList(h.getApplicableDepartmentIds().split(","))
                            .contains(member.getDepartment().getId().toString());
                });
        if (holidayOpt.isPresent()) {
            rec.setStatus(AttendanceStatus.HOLIDAY);
            rec.setSource(AttendanceSource.HOLIDAY);
            rec.setPayableDayFraction(BigDecimal.ONE);
            return attendanceRepository.save(rec);
        }

        // 2. Approved leave check
        Optional<WfEmployeeLeave> approvedLeave = leaveRepository
                .findAllByCompanyIdAndMembershipIdAndStartDateLessThanEqualAndEndDateGreaterThanEqual(
                        companyId, member.getId(), date, date)
                .stream().filter(l -> l.getStatus() == LeaveStatus.APPROVED).findFirst();
        if (approvedLeave.isPresent()) {
            boolean unpaid = "UNPAID".equalsIgnoreCase(approvedLeave.get().getLeaveType());
            rec.setStatus(AttendanceStatus.LEAVE);
            rec.setSource(AttendanceSource.LEAVE);
            rec.setPayableDayFraction(unpaid ? BigDecimal.ZERO : BigDecimal.ONE);
            return attendanceRepository.save(rec);
        }

        // 3. Weekly off check
        String dayName = date.getDayOfWeek().name();
        Set<String> weeklyOffs = new HashSet<>(Arrays.asList(policy.getWeeklyOffDays().toUpperCase(Locale.ROOT).split("\\s*,\\s*")));
        Optional<WfDailyWorkReport> reportOpt = reportRepository.findByCompanyIdAndMembershipIdAndWorkDate(companyId, member.getId(), date);
        int approvedMinutes = reportOpt.map(WfDailyWorkReport::getApprovedMinutes).orElse(0);

        if (weeklyOffs.contains(dayName) && approvedMinutes == 0) {
            rec.setStatus(AttendanceStatus.WEEKLY_OFF);
            rec.setSource(AttendanceSource.WEEKLY_OFF);
            rec.setApprovedMinutes(0);
            rec.setPayableDayFraction(BigDecimal.ZERO);
            return attendanceRepository.save(rec);
        }

        // 4. Derive from approved work report minutes
        int fullMin = policy.getFullDayHours().multiply(new BigDecimal("60")).intValue();
        int halfMin = policy.getHalfDayHours().multiply(new BigDecimal("60")).intValue();
        rec.setApprovedMinutes(approvedMinutes);
        rec.setSource(AttendanceSource.AUTO_WORK_REPORT);

        if (reportOpt.isEmpty() || approvedMinutes == 0) {
            if (reportOpt.isPresent() && reportOpt.get().getStatus() == WorkReportStatus.REJECTED) {
                rec.setStatus(AttendanceStatus.ABSENT);
            } else {
                rec.setStatus(AttendanceStatus.PENDING_VERIFICATION);
            }
            rec.setPayableDayFraction(BigDecimal.ZERO);
        } else if (approvedMinutes >= fullMin) {
            rec.setStatus(AttendanceStatus.PRESENT);
            rec.setPayableDayFraction(BigDecimal.ONE);
        } else if (approvedMinutes >= halfMin) {
            rec.setStatus(AttendanceStatus.HALF_DAY);
            rec.setPayableDayFraction(new BigDecimal("0.50"));
        } else {
            String belowPolicy = policy.getBelowThresholdPolicy() != null ? policy.getBelowThresholdPolicy() : "ABSENT";
            if ("REQUIRES_REVIEW".equalsIgnoreCase(belowPolicy)) {
                rec.setStatus(AttendanceStatus.PENDING_VERIFICATION);
            } else if ("BELOW_THRESHOLD".equalsIgnoreCase(belowPolicy)) {
                rec.setStatus(AttendanceStatus.BELOW_THRESHOLD);
            } else {
                rec.setStatus(AttendanceStatus.ABSENT);
            }
            rec.setPayableDayFraction(BigDecimal.ZERO);
        }
        return attendanceRepository.save(rec);
    }

    @Transactional
    public AttendanceRecordDto manualCorrect(UUID attendanceId, CorrectAttendanceRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfAttendanceRecord rec = attendanceRepository.findByIdAndCompanyId(attendanceId, companyId)
                .orElseThrow(() -> ApiException.notFound("Attendance record not found"));
        AttendanceStatus prevStatus = rec.getStatus();
        int prevMin = rec.getApprovedMinutes();
        User corrector = userRepository.findById(actor.getId()).orElse(null);

        rec.setStatus(req.getStatus());
        rec.setApprovedMinutes(req.getApprovedMinutes());
        rec.setPayableDayFraction(switch (req.getStatus()) {
            case PRESENT, HOLIDAY, LEAVE -> BigDecimal.ONE;
            case HALF_DAY -> new BigDecimal("0.50");
            default -> BigDecimal.ZERO;
        });
        rec.setSource(AttendanceSource.MANUAL_CORRECTION);
        rec.setManualOverride(true);
        rec.setCorrectionReason(req.getReason().trim());
        rec.setCorrectedBy(corrector);
        rec.setCorrectedAt(Instant.now());
        WfAttendanceRecord saved = attendanceRepository.save(rec);

        correctionRepository.save(WfAttendanceCorrection.builder()
                .company(saved.getCompany())
                .attendance(saved)
                .previousStatus(prevStatus)
                .newStatus(saved.getStatus())
                .previousMinutes(prevMin)
                .newMinutes(saved.getApprovedMinutes())
                .reason(req.getReason().trim())
                .correctedBy(corrector)
                .correctedAt(Instant.now())
                .build());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_ATTENDANCE_CORRECTED", "WF_ATTENDANCE", saved.getId().toString(),
                prevStatus + " -> " + saved.getStatus() + " (" + req.getReason() + ")", null);
        return toRecordDto(saved);
    }

    @Transactional(readOnly = true)
    public List<AttendanceCorrectionDto> listCorrections(UUID attendanceId) {
        UUID companyId = TenantContext.requireCompanyId();
        attendanceRepository.findByIdAndCompanyId(attendanceId, companyId)
                .orElseThrow(() -> ApiException.notFound("Attendance record not found"));
        return correctionRepository.findAllByAttendanceIdOrderByCorrectedAtDesc(attendanceId).stream()
                .map(c -> AttendanceCorrectionDto.builder()
                        .id(c.getId())
                        .previousStatus(c.getPreviousStatus())
                        .newStatus(c.getNewStatus())
                        .previousMinutes(c.getPreviousMinutes())
                        .newMinutes(c.getNewMinutes())
                        .reason(c.getReason())
                        .correctedByName(c.getCorrectedBy() != null ? c.getCorrectedBy().getFullName() : null)
                        .correctedAt(c.getCorrectedAt())
                        .build())
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AttendanceRecordDto> listAttendance(LocalDate from, LocalDate to, UUID membershipId) {
        UUID companyId = TenantContext.requireCompanyId();
        List<WfAttendanceRecord> list = membershipId != null
                ? attendanceRepository.findAllByCompanyIdAndMembershipIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(companyId, membershipId, from, to)
                : attendanceRepository.findAllByCompanyIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(companyId, from, to);
        return list.stream().map(this::toRecordDto).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<AttendanceRecordDto> searchAttendance(
            LocalDate from,
            LocalDate to,
            LocalDate specificDate,
            List<UUID> membershipIds,
            List<AttendanceStatus> statuses,
            AttendanceSource source,
            BigDecimal minHours,
            BigDecimal maxHours,
            BigDecimal payableDay,
            String sortBy,
            String sortDir,
            int page,
            int size
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        LocalDate effectiveFrom = specificDate != null ? specificDate : (from != null ? from : LocalDate.now().withDayOfMonth(1));
        LocalDate effectiveTo = specificDate != null ? specificDate : (to != null ? to : LocalDate.now());

        List<WfAttendanceRecord> raw = attendanceRepository
                .findAllByCompanyIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(companyId, effectiveFrom, effectiveTo);

        java.util.Set<UUID> memberFilter = membershipIds != null && !membershipIds.isEmpty()
                ? new java.util.HashSet<>(membershipIds) : null;
        java.util.Set<AttendanceStatus> statusFilter = statuses != null && !statuses.isEmpty()
                ? new java.util.HashSet<>(statuses) : null;

        int minMinutes = minHours != null ? minHours.multiply(BigDecimal.valueOf(60)).intValue() : -1;
        int maxMinutes = maxHours != null ? maxHours.multiply(BigDecimal.valueOf(60)).intValue() : Integer.MAX_VALUE;

        List<AttendanceRecordDto> filtered = raw.stream()
                .filter(r -> memberFilter == null || memberFilter.contains(r.getMembership().getId()))
                .filter(r -> statusFilter == null || statusFilter.contains(r.getStatus()))
                .filter(r -> source == null || r.getSource() == source)
                .filter(r -> r.getApprovedMinutes() >= minMinutes && r.getApprovedMinutes() <= maxMinutes)
                .filter(r -> payableDay == null || (r.getPayableDayFraction() != null && r.getPayableDayFraction().compareTo(payableDay) == 0))
                .map(this::toRecordDto)
                .sorted((a, b) -> {
                    int cmp;
                    String key = sortBy != null ? sortBy : "date";
                    cmp = switch (key) {
                        case "employee" -> nullSafe(a.getEmployeeName()).compareToIgnoreCase(nullSafe(b.getEmployeeName()));
                        case "hours" -> Integer.compare(a.getApprovedMinutes(), b.getApprovedMinutes());
                        case "status" -> a.getStatus().name().compareTo(b.getStatus().name());
                        case "payable" -> (a.getPayableDayFraction() != null ? a.getPayableDayFraction() : BigDecimal.ZERO)
                                .compareTo(b.getPayableDayFraction() != null ? b.getPayableDayFraction() : BigDecimal.ZERO);
                        case "source" -> a.getSource().name().compareTo(b.getSource().name());
                        default -> a.getAttendanceDate().compareTo(b.getAttendanceDate());
                    };
                    return "asc".equalsIgnoreCase(sortDir) ? cmp : -cmp;
                })
                .toList();

        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        int start = Math.min(safePage * safeSize, filtered.size());
        int end = Math.min(start + safeSize, filtered.size());
        List<AttendanceRecordDto> content = filtered.subList(start, end);
        int totalPages = filtered.isEmpty() ? 0 : (int) Math.ceil((double) filtered.size() / safeSize);

        return PageResponse.<AttendanceRecordDto>builder()
                .content(content)
                .page(safePage)
                .size(safeSize)
                .totalElements(filtered.size())
                .totalPages(totalPages)
                .last(safePage + 1 >= totalPages)
                .build();
    }

    private String nullSafe(String s) {
        return s == null ? "" : s;
    }

    @Transactional(readOnly = true)
    public AttendanceSummaryDto summarize(LocalDate from, LocalDate to, UUID membershipId) {
        List<AttendanceRecordDto> records = listAttendance(from, to, membershipId);
        return summarizeDtos(records);
    }

    public AttendanceSummaryDto summarizeDtos(List<AttendanceRecordDto> records) {
        long present = 0, half = 0, absent = 0, leave = 0, holiday = 0, pending = 0, below = 0;
        int minutes = 0;
        BigDecimal payable = BigDecimal.ZERO;
        for (AttendanceRecordDto r : records) {
            minutes += r.getApprovedMinutes();
            payable = payable.add(r.getPayableDayFraction() != null ? r.getPayableDayFraction() : BigDecimal.ZERO);
            switch (r.getStatus()) {
                case PRESENT -> present++;
                case HALF_DAY -> half++;
                case ABSENT -> absent++;
                case LEAVE -> leave++;
                case HOLIDAY -> holiday++;
                case PENDING_VERIFICATION -> pending++;
                case BELOW_THRESHOLD -> below++;
                default -> {}
            }
        }
        return AttendanceSummaryDto.builder()
                .presentDays(present).halfDays(half).absentDays(absent)
                .leaveDays(leave).holidayDays(holiday).pendingVerificationDays(pending)
                .belowThresholdDays(below)
                .totalApprovedHours(new BigDecimal(minutes).divide(new BigDecimal("60"), 2, RoundingMode.HALF_UP))
                .totalPayableDays(payable)
                .build();
    }

    @Transactional(readOnly = true)
    public byte[] exportCsv(LocalDate from, LocalDate to) {
        List<AttendanceRecordDto> rows = listAttendance(from, to, null);
        StringBuilder sb = new StringBuilder("Date,Employee ID,Employee Name,Status,Approved Hours,Payable Days,Source,Manual Override,Reason\n");
        for (AttendanceRecordDto r : rows) {
            BigDecimal hrs = new BigDecimal(r.getApprovedMinutes()).divide(new BigDecimal("60"), 2, RoundingMode.HALF_UP);
            sb.append(r.getAttendanceDate()).append(',')
              .append(safeCsv(r.getEmployeeId())).append(',')
              .append(safeCsv(r.getEmployeeName())).append(',')
              .append(r.getStatus()).append(',')
              .append(hrs).append(',')
              .append(r.getPayableDayFraction()).append(',')
              .append(r.getSource()).append(',')
              .append(r.isManualOverride()).append(',')
              .append(safeCsv(r.getCorrectionReason()))
              .append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private String safeCsv(String val) {
        if (val == null) return "";
        return "\"" + val.replace("\"", "\"\"") + "\"";
    }

    public AttendanceRecordDto toRecordDto(WfAttendanceRecord r) {
        return AttendanceRecordDto.builder()
                .id(r.getId())
                .membershipId(r.getMembership().getId())
                .employeeName(r.getMembership().getUser().getFullName())
                .employeeId(r.getMembership().getEmployeeId())
                .attendanceDate(r.getAttendanceDate())
                .status(r.getStatus())
                .approvedMinutes(r.getApprovedMinutes())
                .payableDayFraction(r.getPayableDayFraction())
                .source(r.getSource())
                .manualOverride(r.isManualOverride())
                .correctionReason(r.getCorrectionReason())
                .correctedByName(r.getCorrectedBy() != null ? r.getCorrectedBy().getFullName() : null)
                .correctedAt(r.getCorrectedAt())
                .build();
    }

    private AttendancePolicyDto toPolicyDto(WfAttendancePolicy p) {
        return AttendancePolicyDto.builder()
                .id(p.getId())
                .fullDayHours(p.getFullDayHours())
                .halfDayHours(p.getHalfDayHours())
                .dailyWorkingHours(p.getDailyWorkingHours())
                .weeklyOffDays(p.getWeeklyOffDays())
                .minReportRequired(p.isMinReportRequired())
                .reviewDeadlineDays(p.getReviewDeadlineDays())
                .defaultInternalApproverId(p.getDefaultInternalApprover() != null ? p.getDefaultInternalApprover().getId() : null)
                .defaultInternalApproverName(p.getDefaultInternalApprover() != null ? p.getDefaultInternalApprover().getFullName() : null)
                .timezone(p.getTimezone())
                .belowThresholdPolicy(p.getBelowThresholdPolicy())
                .maxDailyReportHours(p.getMaxDailyReportHours())
                .annualPaidLeaves(p.getAnnualPaidLeaves())
                .annualSickLeaves(p.getAnnualSickLeaves())
                .annualCasualLeaves(p.getAnnualCasualLeaves())
                .build();
    }

    private void validateLeaveDatesAndOverlap(UUID companyId, UUID membershipId, LocalDate startDate, LocalDate endDate) {
        if (startDate == null || endDate == null) {
            throw ApiException.badRequest("Start date and end date are required");
        }
        if (endDate.isBefore(startDate)) {
            throw ApiException.badRequest("End date cannot be earlier than start date");
        }
        List<WfEmployeeLeave> overlaps = leaveRepository
                .findAllByCompanyIdAndMembershipIdAndStartDateLessThanEqualAndEndDateGreaterThanEqual(
                        companyId, membershipId, endDate, startDate)
                .stream()
                .filter(l -> l.getStatus() == LeaveStatus.PENDING || l.getStatus() == LeaveStatus.APPROVED)
                .toList();
        if (!overlaps.isEmpty()) {
            throw ApiException.conflict("Leave dates overlap with an existing pending or approved leave request");
        }
    }

    private LeaveBalanceDto buildBalance(String type, int allowance, List<WfEmployeeLeave> leaves) {
        long used = leaves.stream()
                .filter(l -> l.getStatus() == LeaveStatus.APPROVED && type.equalsIgnoreCase(l.getLeaveType()))
                .mapToLong(l -> java.time.temporal.ChronoUnit.DAYS.between(l.getStartDate(), l.getEndDate()) + 1)
                .sum();
        long pending = leaves.stream()
                .filter(l -> l.getStatus() == LeaveStatus.PENDING && type.equalsIgnoreCase(l.getLeaveType()))
                .mapToLong(l -> java.time.temporal.ChronoUnit.DAYS.between(l.getStartDate(), l.getEndDate()) + 1)
                .sum();
        long remaining = "UNPAID".equalsIgnoreCase(type) ? 365 : Math.max(0, allowance - used - pending);
        return LeaveBalanceDto.builder()
                .leaveType(type)
                .annualAllowance(allowance)
                .usedDays(used)
                .pendingDays(pending)
                .remainingDays(remaining)
                .build();
    }

    private HolidayDto toHolidayDto(WfHoliday h) {
        List<UUID> deptIds = new ArrayList<>();
        if (h.getApplicableDepartmentIds() != null && !h.getApplicableDepartmentIds().isBlank()) {
            for (String s : h.getApplicableDepartmentIds().split(",")) {
                try {
                    deptIds.add(UUID.fromString(s.trim()));
                } catch (IllegalArgumentException ignored) {}
            }
        }
        return HolidayDto.builder()
                .id(h.getId())
                .holidayDate(h.getHolidayDate())
                .name(h.getName())
                .optional(h.isOptional())
                .description(h.getDescription())
                .holidayType(h.getHolidayType())
                .status(h.getStatus())
                .applicableDepartmentIds(deptIds)
                .recurrenceType(h.getRecurrenceType())
                .parentHolidayId(h.getParentHolidayId())
                .override(h.isOverride())
                .build();
    }

    private LeaveDto toLeaveDto(WfEmployeeLeave l, List<WfEmployeeLeave> companyLeaves) {
        long days = java.time.temporal.ChronoUnit.DAYS.between(l.getStartDate(), l.getEndDate()) + 1;
        UUID deptId = l.getMembership().getDepartment() != null ? l.getMembership().getDepartment().getId() : null;
        String deptName = l.getMembership().getDepartment() != null ? l.getMembership().getDepartment().getName() : null;
        long conflicts = 0;
        if (deptId != null && !companyLeaves.isEmpty()) {
            conflicts = companyLeaves.stream()
                    .filter(other -> !other.getId().equals(l.getId()))
                    .filter(other -> other.getStatus() == LeaveStatus.APPROVED || other.getStatus() == LeaveStatus.PENDING)
                    .filter(other -> other.getMembership().getDepartment() != null
                            && deptId.equals(other.getMembership().getDepartment().getId()))
                    .filter(other -> !other.getEndDate().isBefore(l.getStartDate()) && !other.getStartDate().isAfter(l.getEndDate()))
                    .count();
        }
        return LeaveDto.builder()
                .id(l.getId())
                .membershipId(l.getMembership().getId())
                .employeeName(l.getMembership().getUser().getFullName())
                .departmentId(deptId)
                .departmentName(deptName)
                .startDate(l.getStartDate())
                .endDate(l.getEndDate())
                .daysCount(days)
                .leaveType(l.getLeaveType())
                .status(l.getStatus())
                .reason(l.getReason())
                .rejectionReason(l.getRejectionReason())
                .approvedByName(l.getApprovedBy() != null ? l.getApprovedBy().getFullName() : null)
                .reviewedAt(l.getReviewedAt())
                .cancelledAt(l.getCancelledAt())
                .conflictCount(conflicts)
                .build();
    }
}
