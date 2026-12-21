package com.enterprise.platform.workforce.service;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.CompanyMembership;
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

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class WorkforceReportService {

    private final WfDailyWorkReportRepository reportRepository;
    private final WfWorkReportEntryRepository entryRepository;
    private final WfWorkReportAmendmentRepository amendmentRepository;
    private final WfProjectRepository projectRepository;
    private final WfProjectTaskRepository taskRepository;
    private final UserRepository userRepository;
    private final WorkforceProjectService projectService;
    private final WorkforceAttendanceService attendanceService;
    private final AuditService auditService;

    @Transactional
    public WorkReportDto saveMyReport(SaveWorkReportRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership me = projectService.requireMembership(companyId, actor.getId());
        WfAttendancePolicy policy = attendanceService.getOrCreatePolicy(companyId);

        WfDailyWorkReport report = reportRepository
                .findByCompanyIdAndMembershipIdAndWorkDate(companyId, me.getId(), req.getWorkDate())
                .orElseGet(() -> WfDailyWorkReport.builder()
                        .company(me.getCompany())
                        .membership(me)
                        .workDate(req.getWorkDate())
                        .status(WorkReportStatus.DRAFT)
                        .build());

        if (report.getStatus() == WorkReportStatus.APPROVED || report.getStatus() == WorkReportStatus.FINALIZED) {
            throw ApiException.badRequest("Approved or finalized reports cannot be edited directly. Request an authorized amendment.");
        }

        // Save report first if new
        if (report.getId() == null) {
            report = reportRepository.save(report);
        } else {
            // Replace entries while draft/rejected/submitted before approval
            List<WfWorkReportEntry> oldEntries = entryRepository.findAllByReportIdOrderByCreatedAtAsc(report.getId());
            entryRepository.deleteAll(oldEntries);
        }

        int totalMinutes = 0;
        List<WfWorkReportEntry> savedEntries = new ArrayList<>();
        java.util.Set<String> seenEntries = new java.util.HashSet<>();
        for (WorkReportEntryInput input : req.getEntries()) {
            int entryMinutes;
            if (input.getHours() != null || input.getMinutes() != null) {
                int h = input.getHours() != null ? input.getHours() : 0;
                int m = input.getMinutes() != null ? input.getMinutes() : 0;
                if (h < 0 || m < 0 || m > 59) {
                    throw ApiException.badRequest("Hours must be >= 0 and minutes must be between 0 and 59");
                }
                entryMinutes = h * 60 + m;
            } else {
                entryMinutes = input.getDurationMinutes();
            }
            if (entryMinutes <= 0) {
                throw ApiException.badRequest("Time spent must be greater than 0 minutes");
            }

            WfProject project = input.getProjectId() != null
                    ? projectRepository.findByIdAndCompanyId(input.getProjectId(), companyId).orElse(null) : null;
            WfProjectTask task = input.getTaskId() != null
                    ? taskRepository.findByIdAndCompanyId(input.getTaskId(), companyId).orElse(null) : null;

            ActivityType actType = input.getActivityType() != null ? input.getActivityType()
                    : (project != null ? ActivityType.PROJECT : ActivityType.OTHER_INTERNAL);
            String dedupeKey = (project != null ? project.getId().toString() : "") + "|"
                    + (task != null ? task.getId().toString() : "") + "|"
                    + actType.name() + "|" + input.getDescription().trim().toLowerCase();
            if (!seenEntries.add(dedupeKey)) {
                throw ApiException.badRequest("Duplicate work entry detected for the same project/task and description");
            }

            User approver = null;
            if (project != null && project.getManagerUser() != null) {
                approver = project.getManagerUser();
            } else if (policy.getDefaultInternalApprover() != null) {
                approver = policy.getDefaultInternalApprover();
            } else if (me.getReportingManager() != null) {
                approver = me.getReportingManager();
            }

            WfWorkReportEntry entry = entryRepository.save(WfWorkReportEntry.builder()
                    .company(me.getCompany())
                    .report(report)
                    .project(project)
                    .task(task)
                    .activityType(actType)
                    .description(input.getDescription().trim())
                    .durationMinutes(entryMinutes)
                    .progressPercent(input.getProgressPercent())
                    .deliverableNotes(input.getDeliverableNotes())
                    .attachmentUrl(input.getAttachmentUrl())
                    .remarks(input.getRemarks())
                    .pendingWork(input.getPendingWork())
                    .challenges(input.getChallenges())
                    .approverUser(approver)
                    .status(WorkEntryStatus.PENDING)
                    .build());
            savedEntries.add(entry);
            totalMinutes += entryMinutes;

            if (req.isSubmit() && task != null && task.getStatus() != ProjectTaskStatus.COMPLETED) {
                task.setStatus(ProjectTaskStatus.REPORT_SUBMITTED);
                if (input.getProgressPercent() != null) {
                    int clamped = Math.max(0, Math.min(100, input.getProgressPercent()));
                    task.setReportedProgressPercent(clamped);
                    task.setLastProgressAt(Instant.now());
                }
                taskRepository.save(task);
            }
        }

        int maxDailyMinutes = policy.getMaxDailyReportHours() != null
                ? policy.getMaxDailyReportHours().multiply(java.math.BigDecimal.valueOf(60)).intValue()
                : 960;
        if (totalMinutes > maxDailyMinutes) {
            throw ApiException.badRequest("Total daily working time (" + (totalMinutes / 60) + "h " + (totalMinutes % 60)
                    + "m) exceeds the configured daily limit of " + policy.getMaxDailyReportHours() + " hours");
        }

        report.setTotalMinutes(totalMinutes);
        if (req.isSubmit()) {
            report.setStatus(WorkReportStatus.SUBMITTED);
            report.setSubmittedAt(Instant.now());
            attendanceService.recalculateForEmployeeDate(companyId, me, report.getWorkDate());
        } else if (report.getStatus() == WorkReportStatus.REJECTED || report.getStatus() == WorkReportStatus.CORRECTION_REQUESTED) {
            report.setStatus(WorkReportStatus.DRAFT);
        }
        WfDailyWorkReport saved = reportRepository.save(report);
        return toReportDto(saved, savedEntries);
    }

    @Transactional(readOnly = true)
    public List<WorkReportDto> listMyReports(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership me = projectService.requireMembership(companyId, actor.getId());
        return toReportDtos(reportRepository.findAllByCompanyIdAndMembershipIdOrderByWorkDateDesc(companyId, me.getId()));
    }

    @Transactional(readOnly = true)
    public List<WorkReportDto> listReportsForReview(LocalDate from, LocalDate to) {
        return listReportsForReview(from, to, null, null, null, null);
    }

    @Transactional(readOnly = true)
    public List<WorkReportDto> listReportsForReview(
            LocalDate from,
            LocalDate to,
            UUID membershipId,
            UUID projectId,
            WorkReportStatus status,
            String durationType) {
        UUID companyId = TenantContext.requireCompanyId();
        List<WfDailyWorkReport> reports = (from != null && to != null)
                ? reportRepository.findAllByCompanyIdAndWorkDateBetweenOrderByWorkDateDesc(companyId, from, to)
                : reportRepository.findAllByCompanyIdOrderByWorkDateDesc(companyId);

        List<WorkReportDto> dtos = toReportDtos(reports);
        return dtos.stream()
                .filter(r -> from == null || (r.getWorkDate() != null && !r.getWorkDate().isBefore(from)))
                .filter(r -> to == null || (r.getWorkDate() != null && !r.getWorkDate().isAfter(to)))
                .filter(r -> membershipId == null || membershipId.equals(r.getMembershipId()))
                .filter(r -> status == null || status == r.getStatus())
                .filter(r -> projectId == null || (r.getEntries() != null && r.getEntries().stream().anyMatch(e -> projectId.equals(e.getProjectId()))))
                .filter(r -> {
                    if (durationType == null || durationType.isBlank()) return true;
                    int mins = r.getApprovedMinutes() > 0 ? r.getApprovedMinutes() : r.getTotalMinutes();
                    if ("FULL_DAY".equalsIgnoreCase(durationType)) return mins >= 360;
                    if ("HALF_DAY".equalsIgnoreCase(durationType)) return mins > 0 && mins < 360;
                    return true;
                })
                .toList();
    }

    private List<WorkReportDto> toReportDtos(List<WfDailyWorkReport> reports) {
        if (reports.isEmpty()) {
            return List.of();
        }
        List<UUID> reportIds = reports.stream().map(WfDailyWorkReport::getId).toList();
        Map<UUID, List<WfWorkReportEntry>> entriesByReport = entryRepository
                .findAllByReportIdInOrderByCreatedAtAsc(reportIds)
                .stream()
                .collect(Collectors.groupingBy(e -> e.getReport().getId()));
        return reports.stream()
                .map(r -> toReportDto(r, entriesByReport.getOrDefault(r.getId(), List.of())))
                .toList();
    }

    @Transactional
    public WorkReportDto reviewEntry(UUID entryId, ReviewEntryRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfWorkReportEntry entry = entryRepository.findByIdAndCompanyId(entryId, companyId)
                .orElseThrow(() -> ApiException.notFound("Work report entry not found"));
        WfDailyWorkReport report = entry.getReport();
        if (report.getStatus() == WorkReportStatus.FINALIZED) {
            throw ApiException.badRequest("Finalized work report cannot be modified directly");
        }
        boolean isSelf = report.getMembership() != null
                && report.getMembership().getUser() != null
                && report.getMembership().getUser().getId().equals(actor.getId());
        boolean canSelfApprove = actor.getAuthorities().stream()
                .anyMatch(a -> "workforce.reports.self_approve".equals(a.getAuthority())
                        || "company.users.manage".equals(a.getAuthority()));
        if (isSelf && !canSelfApprove) {
            throw ApiException.forbidden("You are not authorized to approve or review your own work report");
        }
        if ((req.getStatus() == WorkEntryStatus.REJECTED || req.getStatus() == WorkEntryStatus.CORRECTION_REQUESTED)
                && (req.getFeedback() == null || req.getFeedback().isBlank())) {
            throw ApiException.badRequest("Feedback / reason is required when rejecting or requesting correction");
        }
        User reviewer = userRepository.findById(actor.getId()).orElse(null);
        entry.setStatus(req.getStatus());
        entry.setFeedback(req.getFeedback());
        entry.setReviewedBy(reviewer);
        entry.setReviewedAt(Instant.now());
        entryRepository.save(entry);

        // Sync linked Task lifecycle status
        WfProjectTask linkedTask = entry.getTask();
        if (linkedTask != null) {
            linkedTask.setReviewedBy(reviewer);
            linkedTask.setReviewedAt(Instant.now());
            if (req.getStatus() == WorkEntryStatus.APPROVED) {
                if (entry.getProgressPercent() != null) {
                    int approvedPct = Math.min(100, Math.max(linkedTask.getProgressPercent(), entry.getProgressPercent()));
                    linkedTask.setProgressPercent(approvedPct);
                    linkedTask.setReportedProgressPercent(approvedPct);
                }
                linkedTask.setLastProgressAt(Instant.now());
                if (req.isMarkTaskCompleted() || linkedTask.getProgressPercent() >= 100) {
                    linkedTask.setStatus(ProjectTaskStatus.COMPLETED);
                    linkedTask.setProgressPercent(100);
                    linkedTask.setReportedProgressPercent(100);
                    linkedTask.setCompletedAt(Instant.now());
                } else {
                    linkedTask.setStatus(ProjectTaskStatus.APPROVED);
                }
                linkedTask.setFeedback(req.getFeedback());
            } else if (req.getStatus() == WorkEntryStatus.REJECTED || req.getStatus() == WorkEntryStatus.CORRECTION_REQUESTED) {
                linkedTask.setStatus(ProjectTaskStatus.REVISION_REQUIRED);
                linkedTask.setReportedProgressPercent(null);
                linkedTask.setLastProgressAt(Instant.now());
                linkedTask.setFeedback(req.getFeedback());
            }
            taskRepository.save(linkedTask);
        }

        List<WfWorkReportEntry> allEntries = entryRepository.findAllByReportIdOrderByCreatedAtAsc(report.getId());
        int approvedMinutes = allEntries.stream()
                .filter(e -> e.getStatus() == WorkEntryStatus.APPROVED)
                .mapToInt(WfWorkReportEntry::getDurationMinutes)
                .sum();
        report.setApprovedMinutes(approvedMinutes);
        report.setReviewedBy(reviewer);
        report.setReviewedAt(Instant.now());

        boolean anyPending = allEntries.stream().anyMatch(e -> e.getStatus() == WorkEntryStatus.PENDING);
        boolean anyCorrection = allEntries.stream().anyMatch(e -> e.getStatus() == WorkEntryStatus.CORRECTION_REQUESTED);
        boolean allRejected = !allEntries.isEmpty() && allEntries.stream().allMatch(e -> e.getStatus() == WorkEntryStatus.REJECTED);
        boolean anyApproved = allEntries.stream().anyMatch(e -> e.getStatus() == WorkEntryStatus.APPROVED);

        if (allRejected) {
            report.setStatus(WorkReportStatus.REJECTED);
            report.setManagerFeedback(req.getFeedback());
        } else if (!anyPending && anyCorrection) {
            report.setStatus(WorkReportStatus.CORRECTION_REQUESTED);
            report.setManagerFeedback(req.getFeedback());
        } else if (!anyPending && anyApproved) {
            report.setStatus(WorkReportStatus.APPROVED);
        } else {
            report.setStatus(WorkReportStatus.SUBMITTED);
        }
        WfDailyWorkReport saved = reportRepository.save(report);

        // Automatically recalculate attendance from approved hours
        attendanceService.recalculateForEmployeeDate(companyId, report.getMembership(), report.getWorkDate());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_WORK_ENTRY_" + req.getStatus().name(), "WF_DAILY_WORK_REPORT", report.getId().toString(),
                "Entry reviewed -> " + req.getStatus() + ", approvedMinutes=" + approvedMinutes, null);
        return toReportDto(saved, allEntries);
    }

    @Transactional
    public WorkReportDto amendApprovedReport(UUID reportId, AmendReportRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfDailyWorkReport report = reportRepository.findByIdAndCompanyId(reportId, companyId)
                .orElseThrow(() -> ApiException.notFound("Work report not found"));
        int prev = report.getApprovedMinutes();
        User user = userRepository.findById(actor.getId()).orElse(null);

        report.setApprovedMinutes(req.getNewApprovedMinutes());
        report.setAmendmentCount(report.getAmendmentCount() + 1);
        report.setManagerFeedback(req.getReason().trim());
        WfDailyWorkReport saved = reportRepository.save(report);

        amendmentRepository.save(WfWorkReportAmendment.builder()
                .company(saved.getCompany())
                .report(saved)
                .previousApprovedMinutes(prev)
                .newApprovedMinutes(req.getNewApprovedMinutes())
                .reason(req.getReason().trim())
                .amendedBy(user)
                .amendedAt(Instant.now())
                .build());

        attendanceService.recalculateForEmployeeDate(companyId, saved.getMembership(), saved.getWorkDate());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_REPORT_AMENDED", "WF_DAILY_WORK_REPORT", reportId.toString(),
                "Amended approved minutes " + prev + " -> " + req.getNewApprovedMinutes() + ": " + req.getReason(), null);
        return toReportDto(saved, entryRepository.findAllByReportIdOrderByCreatedAtAsc(reportId));
    }

    private WorkReportDto toReportDto(WfDailyWorkReport r, List<WfWorkReportEntry> entries) {
        return WorkReportDto.builder()
                .id(r.getId())
                .membershipId(r.getMembership().getId())
                .employeeName(r.getMembership().getUser().getFullName())
                .employeeId(r.getMembership().getEmployeeId())
                .workDate(r.getWorkDate())
                .status(r.getStatus())
                .totalMinutes(r.getTotalMinutes())
                .approvedMinutes(r.getApprovedMinutes())
                .submittedAt(r.getSubmittedAt())
                .reviewedByName(r.getReviewedBy() != null ? r.getReviewedBy().getFullName() : null)
                .reviewedAt(r.getReviewedAt())
                .managerFeedback(r.getManagerFeedback())
                .amendmentCount(r.getAmendmentCount())
                .entries(entries.stream().map(this::toEntryDto).toList())
                .build();
    }

    private WorkReportEntryDto toEntryDto(WfWorkReportEntry e) {
        return WorkReportEntryDto.builder()
                .id(e.getId())
                .projectId(e.getProject() != null ? e.getProject().getId() : null)
                .projectName(e.getProject() != null ? e.getProject().getName() : null)
                .taskId(e.getTask() != null ? e.getTask().getId() : null)
                .taskTitle(e.getTask() != null ? e.getTask().getTitle() : null)
                .activityType(e.getActivityType())
                .description(e.getDescription())
                .durationMinutes(e.getDurationMinutes())
                .progressPercent(e.getProgressPercent())
                .deliverableNotes(e.getDeliverableNotes())
                .attachmentUrl(e.getAttachmentUrl())
                .remarks(e.getRemarks())
                .pendingWork(e.getPendingWork())
                .challenges(e.getChallenges())
                .workDate(e.getReport() != null ? e.getReport().getWorkDate() : null)
                .employeeName(e.getReport() != null && e.getReport().getMembership() != null
                        ? e.getReport().getMembership().getUser().getFullName() : null)
                .approverUserId(e.getApproverUser() != null ? e.getApproverUser().getId() : null)
                .approverName(e.getApproverUser() != null ? e.getApproverUser().getFullName() : null)
                .status(e.getStatus())
                .feedback(e.getFeedback())
                .reviewedByName(e.getReviewedBy() != null ? e.getReviewedBy().getFullName() : null)
                .reviewedAt(e.getReviewedAt())
                .build();
    }
}
