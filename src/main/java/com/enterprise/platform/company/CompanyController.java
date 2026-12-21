package com.enterprise.platform.company;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.company.dto.CompanyDtos.*;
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
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/companies")
@RequiredArgsConstructor
@PreAuthorize("hasRole('SUPER_ADMIN')")
@Tag(name = "Company Management (Super Admin)", description = "Platform-level company registration, status, and admin assignment")
public class CompanyController {

    private final CompanyService companyService;

    @PostMapping
    @Operation(summary = "Register a new company tenant")
    public ResponseEntity<ApiResponse<CompanyResponse>> createCompany(
            @Valid @RequestBody CreateCompanyRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Company created successfully", companyService.createCompany(request, principal)));
    }

    @GetMapping
    @Operation(summary = "List all registered companies")
    public ResponseEntity<ApiResponse<List<CompanyResponse>>> listCompanies() {
        return ResponseEntity.ok(ApiResponse.ok(companyService.listAllCompanies()));
    }

    @GetMapping("/stats")
    @Operation(summary = "Get platform-wide company and user statistics")
    public ResponseEntity<ApiResponse<PlatformStatsResponse>> getPlatformStats() {
        return ResponseEntity.ok(ApiResponse.ok(companyService.getPlatformStats()));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get company details by ID")
    public ResponseEntity<ApiResponse<CompanyResponse>> getCompany(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(companyService.getCompanyById(id)));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update company details")
    public ResponseEntity<ApiResponse<CompanyResponse>> updateCompany(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateCompanyProfileRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Company updated successfully",
                companyService.updateCompany(id, request, principal)
        ));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Deactivate or delete a company")
    public ResponseEntity<ApiResponse<CompanyResponse>> deleteCompany(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Company deactivated to preserve historical tenant records",
                companyService.deleteOrDeactivateCompany(id, principal)
        ));
    }

    @PutMapping("/{id}/status")
    @Operation(summary = "Activate, deactivate, or suspend a company")
    public ResponseEntity<ApiResponse<CompanyResponse>> updateStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateCompanyStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Company status updated",
                companyService.updateCompanyStatus(id, request.getStatus(), principal)
        ));
    }

    @PostMapping("/{id}/admins")
    @Operation(summary = "Create or assign a Company Admin account for a company")
    public ResponseEntity<ApiResponse<Map<String, UUID>>> createCompanyAdmin(
            @PathVariable UUID id,
            @Valid @RequestBody CreateCompanyAdminRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UUID userId = companyService.createCompanyAdmin(id, request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Company Admin assigned successfully", Map.of("userId", userId)));
    }

    @GetMapping("/{id}/admins")
    @Operation(summary = "List present Company Admins for a company")
    public ResponseEntity<ApiResponse<List<CompanyAdminResponse>>> listCompanyAdmins(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(companyService.listCompanyAdmins(id)));
    }

    @PutMapping("/{id}/admins/{membershipId}")
    @Operation(summary = "Update a Company Admin's details for a company")
    public ResponseEntity<ApiResponse<CompanyAdminResponse>> updateCompanyAdmin(
            @PathVariable UUID id,
            @PathVariable UUID membershipId,
            @Valid @RequestBody UpdateCompanyAdminRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Company Admin updated successfully",
                companyService.updateCompanyAdmin(id, membershipId, request, principal)
        ));
    }

    @DeleteMapping("/{id}/admins/{membershipId}")
    @Operation(summary = "Remove a Company Admin from a company")
    public ResponseEntity<ApiResponse<Void>> deleteCompanyAdmin(
            @PathVariable UUID id,
            @PathVariable UUID membershipId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        companyService.deleteCompanyAdmin(id, membershipId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Company Admin removed successfully", null));
    }
}
