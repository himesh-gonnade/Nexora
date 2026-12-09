package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingTaskRepository extends JpaRepository<OnboardingTask, UUID> {
    List<OnboardingTask> findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(UUID onboardingId, UUID companyId);
    Optional<OnboardingTask> findByIdAndCompanyId(UUID id, UUID companyId);
}
