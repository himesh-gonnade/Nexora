package com.enterprise.platform.hiring;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.dto.HiringDtos.*;
import com.enterprise.platform.security.UserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/candidate")
@RequiredArgsConstructor
@PreAuthorize("hasRole('CANDIDATE')")
@Tag(name = "Candidate Portal", description = "Global candidate profile, job discovery, applications, interviews, and offers")
public class CandidateController {

    private final HiringService hiringService;
    private final CandidateNotificationService candidateNotificationService;
    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    @GetMapping("/profile")
    @Operation(summary = "Get personal candidate profile")
    public ResponseEntity<ApiResponse<CandidateProfileResponse>> getProfile(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.getCandidateProfile(principal)));
    }

    @PutMapping("/profile")
    @Operation(summary = "Update personal candidate profile and resume metadata")
    public ResponseEntity<ApiResponse<CandidateProfileResponse>> updateProfile(
            @Valid @RequestBody CandidateProfileRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Profile updated",
                hiringService.updateCandidateProfile(request, principal)
        ));
    }

    @PostMapping(value = "/profile/resume", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload candidate resume file (PDF, DOC, DOCX, max 5MB)")
    public ResponseEntity<ApiResponse<CandidateProfileResponse>> uploadResume(
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Resume uploaded",
                hiringService.uploadCandidateResume(file, principal)
        ));
    }

    @GetMapping("/profile/resume")
    @Operation(summary = "View or download candidate's uploaded resume file")
    public ResponseEntity<byte[]> downloadOwnResume(
            @RequestParam(defaultValue = "false") boolean inline,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        HiringService.ResumeFilePayload payload = hiringService.getCandidateResumeFile(principal);
        String disposition = inline ? "inline" : "attachment";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition + "; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @DeleteMapping("/profile/resume")
    @Operation(summary = "Remove candidate's uploaded resume file")
    public ResponseEntity<ApiResponse<CandidateProfileResponse>> deleteResume(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Resume removed",
                hiringService.deleteCandidateResume(principal)
        ));
    }

    @GetMapping("/jobs")
    @Operation(summary = "Browse published jobs across all companies")
    public ResponseEntity<ApiResponse<List<JobResponse>>> browseJobs() {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.listPublishedJobs()));
    }

    @PostMapping(value = "/jobs/{jobId}/apply", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Apply for a published job opening")
    public ResponseEntity<ApiResponse<ApplicationResponse>> apply(
            @PathVariable UUID jobId,
            @RequestBody(required = false) ApplyJobRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Application submitted", hiringService.applyForJob(jobId, request, principal)));
    }

    @PostMapping(value = "/jobs/{jobId}/apply", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Apply for a published job opening with an optional application-specific resume file")
    public ResponseEntity<ApiResponse<ApplicationResponse>> applyMultipart(
            @PathVariable UUID jobId,
            @RequestPart(value = "data", required = false) String dataJson,
            @RequestPart(value = "resume", required = false) MultipartFile resumeFile,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        ApplyJobRequest request = null;
        if (dataJson != null && !dataJson.isBlank()) {
            try {
                request = objectMapper.readValue(dataJson, ApplyJobRequest.class);
            } catch (Exception e) {
                throw ApiException.badRequest("Invalid application payload");
            }
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Application submitted", hiringService.applyForJob(jobId, request, resumeFile, principal)));
    }

    @GetMapping("/applications")
    @Operation(summary = "Track candidate's own job applications")
    public ResponseEntity<ApiResponse<List<ApplicationResponse>>> myApplications(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.listCandidateApplications(principal)));
    }

    @GetMapping("/applications/{applicationId}/resume")
    @Operation(summary = "View or download the exact resume submitted for a candidate's job application")
    public ResponseEntity<byte[]> downloadOwnApplicationResume(
            @PathVariable UUID applicationId,
            @RequestParam(defaultValue = "false") boolean inline,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        HiringService.ResumeFilePayload payload = hiringService.getCandidateApplicationResumeFile(applicationId, principal);
        String disposition = inline ? "inline" : "attachment";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition + "; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @GetMapping("/interviews")
    @Operation(summary = "View candidate's scheduled interviews")
    public ResponseEntity<ApiResponse<List<InterviewResponse>>> myInterviews(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.listCandidateInterviews(principal)));
    }

    @GetMapping("/offers")
    @Operation(summary = "View candidate's offer letters")
    public ResponseEntity<ApiResponse<List<OfferResponse>>> myOffers(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.listCandidateOffers(principal)));
    }

    @GetMapping("/offers/{offerId}/download")
    @Operation(summary = "View or download candidate's published offer letter")
    public ResponseEntity<byte[]> downloadOffer(
            @PathVariable UUID offerId,
            @RequestParam(defaultValue = "false") boolean inline,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        HiringService.ResumeFilePayload payload = hiringService.downloadCandidateOfferLetter(offerId, principal);
        String disposition = inline ? "inline" : "attachment";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition + "; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @PostMapping("/offers/{offerId}/accept")
    @Operation(summary = "Accept an offer letter (triggers employee onboarding)")
    public ResponseEntity<ApiResponse<OfferResponse>> acceptOffer(
            @PathVariable UUID offerId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Offer accepted",
                hiringService.respondToOffer(offerId, OfferStatus.ACCEPTED, null, principal)
        ));
    }

    @PostMapping("/offers/{offerId}/reject")
    @Operation(summary = "Reject an offer letter with a required rejection reason")
    public ResponseEntity<ApiResponse<OfferResponse>> rejectOffer(
            @PathVariable UUID offerId,
            @RequestBody(required = false) RespondOfferRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Offer rejected",
                hiringService.respondToOffer(
                        offerId,
                        OfferStatus.REJECTED,
                        request != null ? request.getRejectionReason() : null,
                        principal
                )
        ));
    }

    @PostMapping("/offers/{offerId}/decline")
    @Operation(summary = "Decline an offer letter (alias for reject, requires rejection reason)")
    public ResponseEntity<ApiResponse<OfferResponse>> declineOffer(
            @PathVariable UUID offerId,
            @RequestBody(required = false) RespondOfferRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Offer rejected",
                hiringService.respondToOffer(
                        offerId,
                        OfferStatus.REJECTED,
                        request != null ? request.getRejectionReason() : null,
                        principal
                )
        ));
    }

    @GetMapping("/notifications")
    @Operation(summary = "List candidate interview notifications")
    public ResponseEntity<ApiResponse<List<CandidateNotificationResponse>>> listNotifications(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(candidateNotificationService.listNotifications(principal)));
    }

    @GetMapping("/notifications/unread-count")
    @Operation(summary = "Get unread notification count for candidate")
    public ResponseEntity<ApiResponse<Long>> getUnreadNotificationCount(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(candidateNotificationService.getUnreadCount(principal)));
    }

    @PutMapping("/notifications/{id}/read")
    @Operation(summary = "Mark a candidate notification as read")
    public ResponseEntity<ApiResponse<CandidateNotificationResponse>> markNotificationRead(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Notification marked as read",
                candidateNotificationService.markAsRead(id, principal)
        ));
    }

    @PutMapping("/notifications/read-all")
    @Operation(summary = "Mark all candidate notifications as read")
    public ResponseEntity<ApiResponse<Void>> markAllNotificationsRead(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        candidateNotificationService.markAllAsRead(principal);
        return ResponseEntity.ok(ApiResponse.ok("All notifications marked as read", null));
    }
}
