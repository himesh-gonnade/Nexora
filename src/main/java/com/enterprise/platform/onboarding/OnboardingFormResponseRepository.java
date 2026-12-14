package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingFormResponseRepository extends JpaRepository<OnboardingFormResponse, UUID> {
    List<OnboardingFormResponse> findAllByOnboardingId(UUID onboardingId);
    Optional<OnboardingFormResponse> findByOnboardingIdAndFieldKey(UUID onboardingId, String fieldKey);
}
