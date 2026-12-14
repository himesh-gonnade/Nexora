package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingTaskRepository extends JpaRepository<OnboardingTask, UUID> {
    List<OnboardingTask> findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(UUID onboardingId, UUID companyId);
    List<OnboardingTask> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<OnboardingTask> findByIdAndCompanyId(UUID id, UUID companyId);
    List<OnboardingTask> findAllByOnboardingIdOrderByCreatedAtAsc(UUID onboardingId);
    Optional<OnboardingTask> findByIdAndOnboardingCandidateUserId(UUID id, UUID candidateUserId);
    List<OnboardingTask> findAllByStatusNotAndDueDateIsNotNull(OnboardingTaskStatus status);
    List<OnboardingTask> findAllByCompanyIdAndStatusNotAndDueDateIsNotNull(UUID companyId, OnboardingTaskStatus status);
}
