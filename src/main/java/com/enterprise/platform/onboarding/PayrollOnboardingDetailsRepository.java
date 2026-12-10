package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PayrollOnboardingDetailsRepository extends JpaRepository<PayrollOnboardingDetails, UUID> {
    List<PayrollOnboardingDetails> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<PayrollOnboardingDetails> findByOnboardingIdAndCompanyId(UUID onboardingId, UUID companyId);
    Optional<PayrollOnboardingDetails> findByOnboardingId(UUID onboardingId);
}
