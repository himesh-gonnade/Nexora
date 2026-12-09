package com.enterprise.platform.modulemanagement;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.modulemanagement.dto.ModuleDtos.*;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ModuleService {

    private final ModuleRepository moduleRepository;
    private final CompanyModuleRepository companyModuleRepository;
    private final CompanyRepository companyRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public List<ModuleResponse> listAllModules() {
        return moduleRepository.findAll().stream()
                .map(m -> ModuleResponse.builder()
                        .id(m.getId())
                        .code(m.getCode())
                        .name(m.getName())
                        .description(m.getDescription())
                        .activeByDefault(m.isActiveByDefault())
                        .build())
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CompanyModuleResponse> listCompanyModules(UUID companyId) {
        return companyModuleRepository.findAllByCompanyIdWithModule(companyId).stream()
                .map(this::toCompanyModuleResponse)
                .toList();
    }

    @Transactional
    public List<CompanyModuleResponse> assignModulesToCompany(
            UUID companyId,
            AssignModulesRequest request,
            UserPrincipal actor
    ) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        User actorUser = userRepository.findById(actor.getId()).orElse(null);

        for (UUID moduleId : request.getModuleIds()) {
            Module module = moduleRepository.findById(moduleId)
                    .orElseThrow(() -> ApiException.notFound("Module not found: " + moduleId));

            CompanyModule existing = companyModuleRepository
                    .findByCompanyIdAndModuleCode(companyId, module.getCode())
                    .orElse(null);

            if (existing == null) {
                companyModuleRepository.save(CompanyModule.builder()
                        .company(company)
                        .module(module)
                        .enabled(true)
                        .assignedBy(actorUser)
                        .assignedAt(Instant.now())
                        .build());
            } else if (!existing.isEnabled()) {
                existing.setEnabled(true);
                companyModuleRepository.save(existing);
            }
        }

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "COMPANY_MODULES_ASSIGNED",
                "COMPANY_MODULE",
                companyId.toString(),
                "Assigned modules to company " + company.getName(),
                null
        );

        return listCompanyModules(companyId);
    }

    @Transactional
    public ModuleResponse createCustomModule(CreateModuleRequest request, UserPrincipal actor) {
        String normalizedCode = request.getCode().trim().toUpperCase(java.util.Locale.ROOT)
                .replaceAll("[^A-Z0-9_]+", "_");
        if (moduleRepository.findByCode(normalizedCode).isPresent()) {
            throw ApiException.conflict("Module with code '" + normalizedCode + "' already exists");
        }

        Module saved = moduleRepository.save(Module.builder()
                .code(normalizedCode)
                .name(request.getName().trim())
                .description(request.getDescription() != null ? request.getDescription().trim() : null)
                .activeByDefault(request.isActiveByDefault())
                .build());

        auditService.log(
                null,
                actor.getId(),
                actor.getEmail(),
                "CUSTOM_MODULE_CREATED",
                "MODULE",
                saved.getId().toString(),
                "Created custom module: " + saved.getCode(),
                null
        );

        return ModuleResponse.builder()
                .id(saved.getId())
                .code(saved.getCode())
                .name(saved.getName())
                .description(saved.getDescription())
                .activeByDefault(saved.isActiveByDefault())
                .build();
    }

    @Transactional
    public void removeModuleFromCompany(UUID companyId, UUID companyModuleId, UserPrincipal actor) {
        CompanyModule cm = companyModuleRepository.findById(companyModuleId)
                .orElseThrow(() -> ApiException.notFound("Company module assignment not found"));
        if (!cm.getCompany().getId().equals(companyId)) {
            throw ApiException.badRequest("Module assignment does not belong to the specified company");
        }
        String moduleCode = cm.getModule().getCode();
        companyModuleRepository.delete(cm);

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "COMPANY_MODULE_REMOVED",
                "COMPANY_MODULE",
                companyModuleId.toString(),
                "Removed module " + moduleCode + " from company",
                null
        );
    }

    @Transactional
    public CompanyModuleResponse updateCompanyModuleStatus(
            UUID companyModuleId,
            boolean enabled,
            UserPrincipal actor
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyModule cm = companyModuleRepository.findById(companyModuleId)
                .orElseThrow(() -> ApiException.notFound("Company module not found"));

        if (!cm.getCompany().getId().equals(companyId)) {
            throw ApiException.tenantDenied("Module assignment does not belong to your company");
        }

        cm.setEnabled(enabled);
        CompanyModule saved = companyModuleRepository.save(cm);

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                enabled ? "MODULE_ENABLED" : "MODULE_DISABLED",
                "COMPANY_MODULE",
                saved.getId().toString(),
                "Module " + saved.getModule().getCode() + " set to enabled=" + enabled,
                null
        );

        return toCompanyModuleResponse(saved);
    }

    private CompanyModuleResponse toCompanyModuleResponse(CompanyModule cm) {
        return CompanyModuleResponse.builder()
                .id(cm.getId())
                .moduleId(cm.getModule().getId())
                .moduleCode(cm.getModule().getCode())
                .moduleName(cm.getModule().getName())
                .description(cm.getModule().getDescription())
                .enabled(cm.isEnabled())
                .assignedAt(cm.getAssignedAt())
                .build();
    }
}
