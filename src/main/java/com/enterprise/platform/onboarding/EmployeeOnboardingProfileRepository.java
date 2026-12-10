package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface EmployeeOnboardingProfileRepository extends JpaRepository<EmployeeOnboardingProfile, UUID> {
    Optional<EmployeeOnboardingProfile> findByOnboardingIdAndCompanyId(UUID onboardingId, UUID companyId);
    Optional<EmployeeOnboardingProfile> findByOnboardingId(UUID onboardingId);
}
