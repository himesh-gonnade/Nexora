package com.enterprise.platform.hiring;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.common.PageResponse;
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
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.time.LocalDate;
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

    @GetMapping("/applications/search")
    @PreAuthorize("hasAuthority('hiring.applications.view')")
    @Operation(summary = "Search and filter candidate applications with pagination for the active company")
    public ResponseEntity<ApiResponse<PageResponse<ApplicationResponse>>> searchApplications(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) List<String> designations,
            @RequestParam(required = false) String preferredRole,
            @RequestParam(required = false) String currentCompany,
            @RequestParam(required = false) Integer minExperience,
            @RequestParam(required = false) Integer maxExperience,
            @RequestParam(required = false) Integer minRelevantExperience,
            @RequestParam(required = false) Integer maxRelevantExperience,
            @RequestParam(required = false) EmploymentType employmentTypePreference,
            @RequestParam(required = false) Double minCurrentCtc,
            @RequestParam(required = false) Double maxCurrentCtc,
            @RequestParam(required = false) Double minExpectedCtc,
            @RequestParam(required = false) Double maxExpectedCtc,
            @RequestParam(required = false) Boolean ctcNegotiable,
            @RequestParam(required = false) List<String> noticePeriods,
            @RequestParam(required = false) LocalDate earliestJoiningBefore,
            @RequestParam(required = false) Boolean servingNoticePeriod,
            @RequestParam(required = false) List<String> skills,
            @RequestParam(required = false) List<String> primarySkills,
            @RequestParam(required = false) String educationalQualification,
            @RequestParam(required = false) String specialization,
            @RequestParam(required = false) String certifications,
            @RequestParam(required = false) UUID jobId,
            @RequestParam(required = false) String jobCode,
            @RequestParam(required = false) String jobTitle,
            @RequestParam(required = false) List<ApplicationStage> stages,
            @RequestParam(required = false) String pipelineStageKey,
            @RequestParam(required = false) LocalDate appliedFrom,
            @RequestParam(required = false) LocalDate appliedTo,
            @RequestParam(required = false) LocalDate appliedDate,
            @RequestParam(required = false) Boolean today,
            @RequestParam(required = false) String customFieldsJson
    ) {
        LocalDate effectiveFrom = appliedFrom != null ? appliedFrom : appliedDate;
        LocalDate effectiveTo = appliedTo != null ? appliedTo : appliedDate;
        if (Boolean.TRUE.equals(today) && effectiveFrom == null && effectiveTo == null) {
            LocalDate companyToday = hiringService.getCompanyTodayDate();
            effectiveFrom = companyToday;
            effectiveTo = companyToday;
        }
        ApplicationFilterCriteria criteria = ApplicationFilterCriteria.builder()
                .search(search)
                .designations(designations)
                .preferredRole(preferredRole)
                .currentCompany(currentCompany)
                .minExperience(minExperience)
                .maxExperience(maxExperience)
                .minRelevantExperience(minRelevantExperience)
                .maxRelevantExperience(maxRelevantExperience)
                .employmentTypePreference(employmentTypePreference)
                .minCurrentCtc(minCurrentCtc)
                .maxCurrentCtc(maxCurrentCtc)
                .minExpectedCtc(minExpectedCtc)
                .maxExpectedCtc(maxExpectedCtc)
                .ctcNegotiable(ctcNegotiable)
                .noticePeriods(noticePeriods)
                .earliestJoiningBefore(earliestJoiningBefore)
                .servingNoticePeriod(servingNoticePeriod)
                .skills(skills)
                .primarySkills(primarySkills)
                .educationalQualification(educationalQualification)
                .specialization(specialization)
                .certifications(certifications)
                .jobId(jobId)
                .jobCode(jobCode)
                .jobTitle(jobTitle)
                .stages(stages)
                .pipelineStageKey(pipelineStageKey)
                .appliedFrom(effectiveFrom)
                .appliedTo(effectiveTo)
                .customFieldsJson(customFieldsJson)
                .build();
        return ResponseEntity.ok(ApiResponse.ok(hiringService.searchCompanyApplications(criteria, page, size)));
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

    @GetMapping("/interviews/availability")
    @PreAuthorize("hasAuthority('hiring.interviews.manage')")
    @Operation(summary = "Check interviewer availability and suggest alternative slots if conflicted")
    public ResponseEntity<ApiResponse<InterviewAvailabilityResponse>> checkInterviewAvailability(
            @RequestParam Instant scheduledAt,
            @RequestParam(required = false, defaultValue = "45") Integer durationMinutes,
            @RequestParam(required = false) String interviewerName,
            @RequestParam(required = false) String interviewerEmail,
            @RequestParam(required = false) UUID excludeInterviewId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(hiringService.checkInterviewAvailability(
                scheduledAt, durationMinutes, interviewerName, interviewerEmail, excludeInterviewId, principal
        )));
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

    @PostMapping(value = "/offers/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('hiring.offers.send')")
    @Operation(summary = "Upload a manual PDF offer letter and send it to a selected candidate")
    public ResponseEntity<ApiResponse<OfferResponse>> uploadOfferLetter(
            @RequestParam UUID applicationId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(required = false) String positionTitle,
            @RequestParam(required = false) String salaryOffered,
            @RequestParam(required = false) LocalDate startDate,
            @RequestParam(required = false) String notes,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Offer letter uploaded and sent",
                        hiringService.uploadOfferLetter(applicationId, file, positionTitle, salaryOffered, startDate, notes, principal)
                ));
    }

    @PutMapping(value = "/offers/{offerId}/replace", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('hiring.offers.send')")
    @Operation(summary = "Replace a pending/rejected offer letter with a new PDF version")
    public ResponseEntity<ApiResponse<OfferResponse>> replaceOfferLetter(
            @PathVariable UUID offerId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(required = false) String reason,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Offer letter replaced and candidate notified",
                hiringService.replaceOfferLetter(offerId, file, reason, principal)
        ));
    }

    @PostMapping("/offers/{offerId}/resend")
    @PreAuthorize("hasAuthority('hiring.offers.send')")
    @Operation(summary = "Resend notification for a pending offer letter")
    public ResponseEntity<ApiResponse<OfferResponse>> resendOffer(
            @PathVariable UUID offerId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Offer letter notification resent",
                hiringService.resendOfferNotification(offerId, principal)
        ));
    }

    @GetMapping("/offers/{offerId}/download")
    @PreAuthorize("hasAuthority('hiring.offers.send') or hasAuthority('hiring.applications.view')")
    @Operation(summary = "View or download a company-scoped offer letter")
    public ResponseEntity<byte[]> downloadCompanyOffer(
            @PathVariable UUID offerId,
            @RequestParam(defaultValue = "false") boolean inline
    ) {
        HiringService.ResumeFilePayload payload = hiringService.downloadCompanyOfferLetter(offerId);
        String disposition = inline ? "inline" : "attachment";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition + "; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }
}
