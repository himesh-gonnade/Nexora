package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingFinalSettlement;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface OffboardingFinalSettlementRepository extends JpaRepository<OffboardingFinalSettlement, UUID> {
    Optional<OffboardingFinalSettlement> findByOffboardingCaseId(UUID offboardingCaseId);
    Optional<OffboardingFinalSettlement> findByOffboardingCaseIdAndCompanyId(UUID offboardingCaseId, UUID companyId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM OffboardingFinalSettlement s WHERE s.id = :id AND s.company.id = :companyId")
    Optional<OffboardingFinalSettlement> findByIdAndCompanyIdForUpdate(@Param("id") UUID id, @Param("companyId") UUID companyId);
}
