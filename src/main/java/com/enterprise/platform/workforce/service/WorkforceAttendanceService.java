package com.enterprise.platform.workforce.service;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.common.PageResponse;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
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
            p.setDefaultInternalApprover(userRepository.findById(req.getDefaultInternalApproverId()).orElse(null));
        }
        if (req.getTimezone() != null && !req.getTimezone().isBlank()) p.setTimezone(req.getTimezone().trim());
        if (req.getBelowThresholdPolicy() != null && !req.getBelowThresholdPolicy().isBlank()) {
            p.setBelowThresholdPolicy(req.getBelowThresholdPolicy().trim().toUpperCase(Locale.ROOT));
        }
        if (req.getMaxDailyReportHours() != null && req.getMaxDailyReportHours().compareTo(BigDecimal.ZERO) > 0) {
            p.setMaxDailyReportHours(req.getMaxDailyReportHours());
        }
        WfAttendancePolicy saved = policyRepository.save(p);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_ATTENDANCE_POLICY_UPDATED", "WF_ATTENDANCE_POLICY", saved.getId().toString(),
                "fullDay=" + saved.getFullDayHours() + "h, halfDay=" + saved.getHalfDayHours() + "h", null);
        return toPolicyDto(saved);
    }

    @Transactional(readOnly = true)
    public List<HolidayDto> listHolidays() {
        return holidayRepository.findAllByCompanyIdOrderByHolidayDateAsc(TenantContext.requireCompanyId()).stream()
                .map(h -> HolidayDto.builder().id(h.getId()).holidayDate(h.getHolidayDate()).name(h.getName()).optional(h.isOptional()).build())
                .toList();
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
        WfHoliday h = holidayRepository.findByCompanyIdAndHolidayDate(companyId, req.getHolidayDate())
                .orElseGet(() -> WfHoliday.builder().company(company).holidayDate(req.getHolidayDate()).build());
        h.setName(cleanName);
        h.setOptional(req.isOptional());
        WfHoliday saved = holidayRepository.saveAndFlush(h);

        // Immediately reflect holiday in attendance records for active employees (non-overridden)
        List<CompanyMembership> members = membershipRepository.findAllByCompanyId(companyId);
        for (CompanyMembership m : members) {
            if (m.getStatus() == com.enterprise.platform.company.MembershipStatus.ACTIVE) {
                recalculateForEmployeeDate(companyId, m, saved.getHolidayDate());
            }
        }

        return HolidayDto.builder()
                .id(saved.getId())
                .holidayDate(saved.getHolidayDate())
                .name(saved.getName())
                .optional(saved.isOptional())
                .build();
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
        return leaveRepository.findAllByCompanyIdOrderByStartDateDesc(TenantContext.requireCompanyId()).stream()
                .map(this::toLeaveDto).toList();
    }

    @Transactional
    public LeaveDto saveLeave(SaveLeaveRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership m = membershipRepository.findByIdAndCompanyId(req.getMembershipId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Employee not found"));
        WfEmployeeLeave leave = leaveRepository.save(WfEmployeeLeave.builder()
                .company(m.getCompany())
                .membership(m)
                .startDate(req.getStartDate())
                .endDate(req.getEndDate())
                .leaveType(req.getLeaveType() != null ? req.getLeaveType() : "PAID")
                .status(req.getStatus() != null ? req.getStatus() : LeaveStatus.APPROVED)
                .reason(req.getReason())
                .approvedBy(userRepository.findById(actor.getId()).orElse(null))
                .build());
        if (leave.getStatus() == LeaveStatus.APPROVED) {
            LocalDate d = leave.getStartDate();
            while (!d.isAfter(leave.getEndDate())) {
                recalculateForEmployeeDate(companyId, m, d);
                d = d.plusDays(1);
            }
        }
        return toLeaveDto(leave);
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

        // 1. Holiday check
        if (holidayRepository.findByCompanyIdAndHolidayDate(companyId, date).isPresent()) {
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
                .build();
    }

    private LeaveDto toLeaveDto(WfEmployeeLeave l) {
        return LeaveDto.builder()
                .id(l.getId())
                .membershipId(l.getMembership().getId())
                .employeeName(l.getMembership().getUser().getFullName())
                .startDate(l.getStartDate())
                .endDate(l.getEndDate())
                .leaveType(l.getLeaveType())
                .status(l.getStatus())
                .reason(l.getReason())
                .build();
    }
}
