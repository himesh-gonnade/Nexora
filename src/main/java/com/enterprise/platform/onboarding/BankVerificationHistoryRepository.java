package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface BankVerificationHistoryRepository extends JpaRepository<BankVerificationHistory, UUID> {
    List<BankVerificationHistory> findAllByOnboardingIdOrderByCreatedAtDesc(UUID onboardingId);
    List<BankVerificationHistory> findAllByOnboardingIdAndCompanyIdOrderByCreatedAtDesc(UUID onboardingId, UUID companyId);
}
