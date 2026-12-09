package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.modulemanagement.RequiresModule;
import com.enterprise.platform.onboarding.dto.OnboardingDtos.*;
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

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/company/onboarding")
@RequiredArgsConstructor
@RequiresModule("ONBOARDING")
@Tag(name = "Employee Onboarding", description = "Company-scoped employee onboarding workflows triggered by offer acceptance")
public class OnboardingController {

    private final OnboardingService onboardingService;

    @GetMapping
    @PreAuthorize("hasAuthority('onboarding.tasks.view')")
    @Operation(summary = "List onboarding records and tasks for the active company")
    public ResponseEntity<ApiResponse<List<OnboardingRecordResponse>>> listOnboardings() {
        return ResponseEntity.ok(ApiResponse.ok(onboardingService.listCompanyOnboardings()));
    }

    @PostMapping("/{onboardingId}/tasks")
    @PreAuthorize("hasAuthority('onboarding.tasks.manage')")
    @Operation(summary = "Add a custom task to an onboarding record")
    public ResponseEntity<ApiResponse<OnboardingTaskResponse>> addTask(
            @PathVariable UUID onboardingId,
            @Valid @RequestBody CreateOnboardingTaskRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Onboarding task added", onboardingService.addTask(onboardingId, request, principal)));
    }

    @PutMapping("/tasks/{taskId}/status")
    @PreAuthorize("hasAuthority('onboarding.tasks.manage')")
    @Operation(summary = "Update an onboarding task status")
    public ResponseEntity<ApiResponse<OnboardingTaskResponse>> updateTaskStatus(
            @PathVariable UUID taskId,
            @Valid @RequestBody UpdateOnboardingTaskStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Onboarding task updated",
                onboardingService.updateTaskStatus(taskId, request.getStatus(), principal)
        ));
    }
}
