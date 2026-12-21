package com.enterprise.platform.hiring;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.hiring.dto.EmployeeConversionDtos.*;
import com.enterprise.platform.modulemanagement.RequiresModule;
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
@RequestMapping("/api/v1/hiring/conversions")
@RequiredArgsConstructor
@RequiresModule("HIRING")
@Tag(name = "Employee Conversion", description = "Convert offer-accepted candidates into official company employees")
public class EmployeeConversionController {

    private final EmployeeConversionService conversionService;

    @GetMapping("/options")
    @PreAuthorize("hasAuthority('hiring.conversion.view') or hasAuthority('hiring.conversion.manage')")
    @Operation(summary = "Get departments, roles, permissions, and reporting managers for employee conversion")
    public ResponseEntity<ApiResponse<ConversionOptionsResponse>> getConversionOptions() {
        return ResponseEntity.ok(ApiResponse.ok(conversionService.getConversionOptions()));
    }

    @GetMapping
    @PreAuthorize("hasAuthority('hiring.conversion.view')")
    @Operation(summary = "List accepted offers ready for or converted to employee accounts")
    public ResponseEntity<ApiResponse<List<ConversionCandidateSummary>>> listConversionCandidates() {
        return ResponseEntity.ok(ApiResponse.ok(conversionService.listConversionCandidates()));
    }

    @GetMapping("/eligible-candidates")
    @PreAuthorize("hasAuthority('hiring.conversion.view') or hasAuthority('hiring.conversion.manage')")
    @Operation(summary = "List selected / offer-accepted candidates from the Candidate Module eligible for employee conversion")
    public ResponseEntity<ApiResponse<List<EligibleCandidateDto>>> listEligibleCandidates() {
        return ResponseEntity.ok(ApiResponse.ok(conversionService.listEligibleCandidatesForConversion()));
    }

    @PostMapping("/from-candidate/{candidateId}/convert")
    @PreAuthorize("hasAuthority('hiring.conversion.manage')")
    @Operation(summary = "Convert an eligible selected candidate from the Candidate Module into an official employee account")
    public ResponseEntity<ApiResponse<ConvertCandidateResponse>> convertDirectCandidate(
            @PathVariable UUID candidateId,
            @Valid @RequestBody ConvertCandidateRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Employee account created and activation link sent",
                        conversionService.convertDirectCandidateToEmployee(candidateId, request, principal)
                ));
    }

    @GetMapping("/{offerId}")
    @PreAuthorize("hasAuthority('hiring.conversion.view')")
    @Operation(summary = "Get candidate & offer details for employee conversion")
    public ResponseEntity<ApiResponse<ConversionCandidateSummary>> getConversionCandidate(@PathVariable UUID offerId) {
        return ResponseEntity.ok(ApiResponse.ok(conversionService.getConversionCandidate(offerId)));
    }

    @PostMapping("/{offerId}/convert")
    @PreAuthorize("hasAuthority('hiring.conversion.manage')")
    @Operation(summary = "Create official employee account from an accepted offer")
    public ResponseEntity<ApiResponse<ConvertCandidateResponse>> convertCandidate(
            @PathVariable UUID offerId,
            @Valid @RequestBody ConvertCandidateRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Employee account created and activation link sent",
                        conversionService.convertCandidateToEmployee(offerId, request, principal)
                ));
    }

    @PostMapping("/{offerId}/resend-activation")
    @PreAuthorize("hasAuthority('hiring.conversion.manage')")
    @Operation(summary = "Resend account activation link to the employee's personal email")
    public ResponseEntity<ApiResponse<ConvertCandidateResponse>> resendActivation(
            @PathVariable UUID offerId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Activation link resent",
                conversionService.resendActivationLink(offerId, principal)
        ));
    }
}
