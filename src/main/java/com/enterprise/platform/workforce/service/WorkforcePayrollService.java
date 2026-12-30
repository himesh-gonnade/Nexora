package com.enterprise.platform.workforce.service;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.onboarding.OnboardingRecord;
import com.enterprise.platform.onboarding.OnboardingRecordRepository;
import com.enterprise.platform.onboarding.PayrollOnboardingDetails;
import com.enterprise.platform.onboarding.PayrollOnboardingDetailsRepository;
import com.enterprise.platform.onboarding.PayrollSetupStatus;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.workforce.dto.WorkforceDtos.*;
import com.enterprise.platform.workforce.model.*;
import com.enterprise.platform.workforce.model.WorkforceEnums.*;
import com.enterprise.platform.workforce.payroll.SalaryFormulaEngine;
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
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class WorkforcePayrollService {

    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final WfSalaryStructureRepository structureRepository;
    private final WfSalaryStructureVersionRepository versionRepository;
    private final WfEmployeeCompensationRepository compensationRepository;
    private final WfPayrollPeriodRepository periodRepository;
    private final WfPayrollRecordRepository recordRepository;
    private final WfPayrollAdjustmentRepository adjustmentRepository;
    private final WfProjectMilestoneRepository milestoneRepository;
    private final WfProjectMemberRepository projectMemberRepository;
    private final WfProjectTaskRepository projectTaskRepository;
    private final WfProjectTaskAssigneeRepository taskAssigneeRepository;
    private final WfProjectRepository projectRepository;
    private final WfDailyWorkReportRepository reportRepository;
    private final OnboardingRecordRepository onboardingRecordRepository;
    private final PayrollOnboardingDetailsRepository payrollOnboardingRepository;
    private final WfAttendancePolicyRepository attendancePolicyRepository;
    private final WfHolidayRepository holidayRepository;
    private final WorkforceAttendanceService attendanceService;
    private final WorkforceProjectService projectService;
    private final AuditService auditService;

    public FormulaPreviewResponse previewFormula(FormulaPreviewRequest req) {
        try {
            Map<String, BigDecimal> vars = new HashMap<>();
            if (req.getSampleVariables() != null) vars.putAll(req.getSampleVariables());
            RoundingRule rule = req.getRoundingRule() != null ? req.getRoundingRule() : RoundingRule.ROUND_HALF_UP_2;
            BigDecimal result = SalaryFormulaEngine.evaluate(req.getFormulaExpression(), vars, rule);
            return FormulaPreviewResponse.builder().valid(true).result(result).message("Formula is valid").build();
        } catch (Exception ex) {
            return FormulaPreviewResponse.builder().valid(false).message(ex.getMessage()).build();
        }
    }

    @Transactional(readOnly = true)
    public List<SalaryStructureDto> listStructures() {
        return structureRepository.findAllByCompanyIdOrderByCreatedAtDesc(TenantContext.requireCompanyId()).stream()
                .map(this::toStructureDto).toList();
    }

    @Transactional
    public SalaryStructureDto createStructure(SaveSalaryStructureRequest req, UserPrincipal actor) {
        SalaryFormulaEngine.validate(req.getFormulaExpression());
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId).orElseThrow(() -> ApiException.notFound("Company not found"));
        User user = userRepository.findById(actor.getId()).orElse(null);

        WfSalaryStructure saved = structureRepository.save(WfSalaryStructure.builder()
                .company(company)
                .name(req.getName().trim())
                .description(req.getDescription())
                .compensationModel(req.getCompensationModel())
                .formulaExpression(req.getFormulaExpression().trim())
                .roundingRule(req.getRoundingRule() != null ? req.getRoundingRule() : RoundingRule.ROUND_HALF_UP_2)
                .currentVersion(1)
                .active(req.getActive() == null || req.getActive())
                .createdBy(user)
                .build());

        versionRepository.save(WfSalaryStructureVersion.builder()
                .company(company).structure(saved).versionNumber(1)
                .formulaExpression(saved.getFormulaExpression()).notes(req.getNotes()).createdBy(user).build());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_SALARY_STRUCTURE_CREATED", "WF_SALARY_STRUCTURE", saved.getId().toString(),
                saved.getName() + " v1", null);
        return toStructureDto(saved);
    }

    @Transactional
    public SalaryStructureDto updateStructure(UUID structureId, SaveSalaryStructureRequest req, UserPrincipal actor) {
        SalaryFormulaEngine.validate(req.getFormulaExpression());
        UUID companyId = TenantContext.requireCompanyId();
        WfSalaryStructure s = structureRepository.findByIdAndCompanyId(structureId, companyId)
                .orElseThrow(() -> ApiException.notFound("Salary structure not found"));
        int nextVer = s.getCurrentVersion() + 1;
        s.setName(req.getName().trim());
        s.setDescription(req.getDescription());
        s.setCompensationModel(req.getCompensationModel());
        s.setFormulaExpression(req.getFormulaExpression().trim());
        if (req.getRoundingRule() != null) s.setRoundingRule(req.getRoundingRule());
        if (req.getActive() != null) s.setActive(req.getActive());
        s.setCurrentVersion(nextVer);
        WfSalaryStructure saved = structureRepository.save(s);

        User user = userRepository.findById(actor.getId()).orElse(null);
        versionRepository.save(WfSalaryStructureVersion.builder()
                .company(saved.getCompany()).structure(saved).versionNumber(nextVer)
                .formulaExpression(saved.getFormulaExpression()).notes(req.getNotes()).createdBy(user).build());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_SALARY_STRUCTURE_UPDATED", "WF_SALARY_STRUCTURE", saved.getId().toString(),
                saved.getName() + " v" + nextVer, null);
        return toStructureDto(saved);
    }

    @Transactional(readOnly = true)
    public List<CompensationDto> listCompensations() {
        List<WfEmployeeCompensation> comps = compensationRepository
                .findAllByCompanyIdAndActiveTrueOrderByEffectiveFromDesc(TenantContext.requireCompanyId());
        return toCompDtos(comps);
    }

    @Transactional
    public CompensationDto saveCompensation(SaveCompensationRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership member = membershipRepository.findByIdAndCompanyId(req.getMembershipId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Employee not found"));
        WfSalaryStructure structure = req.getSalaryStructureId() != null
                ? structureRepository.findByIdAndCompanyId(req.getSalaryStructureId(), companyId).orElse(null) : null;

        // Deactivate previous active compensation
        compensationRepository.findAllByCompanyIdAndMembershipIdOrderByEffectiveFromDesc(companyId, member.getId())
                .stream().filter(WfEmployeeCompensation::isActive).forEach(old -> {
                    old.setActive(false);
                    if (old.getEffectiveTo() == null && req.getEffectiveFrom() != null) {
                        old.setEffectiveTo(req.getEffectiveFrom().minusDays(1));
                    }
                    compensationRepository.save(old);
                });

        BigDecimal hra = nz(req.getHra());
        BigDecimal specialAllowances = nz(req.getSpecialAllowances());
        BigDecimal otherAllowances = nz(req.getOtherAllowances());
        BigDecimal totalAllowances = nz(req.getAllowances());
        BigDecimal componentAllowances = hra.add(specialAllowances).add(otherAllowances);
        if (componentAllowances.compareTo(BigDecimal.ZERO) > 0) {
            totalAllowances = componentAllowances;
        }

        BigDecimal pf = nz(req.getProvidentFund());
        BigDecimal pt = nz(req.getProfessionalTax());
        BigDecimal otherDed = nz(req.getOtherDeductions());
        BigDecimal totalDeductions = nz(req.getDefaultDeductions());
        BigDecimal componentDeductions = pf.add(pt).add(otherDed);
        if (componentDeductions.compareTo(BigDecimal.ZERO) > 0) {
            totalDeductions = componentDeductions;
        }

        BigDecimal basicSal = nz(req.getBasicSalary());
        BigDecimal monthlyGross = nz(req.getMonthlyGrossSalary());
        BigDecimal monthly = nz(req.getMonthlySalary());
        if (monthlyGross.compareTo(BigDecimal.ZERO) == 0 && (basicSal.compareTo(BigDecimal.ZERO) > 0 || totalAllowances.compareTo(BigDecimal.ZERO) > 0)) {
            monthlyGross = basicSal.add(totalAllowances);
        }
        if (monthly.compareTo(BigDecimal.ZERO) == 0 && monthlyGross.compareTo(BigDecimal.ZERO) > 0) {
            monthly = monthlyGross;
        } else if (monthlyGross.compareTo(BigDecimal.ZERO) == 0 && monthly.compareTo(BigDecimal.ZERO) > 0) {
            monthlyGross = monthly;
        }

        BigDecimal monthlyCtc = nz(req.getMonthlyCtc());
        BigDecimal annualCtc = nz(req.getAnnualCtc());
        if (req.getCompensationModel() == CompensationModel.MONTHLY_FIXED) {
            if (annualCtc.compareTo(BigDecimal.ZERO) == 0 && monthlyCtc.compareTo(BigDecimal.ZERO) > 0) {
                annualCtc = monthlyCtc.multiply(BigDecimal.valueOf(12)).setScale(2, RoundingMode.HALF_UP);
            } else if (annualCtc.compareTo(BigDecimal.ZERO) == 0 && monthlyGross.compareTo(BigDecimal.ZERO) > 0) {
                annualCtc = monthlyGross.multiply(BigDecimal.valueOf(12)).setScale(2, RoundingMode.HALF_UP);
            }
            if (monthlyCtc.compareTo(BigDecimal.ZERO) == 0 && annualCtc.compareTo(BigDecimal.ZERO) > 0) {
                monthlyCtc = annualCtc.divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP);
            }
        }

        WfEmployeeCompensation saved = compensationRepository.save(WfEmployeeCompensation.builder()
                .company(member.getCompany())
                .membership(member)
                .salaryStructure(structure)
                .compensationModel(req.getCompensationModel())
                .monthlySalary(monthly)
                .dailyRate(nz(req.getDailyRate()))
                .hourlyRate(nz(req.getHourlyRate()))
                .annualCtc(annualCtc)
                .monthlyCtc(monthlyCtc)
                .monthlyGrossSalary(monthlyGross)
                .basicSalary(basicSal)
                .hra(hra)
                .specialAllowances(specialAllowances)
                .otherAllowances(otherAllowances)
                .allowances(totalAllowances)
                .providentFund(pf)
                .professionalTax(pt)
                .otherDeductions(otherDed)
                .revisionReason(req.getRevisionReason())
                .projectId(req.getProjectId())
                .milestonePaymentType(req.getMilestonePaymentType())
                .projectAmount(nz(req.getProjectAmount()))
                .completionCriteria(req.getCompletionCriteria())
                .notes(req.getNotes())
                .defaultIncentives(nz(req.getDefaultIncentives()))
                .defaultBonus(nz(req.getDefaultBonus()))
                .defaultDeductions(totalDeductions)
                .payrollFrequency(req.getPayrollFrequency() != null ? req.getPayrollFrequency() : "MONTHLY")
                .effectiveFrom(req.getEffectiveFrom())
                .effectiveTo(req.getEffectiveTo())
                .active(true)
                .createdBy(userRepository.findById(actor.getId()).orElse(null))
                .build());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_COMPENSATION_ASSIGNED", "WF_EMPLOYEE_COMPENSATION", saved.getId().toString(),
                "Model=" + saved.getCompensationModel() + " for " + member.getUser().getEmail(), null);
        return toCompDto(saved);
    }

    @Transactional(readOnly = true)
    public EmployeeCompensationProfileDto getEmployeeCompensationProfile(UUID membershipId) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership m = membershipRepository.findByIdAndCompanyId(membershipId, companyId)
                .orElseThrow(() -> ApiException.notFound("Employee not found"));
        List<CompensationDto> history = toCompDtos(compensationRepository
                .findAllByCompanyIdAndMembershipIdOrderByEffectiveFromDesc(companyId, membershipId));
        CompensationDto current = history.stream().filter(CompensationDto::isActive).findFirst()
                .orElse(history.isEmpty() ? null : history.get(0));

        LocalDate today = LocalDate.now();
        AttendanceSummaryDto att = attendanceService.summarize(today.withDayOfMonth(1), today, membershipId);
        List<PayrollRecordDto> payrollHistory = toRecordDtos(recordRepository
                .findAllByCompanyIdAndMembershipIdOrderByCreatedAtDesc(companyId, membershipId));

        List<String> assignedProjects = projectMemberRepository
                .findAllByCompanyIdAndMembershipIdAndActiveTrue(companyId, membershipId)
                .stream().map(pm -> pm.getProject().getName()).distinct().toList();

        Optional<PayrollOnboardingDetails> bankOpt = resolveVerifiedBankDetails(companyId, m);
        String maskedBank = bankOpt.map(PayrollOnboardingDetails::getAccountNumberMasked).orElse(null);

        return EmployeeCompensationProfileDto.builder()
                .employee(projectService.toEmployeeOption(m))
                .joiningDate(m.getJoiningDate())
                .employmentType(m.getEmploymentType())
                .bankAccountMasked(maskedBank)
                .bankVerified(bankOpt.isPresent())
                .assignedProjects(assignedProjects)
                .currentCompensation(current)
                .compensationHistory(history)
                .currentMonthAttendance(att)
                .latestPayroll(payrollHistory.isEmpty() ? null : payrollHistory.get(0))
                .payrollHistory(payrollHistory)
                .build();
    }

    @Transactional(readOnly = true)
    public WorkingDaysPreviewDto previewWorkingDays(LocalDate startDate, LocalDate endDate) {
        UUID companyId = TenantContext.requireCompanyId();
        return calculateWorkingDays(companyId, startDate, endDate);
    }

    public WorkingDaysPreviewDto calculateWorkingDays(UUID companyId, LocalDate startDate, LocalDate endDate) {
        if (startDate == null || endDate == null) {
            throw ApiException.badRequest("Start date and end date are required");
        }
        if (endDate.isBefore(startDate)) {
            throw ApiException.badRequest("End date cannot be earlier than start date");
        }

        String policyCsv = attendancePolicyRepository.findByCompanyId(companyId)
                .map(WfAttendancePolicy::getWeeklyOffDays)
                .filter(s -> s != null && !s.isBlank())
                .orElse("SATURDAY,SUNDAY");

        Set<String> weeklyOffSet = Arrays.stream(policyCsv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(s -> s.toUpperCase(Locale.ROOT))
                .collect(Collectors.toSet());

        if (attendanceService != null) {
            attendanceService.ensureRecurringHolidaysForYear(companyId, startDate.getYear());
            if (endDate.getYear() != startDate.getYear()) {
                attendanceService.ensureRecurringHolidaysForYear(companyId, endDate.getYear());
            }
        }
        List<WfHoliday> holidays = holidayRepository
                .findAllByCompanyIdAndHolidayDateBetweenOrderByHolidayDateAsc(companyId, startDate, endDate)
                .stream()
                .filter(h -> !"CANCELLED".equalsIgnoreCase(h.getStatus()))
                .toList();
        Set<LocalDate> holidayDates = holidays.stream()
                .map(WfHoliday::getHolidayDate)
                .collect(Collectors.toSet());

        int totalCalendarDays = 0;
        int weeklyOffDays = 0;
        int companyHolidays = 0;
        int scheduledWorkingDays = 0;

        for (LocalDate d = startDate; !d.isAfter(endDate); d = d.plusDays(1)) {
            totalCalendarDays++;
            boolean isWeeklyOff = weeklyOffSet.contains(d.getDayOfWeek().name());
            boolean isHoliday = holidayDates.contains(d);
            if (isWeeklyOff) {
                weeklyOffDays++;
            } else if (isHoliday) {
                companyHolidays++;
            } else {
                scheduledWorkingDays++;
            }
        }

        List<HolidayDto> holidayDtos = holidays.stream()
                .map(h -> HolidayDto.builder()
                        .id(h.getId())
                        .holidayDate(h.getHolidayDate())
                        .name(h.getName())
                        .optional(h.isOptional())
                        .build())
                .toList();

        return WorkingDaysPreviewDto.builder()
                .startDate(startDate)
                .endDate(endDate)
                .totalCalendarDays(totalCalendarDays)
                .weeklyOffDays(weeklyOffDays)
                .companyHolidays(companyHolidays)
                .scheduledWorkingDays(scheduledWorkingDays)
                .weeklyOffPolicy(policyCsv.toUpperCase(Locale.ROOT))
                .holidays(holidayDtos)
                .build();
    }

    @Transactional(readOnly = true)
    public List<PayrollPeriodDto> listPeriods() {
        UUID companyId = TenantContext.requireCompanyId();
        List<WfPayrollPeriod> periods = periodRepository.findAllByCompanyIdOrderByStartDateDesc(companyId);
        if (periods.isEmpty()) {
            return List.of();
        }
        List<UUID> periodIds = periods.stream().map(WfPayrollPeriod::getId).toList();
        Map<UUID, WfPayrollRecordRepository.PeriodSummaryView> summaries = recordRepository
                .findPeriodSummariesByPeriodIdIn(periodIds).stream()
                .collect(Collectors.toMap(WfPayrollRecordRepository.PeriodSummaryView::getPeriodId, s -> s));
        return periods.stream().map(p -> {
            WfPayrollRecordRepository.PeriodSummaryView s = summaries.get(p.getId());
            int totalCal = p.getTotalCalendarDays() > 0
                    ? p.getTotalCalendarDays()
                    : (int) p.getStartDate().datesUntil(p.getEndDate().plusDays(1)).count();
            return PayrollPeriodDto.builder()
                    .id(p.getId()).name(p.getName()).startDate(p.getStartDate()).endDate(p.getEndDate())
                    .totalCalendarDays(totalCal)
                    .weeklyOffDays(p.getWeeklyOffDays())
                    .companyHolidays(p.getCompanyHolidays())
                    .scheduledWorkingDays(p.getScheduledWorkingDays())
                    .weeklyOffPolicy(p.getWeeklyOffPolicySnapshot())
                    .status(p.getStatus())
                    .employeeCount(s != null ? (int) s.getEmployeeCount() : 0)
                    .totalNetSalary(s != null && s.getTotalNetSalary() != null ? s.getTotalNetSalary() : BigDecimal.ZERO)
                    .finalizedAt(p.getFinalizedAt()).build();
        }).toList();
    }

    @Transactional
    public PayrollPeriodDto createPeriod(CreatePayrollPeriodRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId).orElseThrow(() -> ApiException.notFound("Company not found"));
        if (req.getEndDate().isBefore(req.getStartDate())) {
            throw ApiException.badRequest("End date cannot be earlier than start date");
        }
        if (periodRepository.findByCompanyIdAndStartDateAndEndDate(companyId, req.getStartDate(), req.getEndDate()).isPresent()) {
            throw ApiException.badRequest("Payroll period for these dates already exists");
        }
        WorkingDaysPreviewDto calc = calculateWorkingDays(companyId, req.getStartDate(), req.getEndDate());
        int scheduled = req.getScheduledWorkingDays() != null
                ? req.getScheduledWorkingDays()
                : Math.max(1, calc.getScheduledWorkingDays());
        WfPayrollPeriod saved = periodRepository.save(WfPayrollPeriod.builder()
                .company(company)
                .name(req.getName().trim())
                .startDate(req.getStartDate())
                .endDate(req.getEndDate())
                .totalCalendarDays(calc.getTotalCalendarDays())
                .weeklyOffDays(calc.getWeeklyOffDays())
                .companyHolidays(calc.getCompanyHolidays())
                .weeklyOffPolicySnapshot(calc.getWeeklyOffPolicy())
                .scheduledWorkingDays(scheduled)
                .status(PayrollPeriodStatus.DRAFT)
                .createdBy(userRepository.findById(actor.getId()).orElse(null))
                .build());
        return toPeriodDto(saved);
    }

    @Transactional
    public List<PayrollRecordDto> processPeriod(UUID periodId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfPayrollPeriod period = periodRepository.findByIdAndCompanyIdForUpdate(periodId, companyId)
                .orElseThrow(() -> ApiException.notFound("Payroll period not found"));
        if (period.getStatus() == PayrollPeriodStatus.FINALIZED) {
            throw ApiException.badRequest("Finalized payroll period is locked and cannot be recalculated");
        }

        // Sync non-finalized period with current attendance weekly-off policy & holiday calendar
        WorkingDaysPreviewDto calc = calculateWorkingDays(companyId, period.getStartDate(), period.getEndDate());
        period.setTotalCalendarDays(calc.getTotalCalendarDays());
        period.setWeeklyOffDays(calc.getWeeklyOffDays());
        period.setCompanyHolidays(calc.getCompanyHolidays());
        period.setWeeklyOffPolicySnapshot(calc.getWeeklyOffPolicy());
        if (calc.getScheduledWorkingDays() > 0) {
            period.setScheduledWorkingDays(calc.getScheduledWorkingDays());
        }
        periodRepository.save(period);

        List<WfEmployeeCompensation> comps = compensationRepository.findAllByCompanyIdAndActiveTrueOrderByEffectiveFromDesc(companyId);
        Map<UUID, WfEmployeeCompensation> byMember = new LinkedHashMap<>();
        for (WfEmployeeCompensation c : comps) {
            byMember.putIfAbsent(c.getMembership().getId(), c);
        }

        List<PayrollRecordDto> results = new ArrayList<>();
        for (WfEmployeeCompensation comp : byMember.values()) {
            CompanyMembership m = comp.getMembership();
            WfPayrollRecord existing = recordRepository.findByPeriodIdAndMembershipId(periodId, m.getId()).orElse(null);
            if (existing != null && (existing.getStatus() == PayrollRecordStatus.FINALIZED
                    || existing.getStatus() == PayrollRecordStatus.APPROVED
                    || existing.getStatus() == PayrollRecordStatus.PAID)) {
                results.add(toRecordDto(existing));
                continue;
            }

            AttendanceSummaryDto att = attendanceService.summarize(period.getStartDate(), period.getEndDate(), m.getId());
            BigDecimal scheduledDays = BigDecimal.valueOf(period.getScheduledWorkingDays());
            BigDecimal payableDays = att.getTotalPayableDays();
            BigDecimal approvedHours = att.getTotalApprovedHours();

            // Eligible approved project milestones for this employee (unclaimed or already linked to this non-finalized record)
            UUID existingRecId = existing != null ? existing.getId() : null;
            List<WfProjectMilestone> eligibleMilestones = milestoneRepository
                    .findAllByCompanyIdAndMembershipIdAndStatus(companyId, m.getId(), MilestoneStatus.APPROVED).stream()
                    .filter(ms -> ms.getPayrollRecordId() == null || (existingRecId != null && existingRecId.equals(ms.getPayrollRecordId())))
                    .toList();
            BigDecimal projectEarnings = eligibleMilestones.stream()
                    .map(WfProjectMilestone::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            boolean hasStructuredBreakdown = comp.getCompensationModel() == CompensationModel.MONTHLY_FIXED
                    && comp.getBasicSalary() != null && comp.getBasicSalary().compareTo(BigDecimal.ZERO) > 0;

            BigDecimal allowances = nz(comp.getAllowances());
            BigDecimal proratedAllowances = hasStructuredBreakdown && scheduledDays.compareTo(BigDecimal.ZERO) > 0
                    ? allowances.multiply(payableDays).divide(scheduledDays, 2, RoundingMode.HALF_UP)
                    : allowances;

            BigDecimal basicSalary = switch (comp.getCompensationModel()) {
                case MONTHLY_FIXED -> scheduledDays.compareTo(BigDecimal.ZERO) > 0
                        ? (hasStructuredBreakdown ? comp.getBasicSalary() : comp.getMonthlySalary())
                                .multiply(payableDays).divide(scheduledDays, 2, RoundingMode.HALF_UP)
                        : BigDecimal.ZERO;
                case DAILY_WAGE -> comp.getDailyRate().multiply(payableDays).setScale(2, RoundingMode.HALF_UP);
                case HOURLY -> comp.getHourlyRate().multiply(approvedHours).setScale(2, RoundingMode.HALF_UP);
                case PROJECT_BASED -> projectEarnings;
            };

            BigDecimal effectiveProjectEarnings = comp.getCompensationModel() == CompensationModel.PROJECT_BASED
                    ? BigDecimal.ZERO : projectEarnings;

            BigDecimal incentives = nz(comp.getDefaultIncentives());
            BigDecimal bonus = nz(comp.getDefaultBonus());
            BigDecimal deductions = nz(comp.getDefaultDeductions());
            BigDecimal leaveDeductions = BigDecimal.ZERO;
            BigDecimal grossSalary = basicSalary.add(proratedAllowances).add(effectiveProjectEarnings).add(incentives).add(bonus)
                    .setScale(2, RoundingMode.HALF_UP);

            Map<String, BigDecimal> vars = new HashMap<>();
            vars.put("BASIC_SALARY", basicSalary);
            vars.put("MONTHLY_SALARY", comp.getMonthlySalary());
            vars.put("DAILY_RATE", comp.getDailyRate());
            vars.put("HOURLY_RATE", comp.getHourlyRate());
            vars.put("TOTAL_SCHEDULED_DAYS", scheduledDays);
            vars.put("APPROVED_PRESENT_DAYS", BigDecimal.valueOf(att.getPresentDays()));
            vars.put("APPROVED_HALF_DAYS", BigDecimal.valueOf(att.getHalfDays()));
            vars.put("PAYABLE_DAYS", payableDays);
            vars.put("APPROVED_HOURS", approvedHours);
            vars.put("APPROVED_PROJECT_EARNINGS", projectEarnings);
            vars.put("INCENTIVES", incentives);
            vars.put("BONUS", bonus);
            vars.put("DEDUCTIONS", deductions);
            vars.put("LEAVE_DEDUCTIONS", leaveDeductions);

            String formula = comp.getSalaryStructure() != null
                    ? comp.getSalaryStructure().getFormulaExpression()
                    : "BASIC_SALARY + INCENTIVES + BONUS - DEDUCTIONS - LEAVE_DEDUCTIONS";
            RoundingRule rule = comp.getSalaryStructure() != null
                    ? comp.getSalaryStructure().getRoundingRule()
                    : RoundingRule.ROUND_HALF_UP_2;

            BigDecimal net = SalaryFormulaEngine.evaluate(formula, vars, rule).add(proratedAllowances);
            if (effectiveProjectEarnings.compareTo(BigDecimal.ZERO) > 0 && !formula.toUpperCase(Locale.ROOT).contains("APPROVED_PROJECT_EARNINGS")) {
                net = net.add(effectiveProjectEarnings);
            }

            Optional<PayrollOnboardingDetails> verifiedBank = resolveVerifiedBankDetails(companyId, m);

            WfPayrollRecord rec = existing != null ? existing : WfPayrollRecord.builder()
                    .company(period.getCompany()).period(period).membership(m).build();
            rec.setCompensationModel(comp.getCompensationModel());
            rec.setStatus(PayrollRecordStatus.PENDING_APPROVAL);
            rec.setScheduledDays(scheduledDays);
            rec.setApprovedPresentDays(BigDecimal.valueOf(att.getPresentDays()));
            rec.setApprovedHalfDays(BigDecimal.valueOf(att.getHalfDays()));
            rec.setPayableDays(payableDays);
            rec.setApprovedHours(approvedHours);
            rec.setBasicSalary(basicSalary);
            rec.setAllowances(proratedAllowances);
            rec.setGrossSalary(grossSalary);
            rec.setAnnualCtc(nz(comp.getAnnualCtc()));
            rec.setMonthlyCtc(comp.getMonthlyCtc() != null && comp.getMonthlyCtc().compareTo(BigDecimal.ZERO) > 0
                    ? comp.getMonthlyCtc()
                    : (comp.getCompensationModel() == CompensationModel.MONTHLY_FIXED ? nz(comp.getMonthlySalary()) : grossSalary));
            rec.setProjectEarnings(projectEarnings);
            rec.setIncentives(incentives);
            rec.setBonus(bonus);
            rec.setDeductions(deductions);
            rec.setLeaveDeductions(leaveDeductions);
            rec.setNetSalary(net.add(rec.getAdjustmentsTotal()));
            rec.setBankAccountMasked(verifiedBank.map(PayrollOnboardingDetails::getAccountNumberMasked).orElse(null));
            rec.setBankVerified(verifiedBank.isPresent());
            rec.setFormulaSnapshot(formula);
            rec.setInputsSnapshotJson(vars.toString());
            rec.setSalaryStructureId(comp.getSalaryStructure() != null ? comp.getSalaryStructure().getId() : null);
            rec.setSalaryStructureVersion(comp.getSalaryStructure() != null ? comp.getSalaryStructure().getCurrentVersion() : null);
            WfPayrollRecord savedRec = recordRepository.save(rec);
            for (WfProjectMilestone ms : eligibleMilestones) {
                if (!savedRec.getId().equals(ms.getPayrollRecordId())) {
                    ms.setPayrollRecordId(savedRec.getId());
                    milestoneRepository.save(ms);
                }
            }
            results.add(toRecordDto(savedRec));
        }

        period.setStatus(PayrollPeriodStatus.PROCESSING);
        periodRepository.save(period);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_PAYROLL_PROCESSED", "WF_PAYROLL_PERIOD", periodId.toString(),
                "Processed " + results.size() + " employee payroll records", null);
        return results;
    }

    @Transactional(readOnly = true)
    public List<PayrollRecordDto> listPeriodRecords(UUID periodId) {
        UUID companyId = TenantContext.requireCompanyId();
        periodRepository.findByIdAndCompanyId(periodId, companyId)
                .orElseThrow(() -> ApiException.notFound("Payroll period not found"));
        return toRecordDtos(recordRepository.findAllByPeriodIdOrderByCreatedAtAsc(periodId));
    }

    @Transactional
    public PayrollRecordDto approveRecord(UUID recordId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfPayrollRecord rec = recordRepository.findByIdAndCompanyId(recordId, companyId)
                .orElseThrow(() -> ApiException.notFound("Payroll record not found"));
        if (rec.getStatus() == PayrollRecordStatus.PAID || rec.getStatus() == PayrollRecordStatus.FINALIZED) {
            return toRecordDto(rec);
        }
        User user = userRepository.findById(actor.getId()).orElse(null);
        rec.setStatus(PayrollRecordStatus.APPROVED);
        rec.setApprovedBy(user);
        rec.setApprovedAt(Instant.now());
        WfPayrollRecord saved = recordRepository.save(rec);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_PAYROLL_APPROVED", "WF_PAYROLL_RECORD", saved.getId().toString(),
                "Approved netSalary=" + saved.getNetSalary(), null);
        return toRecordDto(saved);
    }

    @Transactional
    public PayrollRecordDto markRecordPaid(UUID recordId, String paymentReference, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfPayrollRecord rec = recordRepository.findByIdAndCompanyId(recordId, companyId)
                .orElseThrow(() -> ApiException.notFound("Payroll record not found"));
        if (rec.getStatus() == PayrollRecordStatus.PAID) {
            throw ApiException.badRequest("Payment has already been recorded for this payroll record");
        }
        if (rec.getStatus() == PayrollRecordStatus.ON_HOLD) {
            throw ApiException.badRequest("Payroll record is On Hold. Approve it before recording payment.");
        }
        if (!rec.isBankVerified()) {
            Optional<PayrollOnboardingDetails> verifiedBank = resolveVerifiedBankDetails(companyId, rec.getMembership());
            if (verifiedBank.isEmpty()) {
                throw ApiException.badRequest("Employee bank details must be verified by HR before payment can be recorded");
            }
            rec.setBankAccountMasked(verifiedBank.get().getAccountNumberMasked());
            rec.setBankVerified(true);
        }
        User user = userRepository.findById(actor.getId()).orElse(null);
        rec.setStatus(PayrollRecordStatus.PAID);
        rec.setPaymentDate(LocalDate.now());
        rec.setPaymentReference(paymentReference != null && !paymentReference.isBlank() ? paymentReference.trim() : "TXN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT));
        if (rec.getApprovedBy() == null) {
            rec.setApprovedBy(user);
            rec.setApprovedAt(Instant.now());
        }
        rec.setFinalizedBy(user);
        rec.setFinalizedAt(Instant.now());
        WfPayrollRecord saved = recordRepository.save(rec);
        markLinkedMilestonesPaid(saved.getId());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_PAYROLL_PAID", "WF_PAYROLL_RECORD", saved.getId().toString(),
                "Paid netSalary=" + saved.getNetSalary() + " ref=" + saved.getPaymentReference(), null);
        return toRecordDto(saved);
    }

    @Transactional
    public PayrollRecordDto holdRecord(UUID recordId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfPayrollRecord rec = recordRepository.findByIdAndCompanyId(recordId, companyId)
                .orElseThrow(() -> ApiException.notFound("Payroll record not found"));
        if (rec.getStatus() == PayrollRecordStatus.PAID || rec.getStatus() == PayrollRecordStatus.FINALIZED) {
            throw ApiException.badRequest("Paid or finalized payroll cannot be placed on hold");
        }
        rec.setStatus(PayrollRecordStatus.ON_HOLD);
        WfPayrollRecord saved = recordRepository.save(rec);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_PAYROLL_ON_HOLD", "WF_PAYROLL_RECORD", saved.getId().toString(),
                "Placed payroll on hold", null);
        return toRecordDto(saved);
    }

    private Optional<PayrollOnboardingDetails> resolveVerifiedBankDetails(UUID companyId, CompanyMembership m) {
        if (m == null || m.getUser() == null) return Optional.empty();
        List<OnboardingRecord> recs = onboardingRecordRepository.findAllByOwnerUserIdOrderByCreatedAtDesc(m.getUser().getId());
        for (OnboardingRecord rec : recs) {
            if (!rec.getCompany().getId().equals(companyId)) continue;
            Optional<PayrollOnboardingDetails> p = payrollOnboardingRepository.findByOnboardingIdAndCompanyId(rec.getId(), companyId);
            if (p.isPresent() && (p.get().getStatus() == PayrollSetupStatus.VERIFIED || p.get().getStatus() == PayrollSetupStatus.APPROVED)) {
                return p;
            }
        }
        return Optional.empty();
    }

    @Transactional
    public PayrollRecordDto finalizeRecord(UUID recordId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfPayrollRecord rec = recordRepository.findByIdAndCompanyId(recordId, companyId)
                .orElseThrow(() -> ApiException.notFound("Payroll record not found"));
        if (rec.getStatus() == PayrollRecordStatus.FINALIZED) {
            return toRecordDto(rec);
        }
        User user = userRepository.findById(actor.getId()).orElse(null);
        rec.setStatus(PayrollRecordStatus.FINALIZED);
        rec.setApprovedBy(user);
        rec.setApprovedAt(Instant.now());
        rec.setFinalizedBy(user);
        rec.setFinalizedAt(Instant.now());
        WfPayrollRecord saved = recordRepository.save(rec);
        markLinkedMilestonesPaid(saved.getId());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_PAYROLL_FINALIZED", "WF_PAYROLL_RECORD", saved.getId().toString(),
                "Finalized netSalary=" + saved.getNetSalary(), null);
        return toRecordDto(saved);
    }

    private void markLinkedMilestonesPaid(UUID payrollRecordId) {
        List<WfProjectMilestone> linked = milestoneRepository.findAllByPayrollRecordId(payrollRecordId);
        for (WfProjectMilestone ms : linked) {
            if (ms.getStatus() == MilestoneStatus.APPROVED) {
                ms.setStatus(MilestoneStatus.PAID);
                milestoneRepository.save(ms);
            }
        }
    }

    @Transactional
    public PayrollRecordDto finalizePeriod(UUID periodId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfPayrollPeriod period = periodRepository.findByIdAndCompanyIdForUpdate(periodId, companyId)
                .orElseThrow(() -> ApiException.notFound("Payroll period not found"));
        List<WfPayrollRecord> records = recordRepository.findAllByPeriodIdOrderByCreatedAtAsc(periodId);
        PayrollRecordDto last = null;
        for (WfPayrollRecord r : records) {
            last = finalizeRecord(r.getId(), actor);
        }
        period.setStatus(PayrollPeriodStatus.FINALIZED);
        period.setFinalizedBy(userRepository.findById(actor.getId()).orElse(null));
        period.setFinalizedAt(Instant.now());
        periodRepository.save(period);
        return last;
    }

    @Transactional
    public PayrollRecordDto addAdjustment(UUID recordId, AddAdjustmentRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfPayrollRecord rec = recordRepository.findByIdAndCompanyId(recordId, companyId)
                .orElseThrow(() -> ApiException.notFound("Payroll record not found"));
        User user = userRepository.findById(actor.getId()).orElse(null);
        adjustmentRepository.save(WfPayrollAdjustment.builder()
                .company(rec.getCompany())
                .payrollRecord(rec)
                .adjustmentType(req.getAdjustmentType())
                .amount(req.getAmount())
                .reason(req.getReason().trim())
                .createdBy(user)
                .build());
        BigDecimal delta = req.getAdjustmentType() == AdjustmentType.DEDUCTION ? req.getAmount().negate() : req.getAmount();
        rec.setAdjustmentsTotal(rec.getAdjustmentsTotal().add(delta));
        rec.setNetSalary(rec.getNetSalary().add(delta));
        WfPayrollRecord saved = recordRepository.save(rec);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_PAYROLL_ADJUSTMENT", "WF_PAYROLL_RECORD", saved.getId().toString(),
                req.getAdjustmentType() + " " + req.getAmount() + " — " + req.getReason(), null);
        return toRecordDto(saved);
    }

    @Transactional(readOnly = true)
    public List<PayrollRecordDto> listMyPayroll(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership me = projectService.requireMembership(companyId, actor.getId());
        return toRecordDtos(recordRepository.findAllByCompanyIdAndMembershipIdOrderByCreatedAtDesc(companyId, me.getId()));
    }

    @Transactional(readOnly = true)
    public byte[] generatePayslipText(UUID recordId, UserPrincipal actor, boolean canViewAll) {
        UUID companyId = TenantContext.requireCompanyId();
        WfPayrollRecord rec = recordRepository.findByIdAndCompanyId(recordId, companyId)
                .orElseThrow(() -> ApiException.notFound("Payroll record not found"));
        if (!canViewAll && !rec.getMembership().getUser().getId().equals(actor.getId())) {
            throw ApiException.forbidden("You can only download your own payslip");
        }
        String content = String.format(
                "NEXORA PAYSLIP\n" +
                "========================================\n" +
                "Period: %s (%s to %s)\n" +
                "Employee: %s (%s)\n" +
                "Status: %s\n" +
                "Compensation Model: %s\n" +
                "----------------------------------------\n" +
                "Scheduled Days: %s | Payable Days: %s | Approved Hours: %s\n" +
                "Basic / Base Earnings: %s\n" +
                "Project Earnings: %s\n" +
                "Incentives: %s\n" +
                "Bonus: %s\n" +
                "Deductions: -%s\n" +
                "Adjustments Total: %s\n" +
                "----------------------------------------\n" +
                "NET SALARY: %s\n" +
                "Formula: %s\n",
                rec.getPeriod().getName(), rec.getPeriod().getStartDate(), rec.getPeriod().getEndDate(),
                rec.getMembership().getUser().getFullName(),
                rec.getMembership().getEmployeeId() != null ? rec.getMembership().getEmployeeId() : "N/A",
                rec.getStatus(), rec.getCompensationModel(),
                rec.getScheduledDays(), rec.getPayableDays(), rec.getApprovedHours(),
                rec.getBasicSalary(), rec.getProjectEarnings(), rec.getIncentives(),
                rec.getBonus(), rec.getDeductions(), rec.getAdjustmentsTotal(),
                rec.getNetSalary(), rec.getFormulaSnapshot()
        );
        return content.getBytes(StandardCharsets.UTF_8);
    }

    @Transactional(readOnly = true)
    public EmployeeSelfDashboardDto getMyDashboard(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership me = projectService.requireMembership(companyId, actor.getId());
        LocalDate today = LocalDate.now();
        LocalDate monthStart = today.withDayOfMonth(1);

        int projCount = projectService.listMyProjects(actor).size();
        java.util.Set<UUID> myTaskIds = new java.util.HashSet<>();
        taskAssigneeRepository.findAllByCompanyIdAndMembershipId(companyId, me.getId()).stream()
                .map(WfProjectTaskAssignee::getTask)
                .filter(t -> t.getStatus() != ProjectTaskStatus.COMPLETED && t.getStatus() != ProjectTaskStatus.APPROVED)
                .forEach(t -> myTaskIds.add(t.getId()));
        projectTaskRepository.findAllByCompanyIdAndAssigneeIdOrderByDueDateAsc(companyId, me.getId()).stream()
                .filter(t -> t.getStatus() != ProjectTaskStatus.COMPLETED && t.getStatus() != ProjectTaskStatus.APPROVED)
                .forEach(t -> myTaskIds.add(t.getId()));
        int activeTasks = myTaskIds.size();

        Optional<WfDailyWorkReport> todayRep = reportRepository.findByCompanyIdAndMembershipIdAndWorkDate(companyId, me.getId(), today);
        int pendingApprovals = (int) reportRepository.findAllByCompanyIdAndMembershipIdOrderByWorkDateDesc(companyId, me.getId()).stream()
                .filter(r -> r.getStatus() == WorkReportStatus.SUBMITTED).count();

        AttendanceSummaryDto monthly = attendanceService.summarize(monthStart, today, me.getId());
        List<PayrollRecordDto> myPayroll = listMyPayroll(actor);
        PayrollRecordDto latest = myPayroll.isEmpty() ? null : myPayroll.get(0);

        WfEmployeeCompensation comp = compensationRepository
                .findFirstByCompanyIdAndMembershipIdAndActiveTrueOrderByEffectiveFromDesc(companyId, me.getId()).orElse(null);
        BigDecimal est = latest != null ? latest.getNetSalary() : BigDecimal.ZERO;
        if (latest == null && comp != null) {
            est = switch (comp.getCompensationModel()) {
                case MONTHLY_FIXED -> comp.getMonthlySalary();
                case DAILY_WAGE -> comp.getDailyRate().multiply(monthly.getTotalPayableDays());
                case HOURLY -> comp.getHourlyRate().multiply(monthly.getTotalApprovedHours());
                case PROJECT_BASED -> BigDecimal.ZERO;
            };
        }

        return EmployeeSelfDashboardDto.builder()
                .employee(projectService.toEmployeeOption(me))
                .assignedProjectCount(projCount)
                .activeTaskCount(activeTasks)
                .todayReportStatus(todayRep.map(WfDailyWorkReport::getStatus).orElse(WorkReportStatus.DRAFT))
                .todaySubmittedMinutes(todayRep.map(WfDailyWorkReport::getTotalMinutes).orElse(0))
                .pendingApprovalCount(pendingApprovals)
                .monthlyAttendance(monthly)
                .latestPayroll(latest)
                .estimatedCurrentEarnings(est)
                .compensationModel(comp != null ? comp.getCompensationModel() : null)
                .build();
    }

    private BigDecimal nz(BigDecimal v) { return v != null ? v : BigDecimal.ZERO; }

    private SalaryStructureDto toStructureDto(WfSalaryStructure s) {
        return SalaryStructureDto.builder()
                .id(s.getId()).name(s.getName()).description(s.getDescription())
                .compensationModel(s.getCompensationModel()).formulaExpression(s.getFormulaExpression())
                .roundingRule(s.getRoundingRule()).currentVersion(s.getCurrentVersion())
                .active(s.isActive()).updatedAt(s.getUpdatedAt()).build();
    }

    private List<CompensationDto> toCompDtos(List<WfEmployeeCompensation> comps) {
        if (comps.isEmpty()) {
            return List.of();
        }
        Set<UUID> projectIds = comps.stream()
                .map(WfEmployeeCompensation::getProjectId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, String> projectNames = projectIds.isEmpty()
                ? Map.of()
                : projectRepository.findAllById(projectIds).stream()
                        .collect(Collectors.toMap(WfProject::getId, WfProject::getName));
        return comps.stream()
                .map(c -> toCompDto(c, c.getProjectId() != null ? projectNames.get(c.getProjectId()) : null))
                .toList();
    }

    private CompensationDto toCompDto(WfEmployeeCompensation c) {
        String projName = c.getProjectId() != null
                ? projectRepository.findById(c.getProjectId()).map(WfProject::getName).orElse(null)
                : null;
        return toCompDto(c, projName);
    }

    private CompensationDto toCompDto(WfEmployeeCompensation c, String projName) {
        return CompensationDto.builder()
                .id(c.getId()).membershipId(c.getMembership().getId())
                .employeeName(c.getMembership().getUser().getFullName())
                .employeeId(c.getMembership().getEmployeeId())
                .salaryStructureId(c.getSalaryStructure() != null ? c.getSalaryStructure().getId() : null)
                .salaryStructureName(c.getSalaryStructure() != null ? c.getSalaryStructure().getName() : null)
                .compensationModel(c.getCompensationModel())
                .monthlySalary(c.getMonthlySalary()).dailyRate(c.getDailyRate()).hourlyRate(c.getHourlyRate())
                .annualCtc(c.getAnnualCtc())
                .monthlyCtc(c.getMonthlyCtc())
                .monthlyGrossSalary(c.getMonthlyGrossSalary())
                .basicSalary(c.getBasicSalary())
                .hra(c.getHra())
                .specialAllowances(c.getSpecialAllowances())
                .otherAllowances(c.getOtherAllowances())
                .allowances(c.getAllowances())
                .providentFund(c.getProvidentFund())
                .professionalTax(c.getProfessionalTax())
                .otherDeductions(c.getOtherDeductions())
                .revisionReason(c.getRevisionReason())
                .projectId(c.getProjectId()).projectName(projName)
                .milestonePaymentType(c.getMilestonePaymentType()).projectAmount(c.getProjectAmount())
                .completionCriteria(c.getCompletionCriteria()).notes(c.getNotes())
                .defaultIncentives(c.getDefaultIncentives()).defaultBonus(c.getDefaultBonus())
                .defaultDeductions(c.getDefaultDeductions()).payrollFrequency(c.getPayrollFrequency())
                .effectiveFrom(c.getEffectiveFrom()).effectiveTo(c.getEffectiveTo()).active(c.isActive()).build();
    }

    private PayrollPeriodDto toPeriodDto(WfPayrollPeriod p) {
        List<WfPayrollRecord> recs = recordRepository.findAllByPeriodIdOrderByCreatedAtAsc(p.getId());
        BigDecimal total = recs.stream().map(WfPayrollRecord::getNetSalary).reduce(BigDecimal.ZERO, BigDecimal::add);
        int totalCal = p.getTotalCalendarDays() > 0
                ? p.getTotalCalendarDays()
                : (int) p.getStartDate().datesUntil(p.getEndDate().plusDays(1)).count();
        return PayrollPeriodDto.builder()
                .id(p.getId()).name(p.getName()).startDate(p.getStartDate()).endDate(p.getEndDate())
                .totalCalendarDays(totalCal)
                .weeklyOffDays(p.getWeeklyOffDays())
                .companyHolidays(p.getCompanyHolidays())
                .scheduledWorkingDays(p.getScheduledWorkingDays())
                .weeklyOffPolicy(p.getWeeklyOffPolicySnapshot())
                .status(p.getStatus())
                .employeeCount(recs.size()).totalNetSalary(total).finalizedAt(p.getFinalizedAt()).build();
    }

    private List<PayrollRecordDto> toRecordDtos(List<WfPayrollRecord> records) {
        if (records.isEmpty()) {
            return List.of();
        }
        List<UUID> recordIds = records.stream().map(WfPayrollRecord::getId).toList();
        Map<UUID, List<WfPayrollAdjustment>> adjustmentsByRecord = adjustmentRepository
                .findAllByPayrollRecordIdInOrderByCreatedAtDesc(recordIds)
                .stream()
                .collect(Collectors.groupingBy(a -> a.getPayrollRecord().getId()));
        return records.stream()
                .map(r -> toRecordDto(r, adjustmentsByRecord.getOrDefault(r.getId(), List.of())))
                .toList();
    }

    private PayrollRecordDto toRecordDto(WfPayrollRecord r) {
        return toRecordDto(r, adjustmentRepository.findAllByPayrollRecordIdOrderByCreatedAtDesc(r.getId()));
    }

    private PayrollRecordDto toRecordDto(WfPayrollRecord r, List<WfPayrollAdjustment> rawAdjustments) {
        List<PayrollAdjustmentDto> adjs = rawAdjustments.stream()
                .map(a -> PayrollAdjustmentDto.builder().id(a.getId()).adjustmentType(a.getAdjustmentType())
                        .amount(a.getAmount()).reason(a.getReason())
                        .createdByName(a.getCreatedBy() != null ? a.getCreatedBy().getFullName() : null)
                        .createdAt(a.getCreatedAt()).build())
                .toList();
        return PayrollRecordDto.builder()
                .id(r.getId()).periodId(r.getPeriod().getId()).periodName(r.getPeriod().getName())
                .periodStart(r.getPeriod().getStartDate()).periodEnd(r.getPeriod().getEndDate())
                .membershipId(r.getMembership().getId()).employeeName(r.getMembership().getUser().getFullName())
                .employeeId(r.getMembership().getEmployeeId())
                .departmentName(r.getMembership().getDepartment() != null ? r.getMembership().getDepartment().getName() : null)
                .compensationModel(r.getCompensationModel()).status(r.getStatus())
                .scheduledDays(r.getScheduledDays()).approvedPresentDays(r.getApprovedPresentDays())
                .approvedHalfDays(r.getApprovedHalfDays()).payableDays(r.getPayableDays())
                .approvedHours(r.getApprovedHours()).basicSalary(r.getBasicSalary())
                .projectEarnings(r.getProjectEarnings()).incentives(r.getIncentives()).bonus(r.getBonus())
                .deductions(r.getDeductions()).leaveDeductions(r.getLeaveDeductions())
                .adjustmentsTotal(r.getAdjustmentsTotal()).netSalary(r.getNetSalary())
                .annualCtc(r.getAnnualCtc()).monthlyCtc(r.getMonthlyCtc())
                .grossSalary(r.getGrossSalary()).allowances(r.getAllowances())
                .paymentDate(r.getPaymentDate()).paymentReference(r.getPaymentReference())
                .bankAccountMasked(r.getBankAccountMasked()).bankVerified(r.isBankVerified())
                .companyName(r.getCompany() != null ? r.getCompany().getName() : "Nexora")
                .designation(r.getMembership().getDesignation())
                .formulaSnapshot(r.getFormulaSnapshot()).salaryStructureVersion(r.getSalaryStructureVersion())
                .approvedByName(r.getApprovedBy() != null ? r.getApprovedBy().getFullName() : null)
                .approvedAt(r.getApprovedAt()).finalizedAt(r.getFinalizedAt()).adjustments(adjs).build();
    }
}
