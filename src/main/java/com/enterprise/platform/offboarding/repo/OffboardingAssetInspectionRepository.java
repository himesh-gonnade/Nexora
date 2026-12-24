package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingAssetInspection;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OffboardingAssetInspectionRepository extends JpaRepository<OffboardingAssetInspection, UUID> {
    List<OffboardingAssetInspection> findAllByAssetReturnIdOrderByInspectedAtDesc(UUID assetReturnId);
    List<OffboardingAssetInspection> findAllByOffboardingCaseIdOrderByInspectedAtDesc(UUID caseId);
    Optional<OffboardingAssetInspection> findByIdAndCompanyId(UUID id, UUID companyId);
}
