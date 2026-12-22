package com.enterprise.platform.tenant;

import com.enterprise.platform.exception.ApiException;

import java.util.UUID;

/**
 * Holds the validated active company (tenant) ID for the current request thread.
 * Always populated from validated backend membership, never from untrusted client input.
 */
public final class TenantContext {

    private static final ThreadLocal<UUID> CURRENT_TENANT = new ThreadLocal<>();

    private TenantContext() {
    }

    public static void setCompanyId(UUID companyId) {
        CURRENT_TENANT.set(companyId);
    }

    public static UUID getCompanyId() {
        return CURRENT_TENANT.get();
    }

    public static UUID requireCompanyId() {
        UUID companyId = CURRENT_TENANT.get();
        if (companyId == null) {
            throw ApiException.tenantDenied("No active tenant company context for current request");
        }
        return companyId;
    }

    public static void clear() {
        CURRENT_TENANT.remove();
    }
}
