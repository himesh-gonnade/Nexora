package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingAssetReturn;
import com.enterprise.platform.offboarding.model.OffboardingEnums.AssetReturnStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OffboardingAssetReturnRepository extends JpaRepository<OffboardingAssetReturn, UUID> {
    List<OffboardingAssetReturn> findAllByOffboardingCaseIdOrderByCreatedAtAsc(UUID caseId);
    List<OffboardingAssetReturn> findAllByOffboardingCaseIdInOrderByCreatedAtAsc(Collection<UUID> caseIds);
    Optional<OffboardingAssetReturn> findByIdAndCompanyId(UUID id, UUID companyId);
    long countByCompanyIdAndReturnStatus(UUID companyId, AssetReturnStatus status);
}
