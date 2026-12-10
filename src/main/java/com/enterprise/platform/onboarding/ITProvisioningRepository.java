package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ITProvisioningRepository extends JpaRepository<ITProvisioning, UUID> {
    List<ITProvisioning> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<ITProvisioning> findByOnboardingIdAndCompanyId(UUID onboardingId, UUID companyId);
    Optional<ITProvisioning> findByOnboardingId(UUID onboardingId);
}
