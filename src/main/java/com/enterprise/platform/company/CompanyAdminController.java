package com.enterprise.platform.company;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.company.dto.CompanyAdminDtos.*;
import com.enterprise.platform.company.dto.CompanyDtos.CompanyResponse;
import com.enterprise.platform.company.dto.CompanyDtos.UpdateCompanyProfileRequest;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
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
@RequestMapping("/api/v1/company")
@RequiredArgsConstructor
@Tag(name = "Company Administration", description = "Tenant-scoped company profile, users, and department management")
public class CompanyAdminController {

    private final CompanyService companyService;
    private final CompanyUserService companyUserService;

    @GetMapping("/profile")
    @PreAuthorize("hasRole('COMPANY_ADMIN') or hasAuthority('company.users.view')")
    @Operation(summary = "Get active company profile")
    public ResponseEntity<ApiResponse<CompanyResponse>> getProfile() {
        return ResponseEntity.ok(ApiResponse.ok(companyService.getCompanyById(TenantContext.requireCompanyId())));
    }

    @PutMapping("/profile")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    @Operation(summary = "Update active company profile")
    public ResponseEntity<ApiResponse<CompanyResponse>> updateProfile(
            @Valid @RequestBody UpdateCompanyProfileRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Company profile updated",
                companyService.updateOwnCompanyProfile(TenantContext.requireCompanyId(), request, principal)
        ));
    }

    @GetMapping("/users")
    @PreAuthorize("hasAuthority('company.users.view')")
    @Operation(summary = "List users belonging to the active company")
    public ResponseEntity<ApiResponse<List<CompanyUserResponse>>> listUsers() {
        return ResponseEntity.ok(ApiResponse.ok(companyUserService.listCompanyUsers()));
    }

    @PostMapping("/users/invite")
    @PreAuthorize("hasAuthority('company.users.create')")
    @Operation(summary = "Create or invite an HR or employee user into the active company")
    public ResponseEntity<ApiResponse<CompanyUserResponse>> inviteUser(
            @Valid @RequestBody InviteCompanyUserRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("User invited successfully", companyUserService.inviteUser(request, principal)));
    }

    @PutMapping("/users/{id}")
    @PreAuthorize("hasAuthority('company.users.manage')")
    @Operation(summary = "Update user roles or department within the active company")
    public ResponseEntity<ApiResponse<CompanyUserResponse>> updateUser(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateCompanyUserRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Company user updated",
                companyUserService.updateCompanyUser(id, request, principal)
        ));
    }

    @PutMapping("/users/{id}/status")
    @PreAuthorize("hasAuthority('company.users.manage')")
    @Operation(summary = "Activate or deactivate a company user membership")
    public ResponseEntity<ApiResponse<CompanyUserResponse>> updateUserStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateMembershipStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "User status updated",
                companyUserService.updateMembershipStatus(id, request.getStatus(), principal)
        ));
    }

    @GetMapping("/departments")
    @PreAuthorize("hasAuthority('company.users.view') or hasAuthority('company.departments.manage')")
    @Operation(summary = "List company departments")
    public ResponseEntity<ApiResponse<List<DepartmentResponse>>> listDepartments() {
        return ResponseEntity.ok(ApiResponse.ok(companyUserService.listDepartments()));
    }

    @PostMapping("/departments")
    @PreAuthorize("hasAuthority('company.departments.manage')")
    @Operation(summary = "Create a company department")
    public ResponseEntity<ApiResponse<DepartmentResponse>> createDepartment(
            @Valid @RequestBody DepartmentRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Department created", companyUserService.createDepartment(request, principal)));
    }

    @PutMapping("/departments/{id}")
    @PreAuthorize("hasAuthority('company.departments.manage')")
    @Operation(summary = "Update a company department")
    public ResponseEntity<ApiResponse<DepartmentResponse>> updateDepartment(
            @PathVariable UUID id,
            @Valid @RequestBody DepartmentRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Department updated",
                companyUserService.updateDepartment(id, request, principal)
        ));
    }
}
