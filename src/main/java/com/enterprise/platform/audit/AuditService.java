package com.enterprise.platform.audit;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    @Transactional(propagation = Propagation.REQUIRED)
    public void log(
            UUID companyId,
            UUID actorUserId,
            String actorEmail,
            String action,
            String entityType,
            String entityId,
            String metadata,
            String ipAddress
    ) {
        AuditLog entry = AuditLog.builder()
                .companyId(companyId)
                .actorUserId(actorUserId)
                .actorEmail(actorEmail)
                .action(action)
                .entityType(entityType)
                .entityId(entityId)
                .metadata(metadata)
                .ipAddress(ipAddress)
                .createdAt(Instant.now())
                .build();
        auditLogRepository.save(entry);
    }
}
