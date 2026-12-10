package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface OnboardingSettingsRepository extends JpaRepository<OnboardingSettings, UUID> {
    Optional<OnboardingSettings> findByCompanyId(UUID companyId);
}
