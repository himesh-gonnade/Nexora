package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.modulemanagement.RequiresModule;
import com.enterprise.platform.onboarding.dto.ConfigurableOnboardingDtos.*;
import com.enterprise.platform.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/company/onboarding/config")
@RequiredArgsConstructor
@RequiresModule("ONBOARDING")
@Tag(name = "Configurable Onboarding", description = "Configurable stages, stage tasks, form fields, and centralized dashboard")
public class ConfigurableOnboardingController {

    private final ConfigurableOnboardingService configService;

    @GetMapping("/centralized-dashboard")
    @PreAuthorize("hasAnyAuthority('onboarding.dashboard.view', 'onboarding.hires.view', 'onboarding.tasks.view')")
    @Operation(summary = "Centralized onboarding dashboard with summary KPIs and filterable employee list")
    public ResponseEntity<ApiResponse<CentralizedOnboardingSummary>> getCentralizedDashboard(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(required = false) String designation,
            @RequestParam(required = false) UUID stageId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String pendingAction,
            @RequestParam(required = false) LocalDate fromDate,
            @RequestParam(required = false) LocalDate toDate,
            @RequestParam(defaultValue = "joiningDate") String sortBy,
            @RequestParam(defaultValue = "asc") String sortDir
    ) {
        return ResponseEntity.ok(ApiResponse.ok(configService.getCentralizedDashboard(
                search, departmentId, designation, stageId, status, pendingAction, fromDate, toDate, sortBy, sortDir
        )));
    }

