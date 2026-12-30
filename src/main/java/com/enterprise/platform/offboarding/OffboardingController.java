package com.enterprise.platform.offboarding;

import com.enterprise.platform.assets.model.AssetEnums.AssetCondition;
import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.hiring.HiringService;
import com.enterprise.platform.modulemanagement.RequiresModule;
import com.enterprise.platform.offboarding.dto.OffboardingDtos.*;
import com.enterprise.platform.offboarding.model.OffboardingEnums.AssetClearanceStatus;
import com.enterprise.platform.offboarding.model.OffboardingEnums.AssetReturnStatus;
import com.enterprise.platform.offboarding.model.OffboardingEnums.ExitDocumentType;
import com.enterprise.platform.offboarding.model.OffboardingEnums.ExitType;
import com.enterprise.platform.offboarding.model.OffboardingEnums.OffboardingStatus;
import com.enterprise.platform.offboarding.model.OffboardingEnums.ResignationStatus;
import com.enterprise.platform.offboarding.service.OffboardingService;
import com.enterprise.platform.offboarding.service.ResignationService;
import com.enterprise.platform.security.UserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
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

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/offboarding")
@RequiredArgsConstructor
@RequiresModule("OFFBOARDING")
@Tag(name = "Employee Off-Boarding", description = "Employee exit management, configurable clearance checklists, asset return tracking, and final clearance")
public class OffboardingController {

    private final OffboardingService offboardingService;
    private final ResignationService resignationService;
    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    @GetMapping("/employees/eligible")
    @PreAuthorize("hasAnyAuthority('offboarding.cases.manage','offboarding.cases.view')")
    public ResponseEntity<ApiResponse<List<EmployeePrefillDto>>> listEligibleEmployees() {
        return ResponseEntity.ok(ApiResponse.ok(offboardingService.listEligibleEmployees()));
    }

    @GetMapping("/dashboard")
    @PreAuthorize("hasAnyAuthority('offboarding.dashboard.view','offboarding.cases.view','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingDashboardDto>> getDashboard() {
        return ResponseEntity.ok(ApiResponse.ok(offboardingService.getDashboard()));
    }

