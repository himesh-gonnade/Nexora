package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingExitInterview;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface OffboardingExitInterviewRepository extends JpaRepository<OffboardingExitInterview, UUID> {
    Optional<OffboardingExitInterview> findByOffboardingCaseId(UUID offboardingCaseId);
    Optional<OffboardingExitInterview> findByOffboardingCaseIdAndCompanyId(UUID offboardingCaseId, UUID companyId);
}
