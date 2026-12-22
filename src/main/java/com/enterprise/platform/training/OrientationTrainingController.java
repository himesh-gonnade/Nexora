package com.enterprise.platform.training;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.modulemanagement.RequiresAnyModule;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.training.OrientationTrainingDtos.*;
import com.enterprise.platform.training.OrientationTrainingSession.SessionStatus;
import com.enterprise.platform.training.OrientationTrainingSession.SessionType;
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
@RequestMapping("/api/v1/orientation-training")
@RequiredArgsConstructor
@RequiresAnyModule({"ONBOARDING", "WORKFORCE"})
@Tag(name = "Orientation & Training Sessions", description = "HR-managed and Employee self-service Orientation & Training sessions")
public class OrientationTrainingController {

    private final OrientationTrainingService service;

    @GetMapping("/my-sessions")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<List<OrientationTrainingSessionDto>>> listMySessions(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(service.listMySessions(principal)));
    }

    @GetMapping("/employees")
    @PreAuthorize("hasAnyAuthority('onboarding.orientation.view','onboarding.orientation.create','workforce.attendance.manage','workforce.projects.manage','company.users.view')")
    public ResponseEntity<ApiResponse<List<AssignedEmployeeDto>>> listAssignableEmployees() {
        return ResponseEntity.ok(ApiResponse.ok(service.listAssignableEmployees()));
    }

    @GetMapping("/sessions")
    @PreAuthorize("hasAnyAuthority('onboarding.orientation.view','onboarding.orientation.create','workforce.attendance.manage','workforce.projects.manage','company.users.view')")
    public ResponseEntity<ApiResponse<List<OrientationTrainingSessionDto>>> listCompanySessions(
            @RequestParam(required = false) SessionType sessionType,
            @RequestParam(required = false) SessionStatus status) {
        return ResponseEntity.ok(ApiResponse.ok(service.listCompanySessions(sessionType, status)));
    }

    @PostMapping("/sessions")
    @PreAuthorize("hasAnyAuthority('onboarding.orientation.create','workforce.attendance.manage','workforce.projects.manage')")
    public ResponseEntity<ApiResponse<OrientationTrainingSessionDto>> createSession(
            @Valid @RequestBody SaveOrientationTrainingSessionRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Session scheduled", service.createSession(req, principal)));
    }

    @PutMapping("/sessions/{sessionId}")
    @PreAuthorize("hasAnyAuthority('onboarding.orientation.create','workforce.attendance.manage','workforce.projects.manage')")
    public ResponseEntity<ApiResponse<OrientationTrainingSessionDto>> updateSession(
            @PathVariable UUID sessionId,
            @Valid @RequestBody SaveOrientationTrainingSessionRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Session updated", service.updateSession(sessionId, req, principal)));
    }

    @PostMapping("/sessions/{sessionId}/cancel")
    @PreAuthorize("hasAnyAuthority('onboarding.orientation.create','workforce.attendance.manage','workforce.projects.manage')")
    public ResponseEntity<ApiResponse<OrientationTrainingSessionDto>> cancelSession(
            @PathVariable UUID sessionId,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Session cancelled", service.cancelSession(sessionId, principal)));
    }

    @DeleteMapping("/sessions/{sessionId}")
    @PreAuthorize("hasAnyAuthority('onboarding.orientation.create','workforce.attendance.manage','workforce.projects.manage')")
    public ResponseEntity<ApiResponse<Void>> deleteSession(@PathVariable UUID sessionId) {
        service.deleteSession(sessionId);
        return ResponseEntity.ok(ApiResponse.ok("Session deleted", null));
    }
}
