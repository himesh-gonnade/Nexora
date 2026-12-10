package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AgreementSignatureRepository extends JpaRepository<AgreementSignature, UUID> {
    List<AgreementSignature> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<AgreementSignature> findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(UUID onboardingId, UUID companyId);
    List<AgreementSignature> findAllByOnboardingIdOrderByCreatedAtAsc(UUID onboardingId);
    Optional<AgreementSignature> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<AgreementSignature> findByIdAndOnboardingCandidateUserId(UUID id, UUID candidateUserId);
    boolean existsByOnboardingIdAndAgreementId(UUID onboardingId, UUID agreementId);
}
