package com.enterprise.platform.role;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.role.dto.RoleDtos.*;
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
@RequestMapping("/api/v1/company")
@RequiredArgsConstructor
@Tag(name = "Roles & Permissions", description = "Company-scoped dynamic RBAC role and permission management")
public class RoleController {

    private final RoleService roleService;

    @GetMapping("/roles")
    @PreAuthorize("hasAuthority('company.roles.manage') or hasAuthority('company.users.view')")
    @Operation(summary = "List all roles for the active company")
    public ResponseEntity<ApiResponse<List<RoleResponse>>> listRoles() {
        return ResponseEntity.ok(ApiResponse.ok(roleService.listCompanyRoles()));
    }

    @PostMapping("/roles")
    @PreAuthorize("hasAuthority('company.roles.manage')")
    @Operation(summary = "Create a custom role for the active company")
    public ResponseEntity<ApiResponse<RoleResponse>> createRole(
            @Valid @RequestBody CreateRoleRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Role created successfully", roleService.createRole(request, principal)));
    }

    @PutMapping("/roles/{id}")
    @PreAuthorize("hasAuthority('company.roles.manage')")
    @Operation(summary = "Update a role in the active company")
    public ResponseEntity<ApiResponse<RoleResponse>> updateRole(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateRoleRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Role updated", roleService.updateRole(id, request, principal)));
    }

    @DeleteMapping("/roles/{id}")
    @PreAuthorize("hasAuthority('company.roles.manage')")
    @Operation(summary = "Delete a custom role in the active company")
    public ResponseEntity<ApiResponse<Void>> deleteRole(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        roleService.deleteRole(id, principal);
        return ResponseEntity.ok(ApiResponse.ok("Role deleted", null));
    }

    @GetMapping("/permissions")
    @PreAuthorize("hasAuthority('company.roles.manage')")
    @Operation(summary = "List all assignable company permissions")
    public ResponseEntity<ApiResponse<List<PermissionResponse>>> listPermissions() {
        return ResponseEntity.ok(ApiResponse.ok(roleService.listCompanyPermissions()));
    }

    @PutMapping("/roles/{id}/permissions")
    @PreAuthorize("hasAuthority('company.roles.manage')")
    @Operation(summary = "Replace permissions assigned to a company role")
    public ResponseEntity<ApiResponse<RoleResponse>> updateRolePermissions(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateRolePermissionsRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Role permissions updated",
                roleService.updateRolePermissions(id, request, principal)
        ));
    }
}
