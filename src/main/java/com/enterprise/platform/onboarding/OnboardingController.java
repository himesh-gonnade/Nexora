package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.modulemanagement.RequiresModule;
import com.enterprise.platform.onboarding.dto.OnboardingDtos.*;
import com.enterprise.platform.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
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

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/company/onboarding")
@RequiredArgsConstructor
@RequiresModule("ONBOARDING")
@Tag(name = "Employee Onboarding", description = "Multi-tenant employee onboarding workflows, documents, agreements, IT, payroll, orientation, and reports")
public class OnboardingController {

    private final OnboardingService onboardingService;
    private final OnboardingOpsService opsService;

    // =========================================================================
    // 1. Dashboard & Reports
    // =========================================================================

    @GetMapping("/dashboard")
    @PreAuthorize("hasAnyAuthority('onboarding.dashboard.view', 'onboarding.tasks.view')")
    @Operation(summary = "Get tenant-scoped onboarding overview dashboard")
    public ResponseEntity<ApiResponse<OnboardingDashboardResponse>> getDashboard(
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(required = false) String designation,
            @RequestParam(required = false) OnboardingStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate
    ) {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.getDashboard(departmentId, designation, status, fromDate, toDate)));
    }

    @GetMapping("/reports")
    @PreAuthorize("hasAuthority('onboarding.reports.view')")
    @Operation(summary = "Get onboarding analytics and compliance reports")
    public ResponseEntity<ApiResponse<OnboardingReportsResponse>> getReports(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) UUID departmentId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.getReports(fromDate, toDate, departmentId)));
    }

    @GetMapping("/reports/export")
    @PreAuthorize("hasAuthority('onboarding.reports.export')")
    @Operation(summary = "Export onboarding report as CSV")
    public ResponseEntity<byte[]> exportReportsCsv(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) UUID departmentId
    ) {
        OnboardingReportsResponse reports = onboardingService.getReports(fromDate, toDate, departmentId);
        StringBuilder sb = new StringBuilder();
        sb.append("Candidate,Email,Position,Department,Start Date,Status,Lifecycle Stage,Activation Status,Progress %\n");
        for (OnboardingRecordResponse r : reports.getEmployeeReports()) {
            sb.append(csv(r.getCandidateName())).append(',')
                    .append(csv(r.getCandidateEmail())).append(',')
                    .append(csv(r.getPositionTitle())).append(',')
                    .append(csv(r.getDepartmentName())).append(',')
                    .append(r.getStartDate()).append(',')
                    .append(r.getStatus()).append(',')
                    .append(r.getLifecycleStage()).append(',')
                    .append(r.getActivationStatus()).append(',')
                    .append(r.getProgressPercent()).append('\n');
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"onboarding_report.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(sb.toString().getBytes(StandardCharsets.UTF_8));
    }

    // =========================================================================
    // 2. New Hires Management
    // =========================================================================

    @GetMapping
    @PreAuthorize("hasAnyAuthority('onboarding.hires.view', 'onboarding.tasks.view')")
    @Operation(summary = "List onboarding records for the active company")
    public ResponseEntity<ApiResponse<List<OnboardingRecordResponse>>> listOnboardings() {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.listCompanyOnboardings()));
    }

    @GetMapping("/{onboardingId}")
    @PreAuthorize("hasAnyAuthority('onboarding.hires.view', 'onboarding.tasks.view')")
    @Operation(summary = "Get onboarding record details")
    public ResponseEntity<ApiResponse<OnboardingRecordResponse>> getOnboarding(@PathVariable UUID onboardingId) {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.getOnboardingRecord(onboardingId)));
    }

    @GetMapping("/{onboardingId}/workspace")
    @PreAuthorize("hasAnyAuthority('onboarding.hires.view', 'onboarding.tasks.view')")
    @Operation(summary = "Get aggregated employee onboarding workspace with section-level RBAC")
    public ResponseEntity<ApiResponse<OnboardingWorkspaceDto>> getOnboardingWorkspace(
            @PathVariable UUID onboardingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.getOnboardingWorkspace(onboardingId, principal)));
    }

    @GetMapping("/accepted-offers-pending")
    @PreAuthorize("hasAuthority('onboarding.hires.create')")
    @Operation(summary = "List accepted offers that do not yet have an onboarding record")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> listAcceptedOffersPending() {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.listAcceptedOffersWithoutOnboarding()));
    }

    @PostMapping("/import-offer")
    @PreAuthorize("hasAuthority('onboarding.hires.create')")
    @Operation(summary = "Import an accepted offer into onboarding")
    public ResponseEntity<ApiResponse<OnboardingRecordResponse>> importFromOffer(
            @Valid @RequestBody CreateOnboardingFromOfferRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Onboarding created from accepted offer", onboardingService.importFromAcceptedOffer(request, principal)));
    }

    @PutMapping("/{onboardingId}")
    @PreAuthorize("hasAnyAuthority('onboarding.hires.edit', 'onboarding.hires.assign')")
    @Operation(summary = "Update new hire onboarding details, joining date, template, coordinator, or status")
    public ResponseEntity<ApiResponse<OnboardingRecordResponse>> updateOnboardingHire(
            @PathVariable UUID onboardingId,
            @Valid @RequestBody UpdateOnboardingHireRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Onboarding updated", onboardingService.updateOnboardingHire(onboardingId, request, principal)));
    }

    @PostMapping("/{onboardingId}/activate")
    @PreAuthorize("hasAuthority('onboarding.hires.approve')")
    @Operation(summary = "Activate new hire as Core HR employee")
    public ResponseEntity<ApiResponse<OnboardingRecordResponse>> activateEmployee(
            @PathVariable UUID onboardingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Employee activated in Core HR", onboardingService.activateEmployee(onboardingId, principal)));
    }

    @DeleteMapping("/{onboardingId}")
    @PreAuthorize("hasAuthority('onboarding.hires.delete')")
    @Operation(summary = "Delete onboarding record without deleting recruitment or employee records")
    public ResponseEntity<ApiResponse<Void>> deleteOnboarding(
            @PathVariable UUID onboardingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        onboardingService.deleteOnboarding(onboardingId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Onboarding record deleted", null));
    }

    @GetMapping("/{onboardingId}/history")
    @PreAuthorize("hasAnyAuthority('onboarding.hires.view', 'onboarding.tasks.view')")
    @Operation(summary = "Get onboarding activity history")
    public ResponseEntity<ApiResponse<List<ActivityLogDto>>> getOnboardingHistory(@PathVariable UUID onboardingId) {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.getOnboardingHistory(onboardingId)));
    }

    // =========================================================================
    // 3. Onboarding Tasks
    // =========================================================================

    @GetMapping("/tasks")
    @PreAuthorize("hasAnyAuthority('onboarding.tasks.view', 'onboarding.tasks.manage')")
    @Operation(summary = "List onboarding tasks across the company or for a specific hire")
    public ResponseEntity<ApiResponse<List<OnboardingTaskResponse>>> listTasks(
            @RequestParam(required = false) UUID onboardingId,
            @RequestParam(required = false) OnboardingDepartment department,
            @RequestParam(required = false) OnboardingTaskStatus status
    ) {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.listAllTasks(onboardingId, department, status)));
    }

    @PostMapping("/{onboardingId}/tasks")
    @PreAuthorize("hasAnyAuthority('onboarding.tasks.create', 'onboarding.tasks.manage')")
    @Operation(summary = "Add a task to an onboarding record")
    public ResponseEntity<ApiResponse<OnboardingTaskResponse>> addTask(
            @PathVariable UUID onboardingId,
            @Valid @RequestBody CreateOnboardingTaskRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Onboarding task added", onboardingService.addTask(onboardingId, request, principal)));
    }

    @PutMapping("/tasks/{taskId}")
    @PreAuthorize("hasAnyAuthority('onboarding.tasks.edit', 'onboarding.tasks.assign', 'onboarding.tasks.manage')")
    @Operation(summary = "Update or reassign an onboarding task")
    public ResponseEntity<ApiResponse<OnboardingTaskResponse>> updateTask(
            @PathVariable UUID taskId,
            @Valid @RequestBody UpdateOnboardingTaskRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Onboarding task updated", onboardingService.updateTask(taskId, request, principal)));
    }

    @PutMapping("/tasks/{taskId}/status")
    @PreAuthorize("hasAnyAuthority('onboarding.tasks.edit', 'onboarding.tasks.manage')")
    @Operation(summary = "Update an onboarding task status")
    public ResponseEntity<ApiResponse<OnboardingTaskResponse>> updateTaskStatus(
            @PathVariable UUID taskId,
            @Valid @RequestBody UpdateOnboardingTaskStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Onboarding task updated", onboardingService.updateTaskStatus(taskId, request.getStatus(), principal)));
    }

    @PostMapping("/tasks/{taskId}/approve")
    @PreAuthorize("hasAuthority('onboarding.tasks.approve')")
    @Operation(summary = "Approve a task requiring sign-off")
    public ResponseEntity<ApiResponse<OnboardingTaskResponse>> approveTask(
            @PathVariable UUID taskId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Onboarding task approved", onboardingService.approveTask(taskId, principal)));
    }

    @DeleteMapping("/tasks/{taskId}")
    @PreAuthorize("hasAnyAuthority('onboarding.tasks.delete', 'onboarding.tasks.manage')")
    @Operation(summary = "Delete an onboarding task")
    public ResponseEntity<ApiResponse<Void>> deleteTask(
            @PathVariable UUID taskId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        onboardingService.deleteTask(taskId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Onboarding task deleted", null));
    }

    // =========================================================================
    // 4. Document Verification & Config
    // =========================================================================

    @GetMapping("/documents/configs")
    @PreAuthorize("hasAnyAuthority('onboarding.documents.view', 'onboarding.settings.view')")
    public ResponseEntity<ApiResponse<List<DocumentConfigDto>>> listDocumentConfigs(
            @RequestParam(required = false) UUID templateId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.listDocumentConfigs(templateId)));
    }

    @PostMapping("/documents/configs")
    @PreAuthorize("hasAuthority('onboarding.settings.create')")
    public ResponseEntity<ApiResponse<DocumentConfigDto>> createDocumentConfig(@Valid @RequestBody CreateDocumentConfigRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Document config created", opsService.createDocumentConfig(request)));
    }

    @PutMapping("/documents/configs/{configId}")
    @PreAuthorize("hasAuthority('onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<DocumentConfigDto>> updateDocumentConfig(
            @PathVariable UUID configId,
            @Valid @RequestBody CreateDocumentConfigRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Document config updated", opsService.updateDocumentConfig(configId, request)));
    }

    @DeleteMapping("/documents/configs/{configId}")
    @PreAuthorize("hasAuthority('onboarding.settings.delete')")
    public ResponseEntity<ApiResponse<Void>> deleteDocumentConfig(@PathVariable UUID configId) {
        opsService.deleteDocumentConfig(configId);
        return ResponseEntity.ok(ApiResponse.ok("Document config deleted", null));
    }

    @GetMapping("/documents")
    @PreAuthorize("hasAuthority('onboarding.documents.view')")
    public ResponseEntity<ApiResponse<List<OnboardingDocumentDto>>> listDocuments(@RequestParam(required = false) UUID onboardingId) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.listDocuments(onboardingId)));
    }

    @PostMapping(value = "/{onboardingId}/documents/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('onboarding.documents.create')")
    public ResponseEntity<ApiResponse<OnboardingDocumentDto>> uploadDocument(
            @PathVariable UUID onboardingId,
            @RequestParam(required = false) UUID documentId,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String documentName,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Document uploaded",
                opsService.uploadDocumentForHire(onboardingId, documentId, category, documentName, file, principal)));
    }

    @PostMapping("/{onboardingId}/documents/request")
    @PreAuthorize("hasAnyAuthority('onboarding.documents.create', 'onboarding.hires.edit')")
    public ResponseEntity<ApiResponse<OnboardingDocumentDto>> requestDocument(
            @PathVariable UUID onboardingId,
            @Valid @RequestBody CreateDocumentConfigRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Document requested", opsService.requestDocumentForHire(onboardingId, request, principal)));
    }

    @PostMapping("/documents/{documentId}/review")
    @PreAuthorize("hasAnyAuthority('onboarding.documents.approve', 'onboarding.documents.reject')")
    public ResponseEntity<ApiResponse<OnboardingDocumentDto>> reviewDocument(
            @PathVariable UUID documentId,
            @Valid @RequestBody DocumentReviewRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Document verification updated", opsService.reviewDocument(documentId, request, principal)));
    }

    @GetMapping("/documents/{documentId}/history")
    @PreAuthorize("hasAuthority('onboarding.documents.view')")
    public ResponseEntity<ApiResponse<List<DocumentVerificationLogDto>>> getDocumentHistory(@PathVariable UUID documentId) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.getDocumentHistory(documentId)));
    }

    @GetMapping("/documents/{documentId}/download")
    @PreAuthorize("hasAuthority('onboarding.documents.view')")
    public ResponseEntity<byte[]> downloadDocument(@PathVariable UUID documentId) {
        OnboardingOpsService.FilePayload payload = opsService.downloadCompanyDocument(documentId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    // =========================================================================
    // 5. Agreements & E-Signatures
    // =========================================================================

    @GetMapping("/agreements")
    @PreAuthorize("hasAuthority('onboarding.agreements.view')")
    public ResponseEntity<ApiResponse<List<AgreementDto>>> listAgreements() {
        return ResponseEntity.ok(ApiResponse.ok(opsService.listAgreements()));
    }

    @PostMapping(value = "/agreements", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('onboarding.agreements.create')")
    public ResponseEntity<ApiResponse<AgreementDto>> createAgreement(
            @RequestPart("data") @Valid CreateAgreementRequest request,
            @RequestPart(value = "file", required = false) MultipartFile file,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Agreement template created", opsService.createAgreement(request, file, principal)));
    }

    @PostMapping("/agreements/json")
    @PreAuthorize("hasAuthority('onboarding.agreements.create')")
    public ResponseEntity<ApiResponse<AgreementDto>> createAgreementJson(
            @Valid @RequestBody CreateAgreementRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Agreement template created", opsService.createAgreement(request, null, principal)));
    }

    @DeleteMapping("/agreements/{agreementId}")
    @PreAuthorize("hasAuthority('onboarding.agreements.delete')")
    public ResponseEntity<ApiResponse<Void>> deleteAgreement(@PathVariable UUID agreementId) {
        opsService.deleteAgreement(agreementId);
        return ResponseEntity.ok(ApiResponse.ok("Agreement deleted", null));
    }

    @GetMapping("/agreements/signatures")
    @PreAuthorize("hasAuthority('onboarding.agreements.view')")
    public ResponseEntity<ApiResponse<List<AgreementSignatureDto>>> listSignatures(@RequestParam(required = false) UUID onboardingId) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.listAgreementSignatures(onboardingId)));
    }

    @PostMapping("/{onboardingId}/agreements/assign")
    @PreAuthorize("hasAuthority('onboarding.agreements.assign')")
    public ResponseEntity<ApiResponse<AgreementSignatureDto>> assignAgreement(
            @PathVariable UUID onboardingId,
            @Valid @RequestBody AssignAgreementRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Agreement assigned", opsService.assignAgreement(onboardingId, request, principal)));
    }

    @GetMapping("/agreements/signatures/{signatureId}/download")
    @PreAuthorize("hasAuthority('onboarding.agreements.view')")
    public ResponseEntity<byte[]> downloadSignedAgreement(@PathVariable UUID signatureId) {
        OnboardingOpsService.FilePayload payload = opsService.downloadSignedAgreement(signatureId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    // =========================================================================
    // 6. IT & Asset Allocation
    // =========================================================================

    @GetMapping("/it")
    @PreAuthorize("hasAuthority('onboarding.it.view')")
    public ResponseEntity<ApiResponse<List<ITProvisioningDto>>> listITProvisionings(
            @RequestParam(required = false) UUID onboardingId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.listITProvisionings(onboardingId)));
    }

    @PutMapping("/{onboardingId}/it")
    @PreAuthorize("hasAnyAuthority('onboarding.it.create', 'onboarding.it.edit')")
    public ResponseEntity<ApiResponse<ITProvisioningDto>> updateITProvisioning(
            @PathVariable UUID onboardingId,
            @RequestBody UpdateITProvisioningRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("IT provisioning updated", opsService.upsertITProvisioning(onboardingId, request, principal)));
    }

    @GetMapping("/assets")
    @PreAuthorize("hasAuthority('onboarding.it.view')")
    public ResponseEntity<ApiResponse<List<AssetAllocationDto>>> listAssetAllocations(@RequestParam(required = false) UUID onboardingId) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.listAssetAllocations(onboardingId)));
    }

    @PostMapping("/{onboardingId}/assets")
    @PreAuthorize("hasAuthority('onboarding.it.assign')")
    public ResponseEntity<ApiResponse<AssetAllocationDto>> createAssetAllocation(
            @PathVariable UUID onboardingId,
            @Valid @RequestBody CreateAssetAllocationRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Asset allocated", opsService.createAssetAllocation(onboardingId, request, principal)));
    }

    @PutMapping("/assets/{assetId}")
    @PreAuthorize("hasAuthority('onboarding.it.edit')")
    public ResponseEntity<ApiResponse<AssetAllocationDto>> updateAssetStatus(
            @PathVariable UUID assetId,
            @Valid @RequestBody UpdateAssetStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Asset allocation updated", opsService.updateAssetStatus(assetId, request, principal)));
    }

    // =========================================================================
    // 7. Payroll & Bank Setup (Restricted to Finance-authorized users)
    // =========================================================================

    @GetMapping("/payroll")
    @PreAuthorize("hasAuthority('onboarding.payroll.view')")
    public ResponseEntity<ApiResponse<List<PayrollOnboardingDto>>> listPayrollDetails(
            @RequestParam(required = false) UUID onboardingId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.listPayrollDetails(onboardingId)));
    }

    @PutMapping("/{onboardingId}/payroll")
    @PreAuthorize("hasAnyAuthority('onboarding.payroll.create', 'onboarding.payroll.edit')")
    public ResponseEntity<ApiResponse<PayrollOnboardingDto>> updatePayrollDetails(
            @PathVariable UUID onboardingId,
            @RequestBody UpdatePayrollRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Payroll details updated", opsService.updatePayrollDetails(onboardingId, request, principal)));
    }

    @PostMapping("/{onboardingId}/payroll/review")
    @PreAuthorize("hasAnyAuthority('onboarding.payroll.approve', 'onboarding.payroll.reject')")
    public ResponseEntity<ApiResponse<PayrollOnboardingDto>> reviewPayrollDetails(
            @PathVariable UUID onboardingId,
            @Valid @RequestBody ReviewPayrollRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Payroll setup reviewed", opsService.reviewPayrollDetails(onboardingId, request, principal)));
    }

    @GetMapping("/{onboardingId}/bank-history")
    @PreAuthorize("hasAnyAuthority('onboarding.payroll.view', 'onboarding.payroll.manage', 'onboarding.payroll.approve')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getBankHistory(
            @PathVariable UUID onboardingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(Map.of(
                "changeRequests", opsService.listBankChangeRequests(onboardingId, principal, true),
                "verificationHistory", opsService.listBankVerificationHistory(onboardingId, principal, true)
        )));
    }

    @PostMapping("/{onboardingId}/bank-change-request/{requestId}/review")
    @PreAuthorize("hasAnyAuthority('onboarding.payroll.approve', 'onboarding.payroll.manage')")
    public ResponseEntity<ApiResponse<BankChangeRequestDto>> reviewBankChangeRequest(
            @PathVariable UUID onboardingId,
            @PathVariable UUID requestId,
            @Valid @RequestBody ReviewBankChangeRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Bank change request reviewed", opsService.reviewBankChangeRequest(onboardingId, requestId, request, principal)));
    }

    // =========================================================================
    // 8. Orientation & Training
    // =========================================================================

    @GetMapping("/orientation/templates")
    @PreAuthorize("hasAuthority('onboarding.orientation.view')")
    public ResponseEntity<ApiResponse<List<OrientationTemplateDto>>> listOrientationTemplates() {
        return ResponseEntity.ok(ApiResponse.ok(opsService.listOrientationTemplates()));
    }

    @PostMapping("/orientation/templates")
    @PreAuthorize("hasAuthority('onboarding.orientation.create')")
    public ResponseEntity<ApiResponse<OrientationTemplateDto>> createOrientationTemplate(@Valid @RequestBody CreateOrientationTemplateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Orientation template created", opsService.createOrientationTemplate(request)));
    }

    @DeleteMapping("/orientation/templates/{templateId}")
    @PreAuthorize("hasAuthority('onboarding.orientation.delete')")
    public ResponseEntity<ApiResponse<Void>> deleteOrientationTemplate(@PathVariable UUID templateId) {
        opsService.deleteOrientationTemplate(templateId);
        return ResponseEntity.ok(ApiResponse.ok("Orientation template deleted", null));
    }

    @GetMapping("/orientation/sessions")
    @PreAuthorize("hasAuthority('onboarding.orientation.view')")
    public ResponseEntity<ApiResponse<List<OrientationSessionDto>>> listOrientationSessions(@RequestParam(required = false) UUID onboardingId) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.listOrientationSessions(onboardingId)));
    }

    @PostMapping("/orientation/sessions")
    @PreAuthorize("hasAuthority('onboarding.orientation.create')")
    public ResponseEntity<ApiResponse<OrientationSessionDto>> createOrientationSession(
            @Valid @RequestBody CreateOrientationSessionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Orientation session scheduled", opsService.createOrientationSession(request, principal)));
    }

    @PutMapping("/orientation/sessions/{sessionId}")
    @PreAuthorize("hasAuthority('onboarding.orientation.edit')")
    public ResponseEntity<ApiResponse<OrientationSessionDto>> updateOrientationSession(
            @PathVariable UUID sessionId,
            @RequestBody UpdateOrientationSessionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Orientation session updated", opsService.updateOrientationSession(sessionId, request, principal)));
    }

    @GetMapping("/training")
    @PreAuthorize("hasAuthority('onboarding.orientation.view')")
    public ResponseEntity<ApiResponse<List<TrainingAssignmentDto>>> listTrainings(@RequestParam(required = false) UUID onboardingId) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.listTrainingAssignments(onboardingId)));
    }

    @PostMapping("/training")
    @PreAuthorize("hasAuthority('onboarding.orientation.create')")
    public ResponseEntity<ApiResponse<TrainingAssignmentDto>> createTraining(@Valid @RequestBody CreateTrainingAssignmentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Training assigned", opsService.createTrainingAssignment(request)));
    }

    @PutMapping("/training/{trainingId}/complete")
    @PreAuthorize("hasAuthority('onboarding.orientation.edit')")
    public ResponseEntity<ApiResponse<TrainingAssignmentDto>> completeTraining(
            @PathVariable UUID trainingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Training marked completed", opsService.completeTraining(trainingId, principal)));
    }

    // =========================================================================
    // 9. Onboarding Settings & Templates
    // =========================================================================

    @GetMapping("/templates")
    @PreAuthorize("hasAnyAuthority('onboarding.settings.view', 'onboarding.hires.view')")
    public ResponseEntity<ApiResponse<List<OnboardingTemplateDto>>> listTemplates() {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.listTemplates()));
    }

    @PostMapping("/templates")
    @PreAuthorize("hasAuthority('onboarding.settings.create')")
    public ResponseEntity<ApiResponse<OnboardingTemplateDto>> createTemplate(
            @Valid @RequestBody CreateTemplateRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Template created", onboardingService.createTemplate(request, principal)));
    }

    @PutMapping("/templates/{templateId}")
    @PreAuthorize("hasAuthority('onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<OnboardingTemplateDto>> updateTemplate(
            @PathVariable UUID templateId,
            @Valid @RequestBody CreateTemplateRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Template updated", onboardingService.updateTemplate(templateId, request, principal)));
    }

    @PostMapping("/templates/{templateId}/duplicate")
    @PreAuthorize("hasAuthority('onboarding.settings.create')")
    public ResponseEntity<ApiResponse<OnboardingTemplateDto>> duplicateTemplate(
            @PathVariable UUID templateId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Template duplicated", onboardingService.duplicateTemplate(templateId, principal)));
    }

    @DeleteMapping("/templates/{templateId}")
    @PreAuthorize("hasAuthority('onboarding.settings.delete')")
    public ResponseEntity<ApiResponse<Void>> deleteTemplate(@PathVariable UUID templateId) {
        onboardingService.deleteTemplate(templateId);
        return ResponseEntity.ok(ApiResponse.ok("Template deleted", null));
    }

    @GetMapping("/settings")
    @PreAuthorize("hasAuthority('onboarding.settings.view')")
    public ResponseEntity<ApiResponse<OnboardingSettingsDto>> getSettings() {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.getSettings()));
    }

    @PutMapping("/settings")
    @PreAuthorize("hasAuthority('onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<OnboardingSettingsDto>> updateSettings(
            @RequestBody UpdateOnboardingSettingsRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Settings updated", onboardingService.updateSettings(request, principal)));
    }

    // =========================================================================
    // 10. Reporting Manager Team & Approvals
    // =========================================================================

    @GetMapping("/manager/team")
    @PreAuthorize("hasAuthority('manager.team.view')")
    public ResponseEntity<ApiResponse<List<ManagerTeamMemberDto>>> getManagerTeam(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.getManagerTeam(principal)));
    }

    @GetMapping("/manager/approvals")
    @PreAuthorize("hasAuthority('manager.approvals.manage')")
    public ResponseEntity<ApiResponse<List<OnboardingTaskResponse>>> getManagerApprovals(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.getManagerApprovals(principal)));
    }

    @PostMapping("/manager/approvals/{taskId}")
    @PreAuthorize("hasAuthority('manager.approvals.manage')")
    public ResponseEntity<ApiResponse<OnboardingTaskResponse>> decideManagerApproval(
            @PathVariable UUID taskId,
            @RequestBody ManagerApprovalDecisionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                request.isApproved() ? "Task approved" : "Task returned for updates",
                opsService.decideManagerApproval(taskId, request.isApproved(), request.getNotes(), principal)
        ));
    }

    private String csv(String v) {
        if (v == null) return "";
        return "\"" + v.replace("\"", "\"\"") + "\"";
    }
}
