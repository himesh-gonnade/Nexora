package com.enterprise.platform.audit;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.common.PageResponse;
import com.enterprise.platform.tenant.TenantContext;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@Tag(name = "Audit Logs", description = "Platform-wide and company-scoped audit log queries")
public class AuditController {

    private final AuditLogRepository auditLogRepository;

    @GetMapping("/api/v1/audit/platform")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "View platform-wide audit logs (Super Admin)")
    public ResponseEntity<ApiResponse<PageResponse<AuditLog>>> getPlatformAuditLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Page<AuditLog> result = auditLogRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(page, Math.min(size, 100)));
        return ResponseEntity.ok(ApiResponse.ok(PageResponse.from(result)));
    }

    @GetMapping("/api/v1/company/audit")
    @PreAuthorize("hasAuthority('company.audit.view')")
    @Operation(summary = "View company-scoped audit logs (Company Admin)")
    public ResponseEntity<ApiResponse<PageResponse<AuditLog>>> getCompanyAuditLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        Page<AuditLog> result = auditLogRepository.findAllByCompanyIdOrderByCreatedAtDesc(
                companyId, PageRequest.of(page, Math.min(size, 100))
        );
        return ResponseEntity.ok(ApiResponse.ok(PageResponse.from(result)));
    }
}
