package com.enterprise.platform.workforce;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.common.PageResponse;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.HiringService;
import com.enterprise.platform.modulemanagement.RequiresModule;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.workforce.dto.WorkforceDtos.*;
import com.enterprise.platform.workforce.model.WorkforceEnums.AttendanceSource;
import com.enterprise.platform.workforce.model.WorkforceEnums.AttendanceStatus;
import com.enterprise.platform.workforce.model.WorkforceEnums.MilestoneStatus;
import com.enterprise.platform.workforce.model.WorkforceEnums.ProjectTaskStatus;
import com.enterprise.platform.workforce.model.WorkforceEnums.WorkPriority;
import com.enterprise.platform.workforce.model.WorkforceEnums.WorkReportStatus;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.enterprise.platform.workforce.payroll.SalaryFormulaEngine;
import com.enterprise.platform.workforce.service.WorkforceAttendanceService;
import com.enterprise.platform.workforce.service.WorkforcePayrollService;
import com.enterprise.platform.workforce.service.WorkforceProjectService;
import com.enterprise.platform.workforce.service.WorkforceReportService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.Map;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/workforce")
@RequiredArgsConstructor
@RequiresModule("WORKFORCE")
@Tag(name = "Workforce Management", description = "Projects, Daily Work Reports, Attendance, Payroll, and Self-Service")
public class WorkforceController {

    private final WorkforceProjectService projectService;
    private final WorkforceReportService reportService;
    private final WorkforceAttendanceService attendanceService;
    private final WorkforcePayrollService payrollService;
    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    // ---------------------------------------------------------------------
    // Employees Lookup
    // ---------------------------------------------------------------------
    @GetMapping("/employees")
    @PreAuthorize("hasAnyAuthority('workforce.projects.view','workforce.projects.manage','workforce.attendance.view','workforce.payroll.view')")
    public ResponseEntity<ApiResponse<List<EmployeeOptionDto>>> listEmployees() {
        return ResponseEntity.ok(ApiResponse.ok(projectService.listEmployees()));
    }

    // ---------------------------------------------------------------------
    // Projects, Members, Tasks & Milestones
    // ---------------------------------------------------------------------
    @GetMapping("/projects")
    @PreAuthorize("hasAnyAuthority('workforce.projects.view','workforce.projects.manage')")
    public ResponseEntity<ApiResponse<List<ProjectDto>>> listProjects(
            @RequestParam(defaultValue = "false") boolean includeArchived) {
        return ResponseEntity.ok(ApiResponse.ok(projectService.listProjects(includeArchived)));
    }

    @GetMapping("/projects/{projectId}")
    @PreAuthorize("hasAnyAuthority('workforce.projects.view','workforce.projects.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<ProjectDto>> getProject(
            @PathVariable UUID projectId, @AuthenticationPrincipal UserPrincipal principal) {
        boolean canViewAll = hasAuth(principal, "workforce.projects.view") || hasAuth(principal, "workforce.projects.manage");
        return ResponseEntity.ok(ApiResponse.ok(projectService.getProject(projectId, principal, canViewAll)));
    }

    @PostMapping("/projects")
    @PreAuthorize("hasAuthority('workforce.projects.manage')")
    public ResponseEntity<ApiResponse<ProjectDto>> createProject(
            @Valid @RequestBody SaveProjectRequest req, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Project created", projectService.createProject(req, principal)));
    }

    @PutMapping("/projects/{projectId}")
    @PreAuthorize("hasAuthority('workforce.projects.manage')")
    public ResponseEntity<ApiResponse<ProjectDto>> updateProject(
            @PathVariable UUID projectId, @Valid @RequestBody SaveProjectRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Project updated", projectService.updateProject(projectId, req, principal)));
    }

    @PostMapping("/projects/{projectId}/members")
    @PreAuthorize("hasAuthority('workforce.projects.manage')")
    public ResponseEntity<ApiResponse<ProjectMemberDto>> assignMember(
            @PathVariable UUID projectId, @Valid @RequestBody AssignMemberRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Employee assigned", projectService.assignMember(projectId, req, principal)));
    }

