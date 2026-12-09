package com.enterprise.platform.hiring;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.hiring.dto.HiringDtos.*;
import com.enterprise.platform.modulemanagement.RequiresModule;
import com.enterprise.platform.security.UserPrincipal;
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

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/hiring")
@RequiredArgsConstructor
@RequiresModule("HIRING")
@Tag(name = "Hiring & Recruitment (HR)", description = "Company-scoped job openings, applications, interviews, and offers")
public class HiringController {

    private final HiringService hiringService;

    @GetMapping("/jobs")
    @PreAuthorize("hasAuthority('hiring.jobs.view')")
    @Operation(summary = "List job openings for the active company")
    public ResponseEntity<ApiResponse<List<JobResponse>>> listJobs() {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.listCompanyJobs()));
    }

    @GetMapping("/jobs/{id}")
    @PreAuthorize("hasAuthority('hiring.jobs.view')")
    @Operation(summary = "Get job opening details by ID for the active company")
    public ResponseEntity<ApiResponse<JobResponse>> getJob(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.getCompanyJob(id)));
    }

    @PostMapping("/jobs")
    @PreAuthorize("hasAuthority('hiring.jobs.create')")
    @Operation(summary = "Create a new job opening")
    public ResponseEntity<ApiResponse<JobResponse>> createJob(
            @Valid @RequestBody CreateJobRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Job opening created", hiringService.createJob(request, principal)));
    }

    @PutMapping("/jobs/{id}")
    @PreAuthorize("hasAuthority('hiring.jobs.update')")
    @Operation(summary = "Update a job opening")
    public ResponseEntity<ApiResponse<JobResponse>> updateJob(
            @PathVariable UUID id,
            @Valid @RequestBody CreateJobRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Job opening updated", hiringService.updateJob(id, request, principal)));
    }

    @PutMapping("/jobs/{id}/status")
    @PreAuthorize("hasAuthority('hiring.jobs.update')")
    @Operation(summary = "Publish or close a job opening")
    public ResponseEntity<ApiResponse<JobResponse>> updateJobStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateJobStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Job status updated",
                hiringService.updateJobStatus(id, request.getStatus(), principal)
        ));
    }

    @PutMapping("/jobs/{id}/pipeline")
    @PreAuthorize("hasAuthority('hiring.jobs.update') or hasAuthority('hiring.applications.manage')")
    @Operation(summary = "Update the flexible selection process pipeline for a job opening")
    public ResponseEntity<ApiResponse<JobResponse>> updateJobPipeline(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateJobPipelineRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Selection pipeline updated",
                hiringService.updateJobPipeline(id, request, principal)
        ));
    }

    @DeleteMapping("/jobs/{id}")
    @PreAuthorize("hasAuthority('hiring.jobs.delete')")
    @Operation(summary = "Delete a job opening")
    public ResponseEntity<ApiResponse<Void>> deleteJob(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        hiringService.deleteJob(id, principal);
        return ResponseEntity.ok(ApiResponse.ok("Job opening deleted", null));
    }

    @GetMapping("/applications")
    @PreAuthorize("hasAuthority('hiring.applications.view')")
    @Operation(summary = "List candidate applications for the active company")
    public ResponseEntity<ApiResponse<List<ApplicationResponse>>> listApplications() {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.listCompanyApplications()));
    }

    @GetMapping("/applications/{id}")
    @PreAuthorize("hasAuthority('hiring.applications.view')")
    @Operation(summary = "Get candidate application details by ID for the active company")
    public ResponseEntity<ApiResponse<ApplicationResponse>> getApplication(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.getCompanyApplication(id)));
    }

    @PutMapping("/applications/{id}/stage")
    @PreAuthorize("hasAuthority('hiring.applications.manage')")
    @Operation(summary = "Update application recruitment stage (screening, shortlist, select, reject)")
    public ResponseEntity<ApiResponse<ApplicationResponse>> updateApplicationStage(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateApplicationStageRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Application stage updated",
                hiringService.updateApplicationStage(id, request, principal)
        ));
    }

    @DeleteMapping("/applications/{id}")
    @PreAuthorize("hasAuthority('hiring.applications.manage')")
    @Operation(summary = "Delete a candidate application")
    public ResponseEntity<ApiResponse<Void>> deleteApplication(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        hiringService.deleteApplication(id, principal);
        return ResponseEntity.ok(ApiResponse.ok("Candidate application deleted", null));
    }

    @GetMapping("/applications/{id}/resume")
    @PreAuthorize("hasAuthority('hiring.applications.view')")
    @Operation(summary = "Download candidate's uploaded resume for an application")
    public ResponseEntity<byte[]> downloadApplicationResume(@PathVariable UUID id) {
        HiringService.ResumeFilePayload payload = hiringService.getApplicationResumeFile(id);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @GetMapping("/interviews")
    @PreAuthorize("hasAuthority('hiring.interviews.manage')")
    @Operation(summary = "List scheduled interviews for the active company")
    public ResponseEntity<ApiResponse<List<InterviewResponse>>> listInterviews() {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.listCompanyInterviews()));
    }

    @GetMapping("/interviews/{id}")
    @PreAuthorize("hasAuthority('hiring.interviews.manage')")
    @Operation(summary = "Get interview details by ID for the active company")
    public ResponseEntity<ApiResponse<InterviewResponse>> getInterview(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.getCompanyInterview(id)));
    }

    @PostMapping("/interviews")
    @PreAuthorize("hasAuthority('hiring.interviews.manage')")
    @Operation(summary = "Schedule an interview for a candidate application")
    public ResponseEntity<ApiResponse<InterviewResponse>> scheduleInterview(
            @Valid @RequestBody ScheduleInterviewRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Interview scheduled", hiringService.scheduleInterview(request, principal)));
    }

    @PutMapping("/interviews/{id}/reschedule")
    @PreAuthorize("hasAuthority('hiring.interviews.manage')")
    @Operation(summary = "Reschedule an existing interview")
    public ResponseEntity<ApiResponse<InterviewResponse>> rescheduleInterview(
            @PathVariable UUID id,
            @Valid @RequestBody RescheduleInterviewRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Interview rescheduled",
                hiringService.rescheduleInterview(id, request, principal)
        ));
    }

    @PutMapping("/interviews/{id}/cancel")
    @PreAuthorize("hasAuthority('hiring.interviews.manage')")
    @Operation(summary = "Cancel an existing interview")
    public ResponseEntity<ApiResponse<InterviewResponse>> cancelInterview(
            @PathVariable UUID id,
            @RequestBody(required = false) CancelInterviewRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Interview cancelled",
                hiringService.cancelInterview(id, request != null ? request.getReason() : null, principal)
        ));
    }

    @DeleteMapping("/interviews/{id}")
    @PreAuthorize("hasAuthority('hiring.interviews.manage')")
    @Operation(summary = "Delete an interview record")
    public ResponseEntity<ApiResponse<Void>> deleteInterview(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        hiringService.deleteInterview(id, principal);
        return ResponseEntity.ok(ApiResponse.ok("Interview deleted", null));
    }

    @PutMapping("/interviews/{id}/feedback")
    @PreAuthorize("hasAuthority('hiring.interviews.manage')")
    @Operation(summary = "Record interview feedback and status")
    public ResponseEntity<ApiResponse<InterviewResponse>> recordFeedback(
            @PathVariable UUID id,
            @Valid @RequestBody InterviewFeedbackRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Interview feedback recorded",
                hiringService.recordInterviewFeedback(id, request, principal)
        ));
    }

    @GetMapping("/offers")
    @PreAuthorize("hasAuthority('hiring.offers.send') or hasAuthority('hiring.applications.view')")
    @Operation(summary = "List offer letters issued by the active company")
    public ResponseEntity<ApiResponse<List<OfferResponse>>> listOffers() {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.listCompanyOffers()));
    }

    @PostMapping("/offers")
    @PreAuthorize("hasAuthority('hiring.offers.send')")
    @Operation(summary = "Generate and send an offer letter to a candidate")
    public ResponseEntity<ApiResponse<OfferResponse>> sendOffer(
            @Valid @RequestBody SendOfferRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Offer letter sent", hiringService.sendOffer(request, principal)));
    }
}
