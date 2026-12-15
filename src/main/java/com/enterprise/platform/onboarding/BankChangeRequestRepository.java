package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BankChangeRequestRepository extends JpaRepository<BankChangeRequest, UUID> {
    List<BankChangeRequest> findAllByOnboardingIdOrderByCreatedAtDesc(UUID onboardingId);
    List<BankChangeRequest> findAllByOnboardingIdAndCompanyIdOrderByCreatedAtDesc(UUID onboardingId, UUID companyId);
    Optional<BankChangeRequest> findTopByOnboardingIdAndStatusOrderByCreatedAtDesc(UUID onboardingId, String status);
    Optional<BankChangeRequest> findByIdAndCompanyId(UUID id, UUID companyId);
}
