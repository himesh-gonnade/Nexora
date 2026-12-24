package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingNotification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OffboardingNotificationRepository extends JpaRepository<OffboardingNotification, UUID> {
    List<OffboardingNotification> findTop50ByCompanyIdAndRecipientUserIdOrderByCreatedAtDesc(UUID companyId, UUID recipientUserId);
    Optional<OffboardingNotification> findByIdAndCompanyIdAndRecipientUserId(UUID id, UUID companyId, UUID recipientUserId);
}
