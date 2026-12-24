package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingAssetReturn;
import com.enterprise.platform.offboarding.model.OffboardingEnums.AssetReturnStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OffboardingAssetReturnRepository extends JpaRepository<OffboardingAssetReturn, UUID> {
    List<OffboardingAssetReturn> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<OffboardingAssetReturn> findAllByOffboardingCaseIdOrderByCreatedAtAsc(UUID caseId);
    List<OffboardingAssetReturn> findAllByOffboardingCaseIdInOrderByCreatedAtAsc(Collection<UUID> caseIds);
    Optional<OffboardingAssetReturn> findByIdAndCompanyId(UUID id, UUID companyId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM OffboardingAssetReturn r WHERE r.id = :id AND r.company.id = :companyId")
    Optional<OffboardingAssetReturn> findByIdAndCompanyIdForUpdate(@Param("id") UUID id, @Param("companyId") UUID companyId);
    boolean existsByOffboardingCaseIdAndAllocationId(UUID caseId, UUID allocationId);
    long countByCompanyIdAndReturnStatus(UUID companyId, AssetReturnStatus status);
}
