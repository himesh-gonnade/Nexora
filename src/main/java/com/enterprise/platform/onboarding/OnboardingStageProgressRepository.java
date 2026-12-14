package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingStageProgressRepository extends JpaRepository<OnboardingStageProgress, UUID> {
    List<OnboardingStageProgress> findAllByOnboardingIdOrderByStageSortOrderAsc(UUID onboardingId);
    Optional<OnboardingStageProgress> findByOnboardingIdAndStageId(UUID onboardingId, UUID stageId);
}
