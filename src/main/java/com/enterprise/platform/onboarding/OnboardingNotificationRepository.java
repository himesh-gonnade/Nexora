package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingNotificationRepository extends JpaRepository<OnboardingNotification, UUID> {
    List<OnboardingNotification> findTop30ByCompanyIdAndRecipientUserIdOrderByCreatedAtDesc(UUID companyId, UUID recipientUserId);
    List<OnboardingNotification> findTop30ByRecipientUserIdOrderByCreatedAtDesc(UUID recipientUserId);
    Optional<OnboardingNotification> findByIdAndRecipientUserId(UUID id, UUID recipientUserId);
}
