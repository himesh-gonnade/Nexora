package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OrientationSessionRepository extends JpaRepository<OrientationSession, UUID> {
    List<OrientationSession> findAllByCompanyIdOrderByScheduledAtAscCreatedAtDesc(UUID companyId);
    List<OrientationSession> findAllByOnboardingIdAndCompanyIdOrderByScheduledAtAsc(UUID onboardingId, UUID companyId);
    List<OrientationSession> findAllByOnboardingIdOrderByScheduledAtAsc(UUID onboardingId);
    Optional<OrientationSession> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<OrientationSession> findByIdAndOnboardingCandidateUserId(UUID id, UUID candidateUserId);
}