    @GetMapping("/cases")
    @PreAuthorize("hasAnyAuthority('offboarding.cases.view','offboarding.cases.manage','offboarding.dashboard.view')")
    public ResponseEntity<ApiResponse<List<OffboardingCaseDto>>> listCases(
            @RequestParam(required = false) String department,
            @RequestParam(required = false) UUID membershipId,
            @RequestParam(required = false) ExitType exitType,
            @RequestParam(required = false) OffboardingStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.ok(
                offboardingService.listCases(department, membershipId, exitType, status, from, to)));
    }

    @PostMapping("/cases")
    @PreAuthorize("hasAuthority('offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingCaseDto>> initiate(
            @Valid @RequestBody InitiateOffboardingRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Off-boarding initiated", offboardingService.initiateOffboarding(req, principal)));
    }

    @GetMapping("/cases/{caseId}")
    @PreAuthorize("hasAnyAuthority('offboarding.cases.view','offboarding.cases.manage','offboarding.tasks.view')")
    public ResponseEntity<ApiResponse<OffboardingCaseDto>> getCase(@PathVariable UUID caseId) {
        return ResponseEntity.ok(ApiResponse.ok(offboardingService.getCase(caseId)));
    }

    @PutMapping("/cases/{caseId}")
    @PreAuthorize("hasAuthority('offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingCaseDto>> updateCase(
            @PathVariable UUID caseId,
            @RequestBody UpdateOffboardingCaseRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Off-boarding updated", offboardingService.updateCase(caseId, req, principal)));
    }

    @PostMapping("/cases/{caseId}/complete")
    @PreAuthorize("hasAuthority('offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingCaseDto>> completeCase(
            @PathVariable UUID caseId,
            @RequestBody(required = false) CompleteOffboardingRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Off-boarding completed", offboardingService.completeOffboarding(caseId, req, principal)));
    }

    @PostMapping("/cases/{caseId}/cancel")
    @PreAuthorize("hasAuthority('offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingCaseDto>> cancelCase(
            @PathVariable UUID caseId,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Off-boarding cancelled", offboardingService.cancelOffboarding(caseId, principal)));
    }

    @GetMapping("/me")
    @PreAuthorize("hasAnyAuthority('offboarding.self.view','offboarding.cases.view','workforce.self.access','onboarding.self.view')")
    public ResponseEntity<ApiResponse<OffboardingCaseDto>> getMyOffboarding(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(offboardingService.getMyOffboarding(principal)));
    }

    @GetMapping("/tasks/my")
    @PreAuthorize("hasAnyAuthority('offboarding.tasks.view','offboarding.tasks.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<List<OffboardingTaskDto>>> listMyAssignedTasks(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(offboardingService.listMyAssignedTasks(principal)));
    }

    @PostMapping("/cases/{caseId}/tasks")
    @PreAuthorize("hasAuthority('offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingTaskDto>> createCustomTask(
            @PathVariable UUID caseId,
            @Valid @RequestBody CreateOffboardingTaskRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Off-boarding task added", offboardingService.createCustomTask(caseId, req, principal)));
    }

    @PutMapping("/tasks/{taskId}")
    @PreAuthorize("hasAnyAuthority('offboarding.tasks.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingTaskDto>> updateTask(
            @PathVariable UUID taskId,
            @RequestBody UpdateOffboardingTaskRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        boolean canManageAll = principal != null && principal.getAuthorities().stream()
                .anyMatch(a -> "offboarding.cases.manage".equals(a.getAuthority()));
        return ResponseEntity.ok(ApiResponse.ok("Task updated", offboardingService.updateTask(taskId, req, principal, canManageAll)));
    }

    @PostMapping("/tasks/{taskId}/review")
    @PreAuthorize("hasAnyAuthority('offboarding.tasks.approve','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingTaskDto>> approveOrRejectTask(
            @PathVariable UUID taskId,
            @RequestBody ApproveOffboardingTaskRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                req.isApproved() ? "Task approved" : "Task rejected",
                offboardingService.approveOrRejectTask(taskId, req, principal)));
    }

    @PutMapping("/asset-returns/{assetReturnId}")
    @PreAuthorize("hasAnyAuthority('offboarding.assets.inspect','offboarding.assets.manage','offboarding.cases.manage','assets.manage')")
    public ResponseEntity<ApiResponse<OffboardingAssetReturnDto>> updateAssetReturn(
            @PathVariable UUID assetReturnId,
            @Valid @RequestBody UpdateAssetReturnRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Asset return updated", offboardingService.updateAssetReturn(assetReturnId, req, principal)));
    }

    @PostMapping(value = "/asset-returns/{assetReturnId}/inspect", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyAuthority('offboarding.assets.inspect','offboarding.assets.manage','offboarding.cases.manage','assets.manage')")
    public ResponseEntity<ApiResponse<OffboardingAssetReturnDto>> inspectAssetReturn(
            @PathVariable UUID assetReturnId,
            @RequestPart("data") String dataJson,
            @RequestPart(value = "evidence", required = false) MultipartFile evidence,
            @AuthenticationPrincipal UserPrincipal principal) throws Exception {
        UpdateAssetReturnRequest req = objectMapper.readValue(dataJson, UpdateAssetReturnRequest.class);
        return ResponseEntity.ok(ApiResponse.ok("Asset inspection recorded",
                offboardingService.processAssetReturn(assetReturnId, req, evidence, principal)));
    }

    @PostMapping(value = "/asset-returns/{assetReturnId}/submit-handover", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyAuthority('offboarding.self.view','offboarding.tasks.manage','offboarding.cases.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<OffboardingAssetReturnDto>> submitHandoverWithEvidence(
            @PathVariable UUID assetReturnId,
            @RequestPart(value = "notes", required = false) String notes,
            @RequestPart(value = "evidence", required = false) MultipartFile evidence,
            @AuthenticationPrincipal UserPrincipal principal) {
        SubmitEmployeeAssetHandoverRequest req = new SubmitEmployeeAssetHandoverRequest(notes);
        return ResponseEntity.ok(ApiResponse.ok("Asset handover submitted for inspection",
                offboardingService.submitEmployeeAssetHandover(assetReturnId, req, evidence, principal)));
    }

    @PostMapping(value = "/asset-returns/{assetReturnId}/submit-handover", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasAnyAuthority('offboarding.self.view','offboarding.tasks.manage','offboarding.cases.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<OffboardingAssetReturnDto>> submitHandoverJson(
            @PathVariable UUID assetReturnId,
            @RequestBody(required = false) SubmitEmployeeAssetHandoverRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Asset handover submitted for inspection",
                offboardingService.submitEmployeeAssetHandover(assetReturnId, req, null, principal)));
    }

    @GetMapping("/asset-returns/{assetReturnId}/evidence")
    @PreAuthorize("hasAnyAuthority('offboarding.cases.view','offboarding.cases.manage','offboarding.assets.inspect','offboarding.assets.manage','offboarding.self.view')")
    public ResponseEntity<byte[]> downloadEvidence(@PathVariable UUID assetReturnId) {
        HiringService.ResumeFilePayload payload = offboardingService.downloadAssetReturnEvidence(assetReturnId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.filename() + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @PostMapping("/asset-returns/{assetReturnId}/recovery")
    @PreAuthorize("hasAnyAuthority('offboarding.assets.inspect','offboarding.assets.manage','offboarding.recovery.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingAssetRecoveryDto>> createRecoveryCharge(
            @PathVariable UUID assetReturnId,
            @RequestParam(required = false) BigDecimal recoveryAmount,
            @RequestParam(required = false) String description,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Recovery charge created",
                        offboardingService.createRecoveryCharge(assetReturnId, recoveryAmount, description, principal)));
    }

    @PostMapping("/recoveries/{recoveryId}/approve")
    @PreAuthorize("hasAnyAuthority('offboarding.recovery.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingAssetRecoveryDto>> approveRecovery(
            @PathVariable UUID recoveryId,
            @Valid @RequestBody(required = false) ApproveRecoveryChargeRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Recovery amount approved",
                offboardingService.approveRecoveryCharge(recoveryId, req, principal)));
    }

    @PostMapping("/recoveries/{recoveryId}/settle")
    @PreAuthorize("hasAnyAuthority('offboarding.recovery.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingAssetRecoveryDto>> settleRecovery(
            @PathVariable UUID recoveryId,
            @Valid @RequestBody SettleRecoveryChargeRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Recovery charge settled",
                offboardingService.settleRecoveryCharge(recoveryId, req, principal)));
    }

    @PostMapping("/cases/{caseId}/asset-clearance/approve")
    @PreAuthorize("hasAnyAuthority('offboarding.assets.inspect','offboarding.assets.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingCaseDto>> approveAssetClearance(
            @PathVariable UUID caseId,
            @RequestBody(required = false) ApproveAssetClearanceRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Asset clearance approved",
                offboardingService.approveAssetClearance(caseId, req, principal)));
    }

    @GetMapping("/asset-clearance/dashboard")
    @PreAuthorize("hasAnyAuthority('offboarding.dashboard.view','offboarding.cases.view','offboarding.cases.manage','offboarding.assets.inspect','offboarding.assets.manage')")
    public ResponseEntity<ApiResponse<AssetClearanceDashboardDto>> getAssetClearanceDashboard(
            @RequestParam(required = false) AssetReturnStatus returnStatus,
            @RequestParam(required = false) AssetCondition condition,
            @RequestParam(required = false) AssetClearanceStatus clearanceStatus,
            @RequestParam(required = false) String search) {
        return ResponseEntity.ok(ApiResponse.ok(
                offboardingService.getAssetClearanceDashboard(returnStatus, condition, clearanceStatus, search)));
    }

    @GetMapping("/cases/{caseId}/payroll-options")
    @PreAuthorize("hasAnyAuthority('offboarding.recovery.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<List<PayrollRecordOptionDto>>> listPayrollOptions(@PathVariable UUID caseId) {
        return ResponseEntity.ok(ApiResponse.ok(offboardingService.listEmployeePayrollOptions(caseId)));
    }

    @GetMapping("/notifications/me")
    @PreAuthorize("hasAnyAuthority('offboarding.self.view','offboarding.cases.view','offboarding.cases.manage','offboarding.tasks.view','offboarding.assets.inspect','offboarding.recovery.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<List<OffboardingNotificationDto>>> listMyNotifications(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(offboardingService.listMyNotifications(principal)));
    }

    @PostMapping("/notifications/{notificationId}/read")
    @PreAuthorize("hasAnyAuthority('offboarding.self.view','offboarding.cases.view','offboarding.cases.manage','offboarding.tasks.view','offboarding.assets.inspect','offboarding.recovery.manage','workforce.self.access')")
    public ResponseEntity<ApiResponse<Void>> markNotificationRead(
            @PathVariable UUID notificationId,
            @AuthenticationPrincipal UserPrincipal principal) {
        offboardingService.markNotificationRead(notificationId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Notification marked as read", null));
    }

    // -------------------------------------------------------------------------
    // Corporate Resignation Workflow Endpoints
    // -------------------------------------------------------------------------
    @GetMapping("/resignations/me/prefill")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.self','offboarding.self.view','workforce.self.access')")
    public ResponseEntity<ApiResponse<EmployeePrefillDto>> getMyResignationPrefill(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(resignationService.getMyPrefill(principal)));
    }

    @GetMapping("/resignations/me")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.self','offboarding.self.view','workforce.self.access')")
    public ResponseEntity<ApiResponse<List<ResignationRequestDto>>> listMyResignations(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(resignationService.listMyResignations(principal)));
    }

    @PostMapping(value = "/resignations", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.self','offboarding.self.view','workforce.self.access')")
    public ResponseEntity<ApiResponse<ResignationRequestDto>> submitResignation(
            @RequestPart("data") String dataJson,
            @RequestPart("letter") MultipartFile letter,
            @RequestPart(value = "supportingDoc", required = false) MultipartFile supportingDoc,
            @AuthenticationPrincipal UserPrincipal principal) throws Exception {
        SubmitResignationRequest req = objectMapper.readValue(dataJson, SubmitResignationRequest.class);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Resignation request submitted",
                        resignationService.submitResignation(req, letter, supportingDoc, principal)));
    }

    @PostMapping(value = "/resignations/{resignationId}/clarification-response", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.self','offboarding.self.view','workforce.self.access')")
    public ResponseEntity<ApiResponse<ResignationRequestDto>> respondClarificationMultipart(
            @PathVariable UUID resignationId,
            @RequestPart("remarks") String remarks,
            @RequestPart(value = "attachment", required = false) MultipartFile attachment,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Clarification response submitted",
                resignationService.respondToClarification(resignationId, new ClarificationRequest(remarks), attachment, principal)));
    }

    @PostMapping(value = "/resignations/{resignationId}/clarification-response", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.self','offboarding.self.view','workforce.self.access')")
    public ResponseEntity<ApiResponse<ResignationRequestDto>> respondClarificationJson(
            @PathVariable UUID resignationId,
            @Valid @RequestBody ClarificationRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Clarification response submitted",
                resignationService.respondToClarification(resignationId, req, null, principal)));
    }

    @PostMapping("/resignations/{resignationId}/withdraw")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.self','offboarding.self.view','workforce.self.access')")
    public ResponseEntity<ApiResponse<ResignationRequestDto>> requestWithdrawal(
            @PathVariable UUID resignationId,
            @Valid @RequestBody WithdrawalRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Withdrawal request submitted",
                resignationService.requestWithdrawal(resignationId, req, principal)));
    }

    @GetMapping("/resignations/dashboard")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.manage','offboarding.cases.manage','offboarding.cases.view')")
    public ResponseEntity<ApiResponse<ResignationDashboardDto>> getResignationDashboard() {
        return ResponseEntity.ok(ApiResponse.ok(resignationService.getDashboard()));
    }

    @GetMapping("/resignations")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.manage','offboarding.cases.manage','offboarding.cases.view')")
    public ResponseEntity<ApiResponse<List<ResignationRequestDto>>> listResignations(
            @RequestParam(required = false) String department,
            @RequestParam(required = false) UUID membershipId,
            @RequestParam(required = false) ResignationStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.ok(
                resignationService.listResignations(department, membershipId, status, from, to)));
    }

    @GetMapping("/resignations/team")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.manager','offboarding.resignation.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<List<ResignationRequestDto>>> listTeamResignations(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(resignationService.listTeamResignations(principal)));
    }

    @GetMapping("/resignations/{resignationId}")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.manage','offboarding.resignation.manager','offboarding.resignation.self','offboarding.cases.view','offboarding.self.view','workforce.self.access')")
    public ResponseEntity<ApiResponse<ResignationRequestDto>> getResignation(
            @PathVariable UUID resignationId,
            @AuthenticationPrincipal UserPrincipal principal) {
        boolean canViewAll = principal != null && principal.getAuthorities().stream()
                .anyMatch(a -> "offboarding.resignation.manage".equals(a.getAuthority()) || "offboarding.cases.manage".equals(a.getAuthority()));
        return ResponseEntity.ok(ApiResponse.ok(resignationService.getResignation(resignationId, principal, canViewAll)));
    }

    @GetMapping("/resignations/{resignationId}/letter")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.manage','offboarding.resignation.manager','offboarding.resignation.self','offboarding.cases.view','offboarding.self.view','workforce.self.access')")
    public ResponseEntity<byte[]> downloadResignationLetter(
            @PathVariable UUID resignationId,
            @RequestParam(defaultValue = "false") boolean supportDoc,
            @AuthenticationPrincipal UserPrincipal principal) {
        boolean canViewAll = principal != null && principal.getAuthorities().stream()
                .anyMatch(a -> "offboarding.resignation.manage".equals(a.getAuthority()) || "offboarding.cases.manage".equals(a.getAuthority()));
        HiringService.ResumeFilePayload payload = resignationService.downloadLetter(resignationId, supportDoc, principal, canViewAll);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @PostMapping("/resignations/{resignationId}/accept")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<ResignationRequestDto>> acceptResignation(
            @PathVariable UUID resignationId,
            @RequestBody(required = false) AcceptResignationRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Resignation accepted and off-boarding initiated",
                resignationService.acceptResignation(resignationId, req, principal)));
    }

    @PostMapping("/resignations/{resignationId}/decline")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<ResignationRequestDto>> declineResignation(
            @PathVariable UUID resignationId,
            @Valid @RequestBody DeclineResignationRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Resignation declined",
                resignationService.declineResignation(resignationId, req, principal)));
    }

    @PostMapping("/resignations/{resignationId}/clarification")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<ResignationRequestDto>> requestClarification(
            @PathVariable UUID resignationId,
            @Valid @RequestBody ClarificationRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Clarification requested from employee",
                resignationService.requestClarification(resignationId, req, principal)));
    }

    @PostMapping("/resignations/{resignationId}/manager-review")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.manager','offboarding.resignation.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<ResignationRequestDto>> submitManagerReview(
            @PathVariable UUID resignationId,
            @Valid @RequestBody ManagerReviewRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Manager recommendation recorded",
                resignationService.submitManagerReview(resignationId, req, principal)));
    }

    @PostMapping("/resignations/{resignationId}/withdrawal-review")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<ResignationRequestDto>> reviewWithdrawal(
            @PathVariable UUID resignationId,
            @Valid @RequestBody WithdrawalDecisionRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(req.isApproved() ? "Withdrawal approved" : "Withdrawal declined",
                resignationService.reviewWithdrawal(resignationId, req, principal)));
    }

    @PostMapping("/resignations/{resignationId}/amend-lwd")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<ResignationRequestDto>> amendApprovedLwd(
            @PathVariable UUID resignationId,
            @Valid @RequestBody AmendLwdRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Approved last working day amended",
                resignationService.amendApprovedLwd(resignationId, req, principal)));
    }

    // -------------------------------------------------------------------------
    // Notice Period, Exit Interview, Final Settlement & Exit Documents
    // -------------------------------------------------------------------------
    @PostMapping("/cases/{caseId}/notice-period")
    @PreAuthorize("hasAnyAuthority('offboarding.resignation.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<OffboardingCaseDto>> adjustNoticePeriod(
            @PathVariable UUID caseId,
            @Valid @RequestBody NoticePeriodAdjustmentRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Notice period updated",
                offboardingService.adjustNoticePeriod(caseId, req, principal)));
    }

    @PutMapping("/cases/{caseId}/exit-interview")
    @PreAuthorize("hasAnyAuthority('offboarding.interview.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<ExitInterviewDto>> saveExitInterview(
            @PathVariable UUID caseId,
            @RequestBody SaveExitInterviewRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Exit interview saved",
                offboardingService.saveExitInterview(caseId, req, principal)));
    }

    @PutMapping("/cases/{caseId}/final-settlement")
    @PreAuthorize("hasAnyAuthority('offboarding.settlement.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<FinalSettlementDto>> saveFinalSettlement(
            @PathVariable UUID caseId,
            @Valid @RequestBody SaveFinalSettlementRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Final settlement updated",
                offboardingService.saveFinalSettlement(caseId, req, principal)));
    }

    @PostMapping("/cases/{caseId}/final-settlement/approve")
    @PreAuthorize("hasAnyAuthority('offboarding.settlement.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<FinalSettlementDto>> approveFinalSettlement(
            @PathVariable UUID caseId,
            @RequestBody(required = false) ApproveAssetClearanceRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Final settlement approved",
                offboardingService.approveFinalSettlement(caseId, req != null ? req.getRemarks() : null, principal)));
    }

    @PostMapping("/cases/{caseId}/final-settlement/pay")
    @PreAuthorize("hasAnyAuthority('offboarding.settlement.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<FinalSettlementDto>> payFinalSettlement(
            @PathVariable UUID caseId,
            @Valid @RequestBody PayFinalSettlementRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Final settlement marked as paid",
                offboardingService.payFinalSettlement(caseId, req, principal)));
    }

    @PostMapping("/cases/{caseId}/documents/{docType}")
    @PreAuthorize("hasAnyAuthority('offboarding.cases.manage','offboarding.settlement.manage')")
    public ResponseEntity<ApiResponse<OffboardingDocumentDto>> generateDocument(
            @PathVariable UUID caseId,
            @PathVariable ExitDocumentType docType,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Exit document generated",
                        offboardingService.generateDocument(caseId, docType, principal)));
    }

    @PostMapping(value = "/cases/{caseId}/documents/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyAuthority('offboarding.cases.manage','offboarding.settlement.manage')")
    public ResponseEntity<ApiResponse<OffboardingDocumentDto>> uploadDocument(
            @PathVariable UUID caseId,
            @RequestPart("file") MultipartFile file,
            @RequestParam(required = false) String title,
            @RequestParam(required = false) String description,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) LocalDate uploadDate,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Exit document uploaded",
                        offboardingService.uploadDocument(caseId, file, title, description, category, uploadDate, principal)));
    }

    @PutMapping(value = "/documents/{documentId}/replace", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyAuthority('offboarding.cases.manage','offboarding.settlement.manage')")
    public ResponseEntity<ApiResponse<OffboardingDocumentDto>> replaceDocument(
            @PathVariable UUID documentId,
            @RequestPart("file") MultipartFile file,
            @RequestParam(required = false) String title,
            @RequestParam(required = false) String description,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) LocalDate uploadDate,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Exit document replaced",
                offboardingService.replaceDocument(documentId, file, title, description, category, uploadDate, principal)));
    }

    @DeleteMapping("/documents/{documentId}")
    @PreAuthorize("hasAnyAuthority('offboarding.cases.manage','offboarding.settlement.manage')")
    public ResponseEntity<ApiResponse<Void>> deleteDocument(
            @PathVariable UUID documentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        offboardingService.deleteDocument(documentId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Exit document deleted", null));
    }

    @GetMapping("/documents/{documentId}/download")
    @PreAuthorize("hasAnyAuthority('offboarding.cases.view','offboarding.cases.manage','offboarding.self.view','offboarding.resignation.self','workforce.self.access')")
    public ResponseEntity<byte[]> downloadDocument(
            @PathVariable UUID documentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        boolean canViewAll = principal != null && principal.getAuthorities().stream()
                .anyMatch(a -> "offboarding.cases.manage".equals(a.getAuthority()) || "offboarding.cases.view".equals(a.getAuthority()));
        HiringService.ResumeFilePayload payload = offboardingService.downloadDocument(documentId, principal, canViewAll);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @GetMapping("/settings/checklist")
    @PreAuthorize("hasAnyAuthority('offboarding.settings.view','offboarding.settings.manage','offboarding.cases.manage')")
    public ResponseEntity<ApiResponse<List<ChecklistTemplateItemDto>>> listChecklistTemplates() {
        return ResponseEntity.ok(ApiResponse.ok(offboardingService.listChecklistTemplates()));
    }

    @PostMapping("/settings/checklist")
    @PreAuthorize("hasAuthority('offboarding.settings.manage')")
    public ResponseEntity<ApiResponse<ChecklistTemplateItemDto>> createChecklistTemplate(
            @Valid @RequestBody SaveChecklistTemplateItemRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Checklist item created", offboardingService.createChecklistTemplate(req, principal)));
    }

    @PutMapping("/settings/checklist/{itemId}")
    @PreAuthorize("hasAuthority('offboarding.settings.manage')")
    public ResponseEntity<ApiResponse<ChecklistTemplateItemDto>> updateChecklistTemplate(
            @PathVariable UUID itemId,
            @Valid @RequestBody SaveChecklistTemplateItemRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Checklist item updated", offboardingService.updateChecklistTemplate(itemId, req, principal)));
    }

    @DeleteMapping("/settings/checklist/{itemId}")
    @PreAuthorize("hasAuthority('offboarding.settings.manage')")
    public ResponseEntity<ApiResponse<Void>> deleteChecklistTemplate(
            @PathVariable UUID itemId,
            @AuthenticationPrincipal UserPrincipal principal) {
        offboardingService.deleteChecklistTemplate(itemId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Checklist item deleted", null));
    }
}
