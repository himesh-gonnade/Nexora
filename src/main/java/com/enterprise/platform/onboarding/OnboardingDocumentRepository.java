package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingDocumentRepository extends JpaRepository<OnboardingDocument, UUID> {
    List<OnboardingDocument> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<OnboardingDocument> findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(UUID onboardingId, UUID companyId);
    List<OnboardingDocument> findAllByOnboardingIdOrderByCreatedAtAsc(UUID onboardingId);
    Optional<OnboardingDocument> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<OnboardingDocument> findByIdAndOnboardingCandidateUserId(UUID id, UUID candidateUserId);
}
