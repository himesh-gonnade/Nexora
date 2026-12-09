package com.enterprise.platform.modulemanagement;

import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.exception.ErrorCode;
import com.enterprise.platform.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Aspect
@Component
@RequiredArgsConstructor
public class ModuleAccessAspect {

    private final CompanyModuleRepository companyModuleRepository;

    @Before("@within(requiresModule)")
    public void checkClassLevel(RequiresModule requiresModule) {
        verifyModuleEnabled(requiresModule.value());
    }

    @Before("@annotation(requiresModule)")
    public void checkMethodLevel(RequiresModule requiresModule) {
        verifyModuleEnabled(requiresModule.value());
    }

    private void verifyModuleEnabled(String moduleCode) {
        UUID companyId = TenantContext.getCompanyId();
        if (companyId == null) {
            throw ApiException.tenantDenied("Active company context is required to access module: " + moduleCode);
        }
        boolean enabled = companyModuleRepository.existsByCompanyIdAndModuleCodeAndEnabledTrue(companyId, moduleCode);
        if (!enabled) {
            throw new ApiException(
                    ErrorCode.MODULE_DISABLED,
                    "Module '" + moduleCode + "' is not assigned or is disabled for your company"
            );
        }
    }
}
