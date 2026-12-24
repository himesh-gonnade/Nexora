package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingAssetRecovery;
import com.enterprise.platform.offboarding.model.OffboardingEnums.RecoveryChargeStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OffboardingAssetRecoveryRepository extends JpaRepository<OffboardingAssetRecovery, UUID> {
    List<OffboardingAssetRecovery> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<OffboardingAssetRecovery> findAllByOffboardingCaseIdOrderByCreatedAtAsc(UUID caseId);
    List<OffboardingAssetRecovery> findAllByOffboardingCaseIdInOrderByCreatedAtAsc(Collection<UUID> caseIds);
    Optional<OffboardingAssetRecovery> findByAssetReturnId(UUID assetReturnId);
    Optional<OffboardingAssetRecovery> findByIdAndCompanyId(UUID id, UUID companyId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM OffboardingAssetRecovery r WHERE r.id = :id AND r.company.id = :companyId")
    Optional<OffboardingAssetRecovery> findByIdAndCompanyIdForUpdate(@Param("id") UUID id, @Param("companyId") UUID companyId);
    boolean existsByAssetReturnId(UUID assetReturnId);
    long countByCompanyIdAndChargeStatusIn(UUID companyId, Collection<RecoveryChargeStatus> statuses);
}
