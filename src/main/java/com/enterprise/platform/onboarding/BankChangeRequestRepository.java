package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface BankChangeRequestRepository extends JpaRepository<BankChangeRequest, UUID> {
    List<BankChangeRequest> findAllByOnboardingIdOrderByCreatedAtDesc(UUID onboardingId);
    List<BankChangeRequest> findAllByOnboardingIdAndCompanyIdOrderByCreatedAtDesc(UUID onboardingId, UUID companyId);
    Optional<BankChangeRequest> findTopByOnboardingIdAndStatusOrderByCreatedAtDesc(UUID onboardingId, String status);
    Optional<BankChangeRequest> findByIdAndCompanyId(UUID id, UUID companyId);

    @Query("SELECT DISTINCT b.onboarding.id FROM BankChangeRequest b WHERE b.onboarding.id IN :onboardingIds AND b.status = :status")
    Set<UUID> findOnboardingIdsByStatusAndOnboardingIdIn(@Param("onboardingIds") Collection<UUID> onboardingIds, @Param("status") String status);
}
