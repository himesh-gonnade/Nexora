package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface OnboardingActivityLogRepository extends JpaRepository<OnboardingActivityLog, UUID> {
    List<OnboardingActivityLog> findTop50ByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<OnboardingActivityLog> findAllByOnboardingIdAndCompanyIdOrderByCreatedAtDesc(UUID onboardingId, UUID companyId);
}