    @DeleteMapping("/projects/{projectId}/members/{membershipId}")
    @PreAuthorize("hasAuthority('workforce.projects.manage')")
    public ResponseEntity<ApiResponse<Void>> removeMember(
            @PathVariable UUID projectId, @PathVariable UUID membershipId,
            @AuthenticationPrincipal UserPrincipal principal) {
        projectService.removeMember(projectId, membershipId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Employee removed", null));
    }

    @PostMapping("/projects/{projectId}/tasks")
    @PreAuthorize("hasAuthority('workforce.projects.manage')")
    public ResponseEntity<ApiResponse<ProjectTaskDto>> createTask(
            @PathVariable UUID projectId, @Valid @RequestBody SaveProjectTaskRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Task created", projectService.createTask(projectId, req, principal)));
    }

    @PutMapping("/tasks/{taskId}")
    @PreAuthorize("hasAnyAuthority('workforce.projects.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<ProjectTaskDto>> updateTask(
            @PathVariable UUID taskId, @RequestBody SaveProjectTaskRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        boolean canManage = hasAuth(principal, "workforce.projects.manage");
        return ResponseEntity.ok(ApiResponse.ok("Task updated", projectService.updateTask(taskId, req, principal, canManage)));
    }

    @DeleteMapping("/tasks/{taskId}")
    @PreAuthorize("hasAuthority('workforce.projects.manage')")
    public ResponseEntity<ApiResponse<Void>> deleteTask(
            @PathVariable UUID taskId,
            @AuthenticationPrincipal UserPrincipal principal) {
        projectService.deleteTask(taskId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Task deleted", null));
    }

    @GetMapping("/independent-tasks")
    @PreAuthorize("hasAnyAuthority('workforce.projects.view','workforce.projects.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<List<ProjectTaskDto>>> listIndependentTasks(
            @RequestParam(required = false) UUID assigneeMembershipId,
            @RequestParam(required = false) WorkPriority priority,
            @RequestParam(required = false) ProjectTaskStatus status,
            @AuthenticationPrincipal UserPrincipal principal) {
        boolean canViewAll = hasAuth(principal, "workforce.projects.view") || hasAuth(principal, "workforce.projects.manage");
        return ResponseEntity.ok(ApiResponse.ok(
                projectService.listIndependentTasks(assigneeMembershipId, priority, status, principal, canViewAll)));
    }

    @PostMapping(value = "/independent-tasks", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasAuthority('workforce.projects.manage')")
    public ResponseEntity<ApiResponse<List<ProjectTaskDto>>> createIndependentTasksJson(
            @Valid @RequestBody SaveProjectTaskRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Independent task created", projectService.createIndependentTasks(req, null, principal)));
    }

    @PostMapping(value = "/independent-tasks", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('workforce.projects.manage')")
    public ResponseEntity<ApiResponse<List<ProjectTaskDto>>> createIndependentTasksMultipart(
            @RequestPart("data") String dataJson,
            @RequestPart(value = "attachment", required = false) MultipartFile attachment,
            @AuthenticationPrincipal UserPrincipal principal) {
        SaveProjectTaskRequest req;
        try {
            req = objectMapper.readValue(dataJson, SaveProjectTaskRequest.class);
        } catch (Exception e) {
            throw ApiException.badRequest("Invalid task payload");
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Independent task created", projectService.createIndependentTasks(req, attachment, principal)));
    }

    @GetMapping("/tasks/overview")
    @PreAuthorize("hasAnyAuthority('workforce.projects.view','workforce.projects.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<TaskOverviewDto>> getTaskOverview(
            @AuthenticationPrincipal UserPrincipal principal) {
        boolean canManage = hasAuth(principal, "workforce.projects.manage") || hasAuth(principal, "workforce.projects.view");
        return ResponseEntity.ok(ApiResponse.ok(projectService.getTaskOverview(principal, canManage)));
    }

    @GetMapping("/tasks/{taskId}/reports")
    @PreAuthorize("hasAnyAuthority('workforce.projects.view','workforce.projects.manage','workforce.reports.review','workforce.self.access')")
    public ResponseEntity<ApiResponse<List<WorkReportEntryDto>>> listTaskReports(
            @PathVariable UUID taskId,
            @AuthenticationPrincipal UserPrincipal principal) {
        boolean canManage = hasAuth(principal, "workforce.projects.manage") || hasAuth(principal, "workforce.reports.review") || hasAuth(principal, "workforce.projects.view");
        return ResponseEntity.ok(ApiResponse.ok(projectService.listTaskReports(taskId, principal, canManage)));
    }

    @GetMapping("/tasks/{taskId}/attachment")
    @PreAuthorize("hasAnyAuthority('workforce.projects.view','workforce.projects.manage','workforce.self.access')")
    public ResponseEntity<byte[]> downloadTaskAttachment(@PathVariable UUID taskId) {
        HiringService.ResumeFilePayload payload = projectService.downloadTaskAttachment(taskId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @GetMapping("/projects/{projectId}/documents")
    @PreAuthorize("hasAnyAuthority('workforce.projects.view','workforce.projects.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<List<ProjectDocumentDto>>> listProjectDocuments(@PathVariable UUID projectId) {
        return ResponseEntity.ok(ApiResponse.ok(projectService.listProjectDocuments(projectId)));
    }

    @PostMapping(value = "/projects/{projectId}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('workforce.projects.manage')")
    public ResponseEntity<ApiResponse<ProjectDocumentDto>> uploadProjectDocument(
            @PathVariable UUID projectId,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Document uploaded", projectService.uploadProjectDocument(projectId, file, principal)));
    }

    @GetMapping("/project-documents/{docId}/download")
    @PreAuthorize("hasAnyAuthority('workforce.projects.view','workforce.projects.manage','workforce.self.access')")
    public ResponseEntity<byte[]> downloadProjectDocument(@PathVariable UUID docId) {
        HiringService.ResumeFilePayload payload = projectService.downloadProjectDocument(docId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @DeleteMapping("/project-documents/{docId}")
    @PreAuthorize("hasAuthority('workforce.projects.manage')")
    public ResponseEntity<ApiResponse<Void>> deleteProjectDocument(
            @PathVariable UUID docId,
            @AuthenticationPrincipal UserPrincipal principal) {
        projectService.deleteProjectDocument(docId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Document deleted", null));
    }

    @GetMapping("/projects/{projectId}/activities")
    @PreAuthorize("hasAnyAuthority('workforce.projects.view','workforce.projects.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<List<ProjectActivityDto>>> listProjectActivities(@PathVariable UUID projectId) {
        return ResponseEntity.ok(ApiResponse.ok(projectService.listProjectActivities(projectId)));
    }

    @PostMapping("/projects/{projectId}/milestones")
    @PreAuthorize("hasAuthority('workforce.projects.manage')")
    public ResponseEntity<ApiResponse<MilestoneDto>> createMilestone(
            @PathVariable UUID projectId, @Valid @RequestBody SaveMilestoneRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Milestone created", projectService.saveMilestone(projectId, req, principal)));
    }

    @PutMapping("/milestones/{milestoneId}")
    @PreAuthorize("hasAuthority('workforce.projects.manage')")
    public ResponseEntity<ApiResponse<MilestoneDto>> updateMilestone(
            @PathVariable UUID milestoneId, @RequestBody SaveMilestoneRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Milestone updated", projectService.updateMilestone(milestoneId, req, principal)));
    }

    @PatchMapping("/milestones/{milestoneId}/status")
    @PreAuthorize("hasAnyAuthority('workforce.projects.manage','workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<MilestoneDto>> updateMilestoneStatus(
            @PathVariable UUID milestoneId, @RequestParam MilestoneStatus status,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Milestone updated", projectService.approveMilestone(milestoneId, status, principal)));
    }

    // ---------------------------------------------------------------------
    // Daily Work Reports & Approvals
    // ---------------------------------------------------------------------
    @GetMapping("/reports")
    @PreAuthorize("hasAnyAuthority('workforce.reports.review','workforce.attendance.view')")
    public ResponseEntity<ApiResponse<List<WorkReportDto>>> listReportsForReview(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID membershipId,
            @RequestParam(required = false) UUID projectId,
            @RequestParam(required = false) WorkReportStatus status,
            @RequestParam(required = false) String durationType) {
        return ResponseEntity.ok(ApiResponse.ok(reportService.listReportsForReview(from, to, membershipId, projectId, status, durationType)));
    }

    @PostMapping("/reports/entries/{entryId}/review")
    @PreAuthorize("hasAuthority('workforce.reports.review')")
    public ResponseEntity<ApiResponse<WorkReportDto>> reviewEntry(
            @PathVariable UUID entryId, @Valid @RequestBody ReviewEntryRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Entry reviewed", reportService.reviewEntry(entryId, req, principal)));
    }

    @PostMapping("/reports/{reportId}/amend")
    @PreAuthorize("hasAnyAuthority('workforce.reports.review','workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<WorkReportDto>> amendReport(
            @PathVariable UUID reportId, @Valid @RequestBody AmendReportRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Report amended", reportService.amendApprovedReport(reportId, req, principal)));
    }

    // ---------------------------------------------------------------------
    // Attendance Management
    // ---------------------------------------------------------------------
    @GetMapping("/attendance/policy")
    @PreAuthorize("hasAnyAuthority('workforce.attendance.view','workforce.attendance.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<AttendancePolicyDto>> getPolicy() {
        return ResponseEntity.ok(ApiResponse.ok(attendanceService.getPolicyDto()));
    }

    @PutMapping("/attendance/policy")
    @PreAuthorize("hasAuthority('workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<AttendancePolicyDto>> updatePolicy(
            @RequestBody AttendancePolicyDto req, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Attendance policy updated", attendanceService.updatePolicy(req, principal)));
    }

    @GetMapping("/attendance/holidays")
    @PreAuthorize("hasAnyAuthority('workforce.attendance.view','workforce.attendance.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<List<HolidayDto>>> listHolidays(@RequestParam(required = false) Integer year) {
        return ResponseEntity.ok(ApiResponse.ok(attendanceService.listHolidays(year)));
    }

    @PostMapping("/attendance/holidays")
    @PreAuthorize("hasAuthority('workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<HolidayDto>> saveHoliday(@Valid @RequestBody SaveHolidayRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Holiday saved", attendanceService.saveHoliday(req)));
    }

    @PostMapping("/attendance/holidays/{holidayId}/cancel")
    @PreAuthorize("hasAuthority('workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<HolidayDto>> cancelHoliday(@PathVariable UUID holidayId) {
        return ResponseEntity.ok(ApiResponse.ok("Holiday cancelled", attendanceService.cancelHoliday(holidayId)));
    }

    @DeleteMapping("/attendance/holidays/{holidayId}")
    @PreAuthorize("hasAuthority('workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<Void>> deleteHoliday(@PathVariable UUID holidayId) {
        attendanceService.deleteHoliday(holidayId);
        return ResponseEntity.ok(ApiResponse.ok("Holiday deleted", null));
    }

    @GetMapping("/attendance/leaves")
    @PreAuthorize("hasAnyAuthority('workforce.attendance.view','workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<List<LeaveDto>>> listLeaves() {
        return ResponseEntity.ok(ApiResponse.ok(attendanceService.listLeaves()));
    }

    @PostMapping("/attendance/leaves")
    @PreAuthorize("hasAuthority('workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<LeaveDto>> saveLeave(
            @Valid @RequestBody SaveLeaveRequest req, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Leave recorded", attendanceService.saveLeave(req, principal)));
    }

    @GetMapping("/attendance/leaves/me")
    @PreAuthorize("hasAnyAuthority('workforce.self.access','workforce.attendance.view','workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<List<LeaveDto>>> listMyLeaves(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(attendanceService.listMyLeaves(principal)));
    }

    @GetMapping("/attendance/leave-policies")
    @PreAuthorize("hasAnyAuthority('workforce.attendance.view','workforce.attendance.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<List<LeavePolicyDto>>> listLeavePolicies() {
        return ResponseEntity.ok(ApiResponse.ok(attendanceService.listLeavePolicies()));
    }

    @PutMapping("/attendance/leave-policies")
    @PreAuthorize("hasAuthority('workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<List<LeavePolicyDto>>> saveLeavePolicies(
            @Valid @RequestBody SaveLeavePoliciesRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Leave policies updated", attendanceService.saveLeavePolicies(req, principal)));
    }

    @PostMapping("/attendance/leave-policies/sync-credits")
    @PreAuthorize("hasAuthority('workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> syncLeaveCredits(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate asOfDate) {
        int created = attendanceService.syncCompanyLeaveCredits(asOfDate);
        return ResponseEntity.ok(ApiResponse.ok("Leave credits synchronized", Map.of("creditsCreated", created)));
    }

    @PostMapping("/attendance/leaves/{leaveId}/hr-cancel")
    @PreAuthorize("hasAuthority('workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<LeaveDto>> cancelLeaveByHr(
            @PathVariable UUID leaveId,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Leave request cancelled", attendanceService.cancelLeaveByHr(leaveId, principal)));
    }

    @GetMapping("/attendance/leaves/balances")
    @PreAuthorize("hasAnyAuthority('workforce.self.access','workforce.attendance.view','workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<List<LeaveBalanceDto>>> getMyLeaveBalances(
            @RequestParam(required = false) Integer year,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(attendanceService.getMyLeaveBalances(principal, year)));
    }

    @PostMapping("/attendance/leaves/apply")
    @PreAuthorize("hasAnyAuthority('workforce.self.access','workforce.attendance.view','workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<LeaveDto>> applyLeave(
            @Valid @RequestBody ApplyLeaveRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Leave application submitted", attendanceService.applyLeave(req, principal)));
    }

    @PostMapping("/attendance/leaves/{leaveId}/cancel")
    @PreAuthorize("hasAnyAuthority('workforce.self.access','workforce.attendance.view','workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<LeaveDto>> cancelMyLeave(
            @PathVariable UUID leaveId,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Leave request cancelled", attendanceService.cancelMyLeave(leaveId, principal)));
    }

    @PostMapping("/attendance/leaves/{leaveId}/review")
    @PreAuthorize("hasAuthority('workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<LeaveDto>> reviewLeave(
            @PathVariable UUID leaveId,
            @Valid @RequestBody ReviewLeaveRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Leave application reviewed", attendanceService.reviewLeave(leaveId, req, principal)));
    }

    @GetMapping("/attendance")
    @PreAuthorize("hasAnyAuthority('workforce.attendance.view','workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<List<AttendanceRecordDto>>> listAttendance(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID membershipId) {
        return ResponseEntity.ok(ApiResponse.ok(attendanceService.listAttendance(from, to, membershipId)));
    }

    @GetMapping("/attendance/search")
    @PreAuthorize("hasAnyAuthority('workforce.attendance.view','workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<PageResponse<AttendanceRecordDto>>> searchAttendance(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) List<UUID> membershipIds,
            @RequestParam(required = false) List<AttendanceStatus> statuses,
            @RequestParam(required = false) AttendanceSource source,
            @RequestParam(required = false) java.math.BigDecimal minHours,
            @RequestParam(required = false) java.math.BigDecimal maxHours,
            @RequestParam(required = false) java.math.BigDecimal payableDay,
            @RequestParam(defaultValue = "date") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.ok(attendanceService.searchAttendance(
                from, to, date, membershipIds, statuses, source, minHours, maxHours, payableDay, sortBy, sortDir, page, size)));
    }

    @GetMapping("/attendance/summary")
    @PreAuthorize("hasAnyAuthority('workforce.attendance.view','workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<AttendanceSummaryDto>> summarizeAttendance(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID membershipId) {
        return ResponseEntity.ok(ApiResponse.ok(attendanceService.summarize(from, to, membershipId)));
    }

    @PostMapping("/attendance/{attendanceId}/correct")
    @PreAuthorize("hasAuthority('workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<AttendanceRecordDto>> correctAttendance(
            @PathVariable UUID attendanceId, @Valid @RequestBody CorrectAttendanceRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Attendance corrected", attendanceService.manualCorrect(attendanceId, req, principal)));
    }

    @GetMapping("/attendance/{attendanceId}/corrections")
    @PreAuthorize("hasAnyAuthority('workforce.attendance.view', 'workforce.attendance.manage')")
    public ResponseEntity<ApiResponse<List<AttendanceCorrectionDto>>> listAttendanceCorrections(@PathVariable UUID attendanceId) {
        return ResponseEntity.ok(ApiResponse.ok(attendanceService.listCorrections(attendanceId)));
    }

    @GetMapping("/attendance/export")
    @PreAuthorize("hasAnyAuthority('workforce.attendance.view','workforce.attendance.manage')")
    public ResponseEntity<byte[]> exportAttendance(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        byte[] csv = attendanceService.exportCsv(from, to);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"attendance_" + from + "_to_" + to + ".csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }

    // ---------------------------------------------------------------------
    // Payroll, Compensation & Formula Builder
    // ---------------------------------------------------------------------
    @GetMapping("/payroll/variables")
    @PreAuthorize("hasAnyAuthority('workforce.payroll.view','workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<Set<String>>> listFormulaVariables() {
        return ResponseEntity.ok(ApiResponse.ok(SalaryFormulaEngine.ALLOWED_VARIABLES));
    }

    @PostMapping("/payroll/formula/preview")
    @PreAuthorize("hasAnyAuthority('workforce.payroll.view','workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<FormulaPreviewResponse>> previewFormula(@Valid @RequestBody FormulaPreviewRequest req) {
        return ResponseEntity.ok(ApiResponse.ok(payrollService.previewFormula(req)));
    }

    @GetMapping("/payroll/structures")
    @PreAuthorize("hasAnyAuthority('workforce.payroll.view','workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<List<SalaryStructureDto>>> listStructures() {
        return ResponseEntity.ok(ApiResponse.ok(payrollService.listStructures()));
    }

    @PostMapping("/payroll/structures")
    @PreAuthorize("hasAuthority('workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<SalaryStructureDto>> createStructure(
            @Valid @RequestBody SaveSalaryStructureRequest req, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Salary structure created", payrollService.createStructure(req, principal)));
    }

    @PutMapping("/payroll/structures/{structureId}")
    @PreAuthorize("hasAuthority('workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<SalaryStructureDto>> updateStructure(
            @PathVariable UUID structureId, @Valid @RequestBody SaveSalaryStructureRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Salary structure updated", payrollService.updateStructure(structureId, req, principal)));
    }

    @GetMapping("/payroll/compensations")
    @PreAuthorize("hasAnyAuthority('workforce.payroll.view','workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<List<CompensationDto>>> listCompensations() {
        return ResponseEntity.ok(ApiResponse.ok(payrollService.listCompensations()));
    }

    @PostMapping("/payroll/compensations")
    @PreAuthorize("hasAuthority('workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<CompensationDto>> saveCompensation(
            @Valid @RequestBody SaveCompensationRequest req, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Compensation assigned", payrollService.saveCompensation(req, principal)));
    }

    @GetMapping("/payroll/compensations/{membershipId}/profile")
    @PreAuthorize("hasAnyAuthority('workforce.payroll.view','workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<EmployeeCompensationProfileDto>> getEmployeeCompensationProfile(
            @PathVariable UUID membershipId) {
        return ResponseEntity.ok(ApiResponse.ok(payrollService.getEmployeeCompensationProfile(membershipId)));
    }

    @GetMapping("/payroll/working-days-preview")
    @PreAuthorize("hasAnyAuthority('workforce.payroll.view','workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<WorkingDaysPreviewDto>> previewWorkingDays(
            @RequestParam LocalDate startDate,
            @RequestParam LocalDate endDate) {
        return ResponseEntity.ok(ApiResponse.ok(payrollService.previewWorkingDays(startDate, endDate)));
    }

    @GetMapping("/payroll/periods")
    @PreAuthorize("hasAnyAuthority('workforce.payroll.view','workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<List<PayrollPeriodDto>>> listPeriods() {
        return ResponseEntity.ok(ApiResponse.ok(payrollService.listPeriods()));
    }

    @PostMapping("/payroll/periods")
    @PreAuthorize("hasAuthority('workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<PayrollPeriodDto>> createPeriod(
            @Valid @RequestBody CreatePayrollPeriodRequest req, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Payroll period created", payrollService.createPeriod(req, principal)));
    }

    @PostMapping("/payroll/periods/{periodId}/process")
    @PreAuthorize("hasAuthority('workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<List<PayrollRecordDto>>> processPeriod(
            @PathVariable UUID periodId, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Payroll processed", payrollService.processPeriod(periodId, principal)));
    }

    @GetMapping("/payroll/periods/{periodId}/records")
    @PreAuthorize("hasAnyAuthority('workforce.payroll.view','workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<List<PayrollRecordDto>>> listPeriodRecords(@PathVariable UUID periodId) {
        return ResponseEntity.ok(ApiResponse.ok(payrollService.listPeriodRecords(periodId)));
    }

    @PostMapping("/payroll/periods/{periodId}/finalize")
    @PreAuthorize("hasAuthority('workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<PayrollRecordDto>> finalizePeriod(
            @PathVariable UUID periodId, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Payroll period finalized", payrollService.finalizePeriod(periodId, principal)));
    }

    @PostMapping("/payroll/records/{recordId}/finalize")
    @PreAuthorize("hasAuthority('workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<PayrollRecordDto>> finalizeRecord(
            @PathVariable UUID recordId, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Payroll record finalized", payrollService.finalizeRecord(recordId, principal)));
    }

    @PostMapping("/payroll/records/{recordId}/approve")
    @PreAuthorize("hasAuthority('workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<PayrollRecordDto>> approveRecord(
            @PathVariable UUID recordId, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Payroll record approved", payrollService.approveRecord(recordId, principal)));
    }

    @PostMapping("/payroll/records/{recordId}/pay")
    @PreAuthorize("hasAuthority('workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<PayrollRecordDto>> markRecordPaid(
            @PathVariable UUID recordId,
            @RequestBody(required = false) java.util.Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        String ref = body != null ? body.get("paymentReference") : null;
        return ResponseEntity.ok(ApiResponse.ok("Payment recorded", payrollService.markRecordPaid(recordId, ref, principal)));
    }

    @PostMapping("/payroll/records/{recordId}/hold")
    @PreAuthorize("hasAuthority('workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<PayrollRecordDto>> holdRecord(
            @PathVariable UUID recordId, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Payroll record placed on hold", payrollService.holdRecord(recordId, principal)));
    }

    @PostMapping("/payroll/records/{recordId}/adjustments")
    @PreAuthorize("hasAuthority('workforce.payroll.manage')")
    public ResponseEntity<ApiResponse<PayrollRecordDto>> addAdjustment(
            @PathVariable UUID recordId, @Valid @RequestBody AddAdjustmentRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Adjustment recorded", payrollService.addAdjustment(recordId, req, principal)));
    }

    @GetMapping("/payroll/records/{recordId}/payslip")
    @PreAuthorize("hasAnyAuthority('workforce.payroll.view','workforce.payroll.manage','workforce.self.access')")
    public ResponseEntity<byte[]> downloadPayslip(
            @PathVariable UUID recordId, @AuthenticationPrincipal UserPrincipal principal) {
        boolean canViewAll = hasAuth(principal, "workforce.payroll.view") || hasAuth(principal, "workforce.payroll.manage");
        byte[] bytes = payrollService.generatePayslipText(recordId, principal, canViewAll);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"payslip_" + recordId + ".txt\"")
                .contentType(MediaType.TEXT_PLAIN)
                .body(bytes);
    }

    // ---------------------------------------------------------------------
    // Employee Self-Service Endpoints
    // ---------------------------------------------------------------------
    @GetMapping("/me/dashboard")
    @PreAuthorize("hasAuthority('workforce.self.access')")
    public ResponseEntity<ApiResponse<EmployeeSelfDashboardDto>> myDashboard(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(payrollService.getMyDashboard(principal)));
    }

    @GetMapping("/me/projects")
    @PreAuthorize("hasAuthority('workforce.self.access')")
    public ResponseEntity<ApiResponse<List<ProjectDto>>> myProjects(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(projectService.listMyProjects(principal)));
    }

    @GetMapping("/me/tasks")
    @PreAuthorize("hasAuthority('workforce.self.access')")
    public ResponseEntity<ApiResponse<List<ProjectTaskDto>>> myTasks(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(projectService.listMyTasks(principal)));
    }

    @GetMapping("/me/reports")
    @PreAuthorize("hasAuthority('workforce.self.access')")
    public ResponseEntity<ApiResponse<List<WorkReportDto>>> myReports(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(reportService.listMyReports(principal)));
    }

    @PostMapping("/me/reports")
    @PreAuthorize("hasAuthority('workforce.self.access')")
    public ResponseEntity<ApiResponse<WorkReportDto>> saveMyReport(
            @Valid @RequestBody SaveWorkReportRequest req, @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                req.isSubmit() ? "Work report submitted" : "Draft saved",
                reportService.saveMyReport(req, principal)));
    }

    @GetMapping("/me/attendance")
    @PreAuthorize("hasAuthority('workforce.self.access')")
    public ResponseEntity<ApiResponse<List<AttendanceRecordDto>>> myAttendance(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @AuthenticationPrincipal UserPrincipal principal) {
        var me = projectService.requireMembership(com.enterprise.platform.tenant.TenantContext.requireCompanyId(), principal.getId());
        return ResponseEntity.ok(ApiResponse.ok(attendanceService.listAttendance(from, to, me.getId())));
    }

    @GetMapping("/me/payroll")
    @PreAuthorize("hasAuthority('workforce.self.access')")
    public ResponseEntity<ApiResponse<List<PayrollRecordDto>>> myPayroll(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(payrollService.listMyPayroll(principal)));
    }

    private boolean hasAuth(UserPrincipal p, String authority) {
        return p != null && p.getAuthorities().stream().anyMatch(a -> authority.equals(a.getAuthority()));
    }
}
