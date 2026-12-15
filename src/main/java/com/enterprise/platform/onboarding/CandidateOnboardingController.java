package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.onboarding.dto.OnboardingDtos.*;
import com.enterprise.platform.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/candidate/onboarding")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
@Tag(name = "Employee Self-Service Onboarding", description = "Self-service onboarding portal strictly scoped to the authenticated new hire")
public class CandidateOnboardingController {

    private final OnboardingOpsService opsService;

    @GetMapping
    @Operation(summary = "Get all onboarding records belonging to the authenticated user")
    public ResponseEntity<ApiResponse<List<SelfServiceOnboardingResponse>>> getMyOnboardings(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(opsService.getMyOnboardings(principal)));
    }

    @PutMapping("/{onboardingId}/profile")
    @Operation(summary = "Update personal onboarding profile")
    public ResponseEntity<ApiResponse<EmployeeOnboardingProfileDto>> updateMyProfile(
            @PathVariable UUID onboardingId,
            @RequestBody UpdateEmployeeProfileRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Profile updated", opsService.updateMyProfile(onboardingId, request, principal)));
    }

    @PostMapping(value = "/{onboardingId}/documents/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload verification document for own onboarding")
    public ResponseEntity<ApiResponse<OnboardingDocumentDto>> uploadMyDocument(
            @PathVariable UUID onboardingId,
            @RequestParam(required = false) UUID documentId,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String documentName,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Document uploaded",
                opsService.uploadMyDocument(onboardingId, documentId, category, documentName, file, principal)));
    }

    @GetMapping("/documents/{documentId}/download")
    @Operation(summary = "Download own uploaded onboarding document")
    public ResponseEntity<byte[]> downloadMyDocument(
            @PathVariable UUID documentId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        OnboardingOpsService.FilePayload payload = opsService.downloadMyDocument(documentId, principal);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @PostMapping("/agreements/{signatureId}/sign")
    @Operation(summary = "Sign assigned agreement via e-signature integration")
    public ResponseEntity<ApiResponse<AgreementSignatureDto>> signMyAgreement(
            @PathVariable UUID signatureId,
            @RequestBody(required = false) ESignatureRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Agreement signed", opsService.signMyAgreement(signatureId, request, principal)));
    }

    @GetMapping("/agreements/{signatureId}/download")
    @Operation(summary = "Download own agreement or signed receipt")
    public ResponseEntity<byte[]> downloadMyAgreement(
            @PathVariable UUID signatureId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        OnboardingOpsService.FilePayload payload = opsService.downloadMySignedAgreement(signatureId, principal);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @PutMapping("/{onboardingId}/payroll")
    @Operation(summary = "Submit own bank, PAN, and tax declaration details")
    public ResponseEntity<ApiResponse<PayrollOnboardingDto>> updateMyPayroll(
            @PathVariable UUID onboardingId,
            @RequestBody UpdatePayrollRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Payroll & bank details submitted", opsService.updateMyPayroll(onboardingId, request, principal)));
    }

    @PostMapping("/{onboardingId}/bank-change-request")
    @Operation(summary = "Request permission to modify verified bank details")
    public ResponseEntity<ApiResponse<BankChangeRequestDto>> requestBankChange(
            @PathVariable UUID onboardingId,
            @Valid @RequestBody CreateBankChangeRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Bank change request submitted", opsService.requestBankChange(onboardingId, request, principal)));
    }

    @GetMapping("/{onboardingId}/bank-history")
    @Operation(summary = "View own bank change requests and verification history")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getMyBankHistory(
            @PathVariable UUID onboardingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(Map.of(
                "changeRequests", opsService.listBankChangeRequests(onboardingId, principal, false),
                "verificationHistory", opsService.listBankVerificationHistory(onboardingId, principal, false)
        )));
    }

    @PostMapping("/assets/{assetId}/acknowledge")
    @Operation(summary = "Acknowledge receipt of an allocated IT asset")
    public ResponseEntity<ApiResponse<AssetAllocationDto>> acknowledgeMyAsset(
            @PathVariable UUID assetId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Asset receipt acknowledged", opsService.acknowledgeMyAsset(assetId, principal)));
    }

    @PutMapping("/tasks/{taskId}/status")
    @Operation(summary = "Update status of own self-service onboarding task")
    public ResponseEntity<ApiResponse<OnboardingTaskResponse>> updateMyTaskStatus(
            @PathVariable UUID taskId,
            @Valid @RequestBody UpdateOnboardingTaskStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Task updated", opsService.updateMyTaskStatus(taskId, request.getStatus(), principal)));
    }

    @PostMapping("/orientation/{sessionId}/feedback")
    @Operation(summary = "Submit feedback for an orientation session")
    public ResponseEntity<ApiResponse<OrientationSessionDto>> submitOrientationFeedback(
            @PathVariable UUID sessionId,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String feedback = body.get("feedback") != null ? body.get("feedback").toString() : null;
        Integer rating = body.get("rating") instanceof Number n ? n.intValue() : null;
        return ResponseEntity.ok(ApiResponse.ok("Feedback submitted", opsService.submitMyOrientationFeedback(sessionId, feedback, rating, principal)));
    }

    @PostMapping("/training/{trainingId}/complete")
    @Operation(summary = "Mark assigned training as completed")
    public ResponseEntity<ApiResponse<TrainingAssignmentDto>> completeMyTraining(
            @PathVariable UUID trainingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Training completed", opsService.completeMyTraining(trainingId, principal)));
    }

    @PostMapping("/notifications/{notificationId}/read")
    @Operation(summary = "Mark onboarding notification as read")
    public ResponseEntity<ApiResponse<Void>> markNotificationRead(
            @PathVariable UUID notificationId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        opsService.markNotificationRead(notificationId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Notification marked as read", null));
    }
}