    // Stages
    @GetMapping("/stages")
    @PreAuthorize("hasAnyAuthority('onboarding.settings.view', 'onboarding.dashboard.view', 'onboarding.hires.view', 'onboarding.self.view')")
    public ResponseEntity<ApiResponse<List<OnboardingStageDto>>> listStages(
            @RequestParam(defaultValue = "false") boolean activeOnly,
            @RequestParam(required = false) UUID templateId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(configService.listStages(activeOnly, templateId)));
    }

    @PostMapping("/stages")
    @PreAuthorize("hasAnyAuthority('onboarding.settings.create', 'onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<OnboardingStageDto>> createStage(
            @Valid @RequestBody OnboardingStageRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Stage created", configService.createStage(request, principal)));
    }

    @PutMapping("/stages/{stageId}")
    @PreAuthorize("hasAuthority('onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<OnboardingStageDto>> updateStage(
            @PathVariable UUID stageId,
            @Valid @RequestBody OnboardingStageRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Stage updated", configService.updateStage(stageId, request, principal)));
    }

    @PutMapping("/stages/reorder")
    @PreAuthorize("hasAuthority('onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<List<OnboardingStageDto>>> reorderStages(
            @RequestBody ReorderIdsRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Stages reordered", configService.reorderStages(request, principal)));
    }

    @DeleteMapping("/stages/{stageId}")
    @PreAuthorize("hasAuthority('onboarding.settings.delete')")
    public ResponseEntity<ApiResponse<Void>> deleteStage(
            @PathVariable UUID stageId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        configService.deleteStage(stageId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Stage deleted", null));
    }

    // Stage Tasks
    @GetMapping("/stage-tasks")
    @PreAuthorize("hasAnyAuthority('onboarding.settings.view', 'onboarding.tasks.view')")
    public ResponseEntity<ApiResponse<List<StageTaskConfigDto>>> listStageTasks(
            @RequestParam(required = false) UUID stageId,
            @RequestParam(required = false) UUID templateId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(configService.listStageTasks(stageId, templateId)));
    }

    @PostMapping("/stage-tasks")
    @PreAuthorize("hasAnyAuthority('onboarding.settings.create', 'onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<StageTaskConfigDto>> createStageTask(
            @Valid @RequestBody StageTaskConfigRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Stage task created", configService.createStageTask(request, principal)));
    }

    @PutMapping("/stage-tasks/{taskId}")
    @PreAuthorize("hasAuthority('onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<StageTaskConfigDto>> updateStageTask(
            @PathVariable UUID taskId,
            @Valid @RequestBody StageTaskConfigRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Stage task updated", configService.updateStageTask(taskId, request, principal)));
    }

    @PutMapping("/stage-tasks/reorder")
    @PreAuthorize("hasAuthority('onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<List<StageTaskConfigDto>>> reorderStageTasks(
            @RequestParam(required = false) UUID stageId,
            @RequestBody ReorderIdsRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Stage tasks reordered", configService.reorderStageTasks(stageId, request)));
    }

    @DeleteMapping("/stage-tasks/{taskId}")
    @PreAuthorize("hasAuthority('onboarding.settings.delete')")
    public ResponseEntity<ApiResponse<Void>> deleteStageTask(@PathVariable UUID taskId) {
        configService.deleteStageTask(taskId);
        return ResponseEntity.ok(ApiResponse.ok("Stage task deleted", null));
    }

    // Form Fields
    @GetMapping("/form-fields")
    @PreAuthorize("hasAnyAuthority('onboarding.settings.view', 'onboarding.hires.view', 'onboarding.self.view')")
    public ResponseEntity<ApiResponse<List<FormFieldConfigDto>>> listFormFields(
            @RequestParam(defaultValue = "false") boolean activeOnly,
            @RequestParam(required = false) UUID templateId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(configService.listFormFields(activeOnly, templateId)));
    }

    @PostMapping("/form-fields")
    @PreAuthorize("hasAnyAuthority('onboarding.settings.create', 'onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<FormFieldConfigDto>> createFormField(
            @Valid @RequestBody FormFieldConfigRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Form field created", configService.createFormField(request)));
    }

    @PutMapping("/form-fields/{fieldId}")
    @PreAuthorize("hasAuthority('onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<FormFieldConfigDto>> updateFormField(
            @PathVariable UUID fieldId,
            @Valid @RequestBody FormFieldConfigRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Form field updated", configService.updateFormField(fieldId, request)));
    }

    @DeleteMapping("/form-fields/{fieldId}")
    @PreAuthorize("hasAuthority('onboarding.settings.delete')")
    public ResponseEntity<ApiResponse<Void>> deleteFormField(@PathVariable UUID fieldId) {
        configService.deleteFormField(fieldId);
        return ResponseEntity.ok(ApiResponse.ok("Form field deleted", null));
    }

    // Form Responses (accessible by HR and by the Employee)
    @GetMapping("/form-responses/{onboardingId}")
    @PreAuthorize("hasAnyAuthority('onboarding.hires.view', 'onboarding.self.view')")
    public ResponseEntity<ApiResponse<List<FormFieldResponseDto>>> getFormResponses(
            @PathVariable UUID onboardingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(configService.getFormResponsesForOnboarding(onboardingId, principal)));
    }

    @PutMapping("/form-responses/{onboardingId}")
    @PreAuthorize("hasAnyAuthority('onboarding.hires.edit', 'onboarding.self.view')")
    public ResponseEntity<ApiResponse<List<FormFieldResponseDto>>> saveFormResponses(
            @PathVariable UUID onboardingId,
            @RequestBody SaveFormResponsesRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Form responses saved", configService.saveFormResponses(onboardingId, request, principal)));
    }

    // Templates
    @GetMapping("/templates")
    @PreAuthorize("hasAnyAuthority('onboarding.settings.view', 'onboarding.dashboard.view', 'onboarding.hires.view')")
    public ResponseEntity<ApiResponse<List<OnboardingTemplateConfigDto>>> listTemplates() {
        return ResponseEntity.ok(ApiResponse.ok(configService.listTemplates()));
    }

    @PostMapping("/templates")
    @PreAuthorize("hasAnyAuthority('onboarding.settings.create', 'onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<OnboardingTemplateConfigDto>> createTemplate(
            @Valid @RequestBody OnboardingTemplateConfigRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Template created", configService.createTemplate(request, principal)));
    }

    @PutMapping("/templates/{templateId}")
    @PreAuthorize("hasAuthority('onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<OnboardingTemplateConfigDto>> updateTemplate(
            @PathVariable UUID templateId,
            @Valid @RequestBody OnboardingTemplateConfigRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Template updated", configService.updateTemplate(templateId, request, principal)));
    }

    @DeleteMapping("/templates/{templateId}")
    @PreAuthorize("hasAuthority('onboarding.settings.delete')")
    public ResponseEntity<ApiResponse<Void>> deleteTemplate(
            @PathVariable UUID templateId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        configService.deleteTemplate(templateId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Template deleted", null));
    }

    // Stage Progression & Reopening
    @GetMapping("/records/{onboardingId}/stage-progress")
    @PreAuthorize("hasAnyAuthority('onboarding.hires.view', 'onboarding.self.view')")
    public ResponseEntity<ApiResponse<List<StageProgressDto>>> getStageProgress(@PathVariable UUID onboardingId) {
        return ResponseEntity.ok(ApiResponse.ok(configService.getStageProgress(onboardingId)));
    }

    @PostMapping("/records/{onboardingId}/stages/{stageId}/reopen")
    @PreAuthorize("hasAnyAuthority('onboarding.hires.edit', 'onboarding.tasks.edit')")
    public ResponseEntity<ApiResponse<List<StageProgressDto>>> reopenStage(
            @PathVariable UUID onboardingId,
            @PathVariable UUID stageId,
            @Valid @RequestBody ReopenStageRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Stage reopened", configService.reopenStage(onboardingId, stageId, request, principal)));
    }

    // Separate Business Statuses & Employee Readiness
    @PutMapping("/records/{onboardingId}/statuses")
    @PreAuthorize("hasAnyAuthority('onboarding.hires.edit', 'onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<Void>> updateBusinessStatuses(
            @PathVariable UUID onboardingId,
            @RequestBody UpdateBusinessStatusesRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        configService.updateBusinessStatuses(onboardingId, request, principal);
        return ResponseEntity.ok(ApiResponse.ok("Statuses updated", null));
    }

    // Due Date Reminders
    @PostMapping("/reminders/run")
    @PreAuthorize("hasAnyAuthority('onboarding.hires.edit', 'onboarding.settings.edit')")
    public ResponseEntity<ApiResponse<ReminderRunResult>> runDueDateReminders() {
        return ResponseEntity.ok(ApiResponse.ok("Reminders processed", configService.runDueDateRemindersForCurrentCompany()));
    }
}
