package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AssetAllocationReferenceRepository extends JpaRepository<AssetAllocationReference, UUID> {
    List<AssetAllocationReference> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<AssetAllocationReference> findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(UUID onboardingId, UUID companyId);
    List<AssetAllocationReference> findAllByOnboardingIdOrderByCreatedAtAsc(UUID onboardingId);
    Optional<AssetAllocationReference> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<AssetAllocationReference> findByIdAndOnboardingCandidateUserId(UUID id, UUID candidateUserId);
}
