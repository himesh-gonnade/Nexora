package com.enterprise.platform.modulemanagement;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.modulemanagement.dto.ModuleDtos.*;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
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
@RequiredArgsConstructor
@Tag(name = "Module Management", description = "Platform and company-level SaaS module assignment and activation")
public class ModuleController {

    private final ModuleService moduleService;

    @GetMapping("/api/v1/modules")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "List all available platform modules (Super Admin)")
    public ResponseEntity<ApiResponse<List<ModuleResponse>>> listAllModules() {
        return ResponseEntity.ok(ApiResponse.ok(moduleService.listAllModules()));
    }

    @PostMapping("/api/v1/modules")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "Create a custom platform module (Super Admin)")
    public ResponseEntity<ApiResponse<ModuleResponse>> createCustomModule(
            @Valid @RequestBody CreateModuleRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(org.springframework.http.HttpStatus.CREATED)
                .body(ApiResponse.ok("Custom module created", moduleService.createCustomModule(request, principal)));
    }

    @GetMapping("/api/v1/companies/{id}/modules")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "List modules assigned to a specific company (Super Admin)")
    public ResponseEntity<ApiResponse<List<CompanyModuleResponse>>> listModulesForCompany(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(moduleService.listCompanyModules(id)));
    }

    @PostMapping("/api/v1/companies/{id}/modules")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "Assign modules to a company (Super Admin)")
    public ResponseEntity<ApiResponse<List<CompanyModuleResponse>>> assignModules(
            @PathVariable UUID id,
            @Valid @RequestBody AssignModulesRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Modules assigned successfully",
                moduleService.assignModulesToCompany(id, request, principal)
        ));
    }

    @DeleteMapping("/api/v1/companies/{id}/modules/{companyModuleId}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "Remove an assigned module from a company (Super Admin)")
    public ResponseEntity<ApiResponse<Void>> removeModuleFromCompany(
            @PathVariable UUID id,
            @PathVariable UUID companyModuleId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        moduleService.removeModuleFromCompany(id, companyModuleId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Module removed from company", null));
    }

    @GetMapping("/api/v1/company/modules")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "List modules assigned to the active company")
    public ResponseEntity<ApiResponse<List<CompanyModuleResponse>>> listOwnCompanyModules() {
        return ResponseEntity.ok(ApiResponse.ok(moduleService.listCompanyModules(TenantContext.requireCompanyId())));
    }

    @PutMapping("/api/v1/company/modules/{id}/status")
    @PreAuthorize("hasAuthority('company.modules.manage')")
    @Operation(summary = "Enable or disable an assigned module for the active company")
    public ResponseEntity<ApiResponse<CompanyModuleResponse>> updateModuleStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateModuleStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Module status updated",
                moduleService.updateCompanyModuleStatus(id, request.getEnabled(), principal)
        ));
    }
}
