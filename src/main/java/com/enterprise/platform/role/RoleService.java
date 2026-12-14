package com.enterprise.platform.role;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.permission.Permission;
import com.enterprise.platform.permission.PermissionRepository;
import com.enterprise.platform.permission.PermissionScope;
import com.enterprise.platform.role.dto.RoleDtos.*;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RoleService {

    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;
    private final CompanyRepository companyRepository;
    private final AuditService auditService;

    private static final List<String> DEFAULT_COMPANY_ROLE_CODES = List.of(
            "COMPANY_ADMIN", "HR_MANAGER", "RECRUITER", "MANAGER",
            "TEAM_LEAD", "EMPLOYEE", "FINANCE_MANAGER", "IT_ADMIN"
    );

    @Transactional
    public List<RoleResponse> listCompanyRoles() {
        UUID companyId = TenantContext.requireCompanyId();
        ensureDefaultRolesExist(companyId);
        return roleRepository.findAllByCompanyId(companyId).stream()
                .map(r -> roleRepository.findByIdWithPermissions(r.getId()).orElse(r))
                .map(this::toRoleResponse)
                .toList();
    }

    private void ensureDefaultRolesExist(UUID companyId) {
        Company company = companyRepository.findById(companyId).orElse(null);
        if (company == null) return;
        for (String code : DEFAULT_COMPANY_ROLE_CODES) {
            if (roleRepository.findByCodeAndCompanyId(code, companyId).isEmpty()) {
                roleRepository.findByCodeAndCompanyIsNull(code).ifPresent(template -> {
                    Role loaded = roleRepository.findByIdWithPermissions(template.getId()).orElse(template);
                    roleRepository.save(Role.builder()
                            .company(company)
                            .name(loaded.getName())
                            .code(loaded.getCode())
                            .scope(RoleScope.COMPANY)
                            .system(loaded.isSystem())
                            .description(loaded.getDescription())
                            .permissions(new java.util.HashSet<>(loaded.getPermissions()))
                            .build());
                });
            }
        }
    }

    @Transactional
    public RoleResponse createRole(CreateRoleRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));

        String code = (request.getCode() != null && !request.getCode().isBlank()
                ? request.getCode()
                : request.getName())
                .trim()
                .toUpperCase(Locale.ROOT)
                .replaceAll("[^A-Z0-9]+", "_");

        if (roleRepository.findByCodeAndCompanyId(code, companyId).isPresent()) {
            throw ApiException.conflict("Role with code '" + code + "' already exists in this company");
        }

        Set<Permission> permissions = resolveCompanyPermissions(request.getPermissionIds());

        Role role = Role.builder()
                .company(company)
                .name(request.getName().trim())
                .code(code)
                .scope(RoleScope.COMPANY)
                .system(false)
                .description(request.getDescription())
                .permissions(permissions)
                .build();

        Role saved = roleRepository.save(role);

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "ROLE_CREATED",
                "ROLE",
                saved.getId().toString(),
                "Created custom role " + saved.getName(),
                null
        );

        return toRoleResponse(saved);
    }

    @Transactional
    public RoleResponse updateRole(UUID roleId, UpdateRoleRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Role role = loadCompanyRole(roleId, companyId);

        role.setName(request.getName().trim());
        role.setDescription(request.getDescription());
        Role saved = roleRepository.save(role);

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "ROLE_UPDATED",
                "ROLE",
                saved.getId().toString(),
                "Updated role " + saved.getName(),
                null
        );

        return toRoleResponse(saved);
    }

    @Transactional
    public void deleteRole(UUID roleId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Role role = loadCompanyRole(roleId, companyId);
        if (role.isSystem()) {
            throw ApiException.badRequest("System roles cannot be deleted");
        }
        roleRepository.delete(role);
        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "ROLE_DELETED",
                "ROLE",
                roleId.toString(),
                "Deleted custom role " + role.getName(),
                null
        );
    }

    @Transactional(readOnly = true)
    public List<PermissionResponse> listCompanyPermissions() {
        return permissionRepository.findAllByScope(PermissionScope.COMPANY).stream()
                .map(this::toPermissionResponse)
                .toList();
    }

    @Transactional
    public RoleResponse updateRolePermissions(UUID roleId, UpdateRolePermissionsRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Role role = loadCompanyRole(roleId, companyId);

        Set<Permission> permissions = resolveCompanyPermissions(request.getPermissionIds());
        role.setPermissions(permissions);
        Role saved = roleRepository.save(role);

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "ROLE_PERMISSIONS_UPDATED",
                "ROLE",
                saved.getId().toString(),
                "Updated permissions for role " + saved.getName(),
                null
        );

        return toRoleResponse(saved);
    }

    private Role loadCompanyRole(UUID roleId, UUID companyId) {
        Role role = roleRepository.findByIdWithPermissions(roleId)
                .orElseThrow(() -> ApiException.notFound("Role not found"));
        if (role.getCompany() == null || !role.getCompany().getId().equals(companyId)) {
            throw ApiException.tenantDenied("Role does not belong to your company");
        }
        return role;
    }

    private Set<Permission> resolveCompanyPermissions(List<UUID> permissionIds) {
        if (permissionIds == null || permissionIds.isEmpty()) {
            return new HashSet<>();
        }
        Set<Permission> result = new HashSet<>();
        for (UUID id : permissionIds) {
            Permission p = permissionRepository.findById(id)
                    .orElseThrow(() -> ApiException.badRequest("Permission not found: " + id));
            if (p.getScope() != PermissionScope.COMPANY) {
                throw ApiException.forbidden("Cannot assign platform-level permission to a company role");
            }
            result.add(p);
        }
        return result;
    }

    private RoleResponse toRoleResponse(Role role) {
        return RoleResponse.builder()
                .id(role.getId())
                .name(role.getName())
                .code(role.getCode())
                .system(role.isSystem())
                .description(role.getDescription())
                .permissions(role.getPermissions().stream()
                        .map(this::toPermissionResponse)
                        .collect(Collectors.toSet()))
                .build();
    }

    private PermissionResponse toPermissionResponse(Permission p) {
        return PermissionResponse.builder()
                .id(p.getId())
                .code(p.getCode())
                .name(p.getName())
                .category(p.getCategory())
                .description(p.getDescription())
                .build();
    }
}
