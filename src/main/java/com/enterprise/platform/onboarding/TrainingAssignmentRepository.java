package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TrainingAssignmentRepository extends JpaRepository<TrainingAssignment, UUID> {
    List<TrainingAssignment> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<TrainingAssignment> findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(UUID onboardingId, UUID companyId);
    List<TrainingAssignment> findAllByOnboardingIdOrderByCreatedAtAsc(UUID onboardingId);
    Optional<TrainingAssignment> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<TrainingAssignment> findByIdAndOnboardingCandidateUserId(UUID id, UUID candidateUserId);
}
