package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingRecordRepository extends JpaRepository<OnboardingRecord, UUID> {
    List<OnboardingRecord> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<OnboardingRecord> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<OnboardingRecord> findByOfferId(UUID offerId);
    List<OnboardingRecord> findAllByCandidateUserIdOrderByCreatedAtDesc(UUID candidateUserId);
    Optional<OnboardingRecord> findByIdAndCandidateUserId(UUID id, UUID candidateUserId);
    boolean existsByOfferId(UUID offerId);
}
