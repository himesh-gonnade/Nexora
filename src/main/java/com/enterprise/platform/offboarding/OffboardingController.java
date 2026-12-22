package com.enterprise.platform.offboarding;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.modulemanagement.RequiresModule;
import com.enterprise.platform.offboarding.dto.OffboardingDtos.*;
import com.enterprise.platform.offboarding.model.OffboardingEnums.ExitType;
import com.enterprise.platform.offboarding.model.OffboardingEnums.OffboardingStatus;
import com.enterprise.platform.offboarding.service.OffboardingService;
import com.enterprise.platform.security.UserPrincipal;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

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
    @PreAuthorize("hasAnyAuthority('offboarding.assets.manage','offboarding.cases.manage','assets.manage')")
    public ResponseEntity<ApiResponse<OffboardingAssetReturnDto>> updateAssetReturn(
            @PathVariable UUID assetReturnId,
            @Valid @RequestBody UpdateAssetReturnRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Asset return updated", offboardingService.updateAssetReturn(assetReturnId, req, principal)));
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
