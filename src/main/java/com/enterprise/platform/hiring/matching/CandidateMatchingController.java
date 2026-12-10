package com.enterprise.platform.hiring.matching;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.hiring.matching.dto.MatchingDtos.*;
import com.enterprise.platform.modulemanagement.RequiresModule;
import com.enterprise.platform.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/hiring/matching")
@RequiredArgsConstructor
@RequiresModule("HIRING")
@Tag(name = "AI Candidate Matching", description = "AI-powered candidate-to-job matching, scoring, comparison, and analysis history")
public class CandidateMatchingController {

    private final CandidateMatchingService matchingService;

    @GetMapping("/jobs")
    @PreAuthorize("hasAuthority('hiring.matching.view')")
    @Operation(summary = "List job openings with applicant and AI matching analysis status")
    public ResponseEntity<ApiResponse<List<JobMatchingOverviewDto>>> listJobsForMatching() {
        return ResponseEntity.ok(ApiResponse.ok(matchingService.listJobsForMatching()));
    }

    @PostMapping("/jobs/{jobId}/analyze")
    @PreAuthorize("hasAuthority('hiring.matching.run')")
    @Operation(summary = "Run AI candidate matching analysis for all applicants of a job opening")
    public ResponseEntity<ApiResponse<MatchingRunResultsDto>> analyzeJobCandidates(
            @PathVariable UUID jobId,
            @RequestBody(required = false) RunMatchingRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "AI candidate matching completed",
                matchingService.runMatchingForJob(jobId, request, principal)
        ));
    }

    @GetMapping("/jobs/{jobId}/results")
    @PreAuthorize("hasAuthority('hiring.matching.view')")
    @Operation(summary = "Get latest AI candidate matching results for a job opening")
    public ResponseEntity<ApiResponse<MatchingRunResultsDto>> getLatestResults(@PathVariable UUID jobId) {
        return ResponseEntity.ok(ApiResponse.ok(matchingService.getLatestRunResults(jobId)));
    }

    @GetMapping("/jobs/{jobId}/history")
    @PreAuthorize("hasAuthority('hiring.matching.view')")
    @Operation(summary = "List AI matching analysis run history for a job opening")
    public ResponseEntity<ApiResponse<List<MatchingRunDto>>> listRunHistory(@PathVariable UUID jobId) {
        return ResponseEntity.ok(ApiResponse.ok(matchingService.listRunHistory(jobId)));
    }

    @GetMapping("/runs/{runId}/results")
    @PreAuthorize("hasAuthority('hiring.matching.view')")
    @Operation(summary = "Get AI candidate matching results for a specific historical run")
    public ResponseEntity<ApiResponse<MatchingRunResultsDto>> getRunResults(@PathVariable UUID runId) {
        return ResponseEntity.ok(ApiResponse.ok(matchingService.getRunResults(runId)));
    }

    @GetMapping("/matches/{matchId}")
    @PreAuthorize("hasAuthority('hiring.matching.view')")
    @Operation(summary = "Get detailed AI matching analysis for a candidate")
    public ResponseEntity<ApiResponse<CandidateMatchDto>> getMatchDetail(@PathVariable UUID matchId) {
        return ResponseEntity.ok(ApiResponse.ok(matchingService.getMatchDetail(matchId)));
    }

    @PostMapping("/compare")
    @PreAuthorize("hasAuthority('hiring.matching.view')")
    @Operation(summary = "Compare multiple analyzed candidates side-by-side")
    public ResponseEntity<ApiResponse<List<CandidateMatchDto>>> compareCandidates(
            @Valid @RequestBody CompareCandidatesRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(matchingService.compareCandidates(request)));
    }

    @PutMapping("/matches/{matchId}/actions")
    @PreAuthorize("hasAuthority('hiring.matching.manage')")
    @Operation(summary = "Shortlist, move ATS stage, assign recruiter, or add internal notes for a matched candidate")
    public ResponseEntity<ApiResponse<CandidateMatchDto>> performHrAction(
            @PathVariable UUID matchId,
            @RequestBody MatchingHrActionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "HR action recorded",
                matchingService.performHrAction(matchId, request, principal)
        ));
    }

    @PostMapping("/matches/{matchId}/override")
    @PreAuthorize("hasAuthority('hiring.matching.manage')")
    @Operation(summary = "Override AI recommendation with a mandatory reason")
    public ResponseEntity<ApiResponse<CandidateMatchDto>> overrideRecommendation(
            @PathVariable UUID matchId,
            @Valid @RequestBody OverrideRecommendationRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "AI recommendation overridden",
                matchingService.overrideRecommendation(matchId, request, principal)
        ));
    }
}
