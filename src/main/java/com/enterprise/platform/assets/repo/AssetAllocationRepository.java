package com.enterprise.platform.assets.repo;

import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.assets.model.AssetEnums.AllocationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AssetAllocationRepository extends JpaRepository<AssetAllocation, UUID> {
    List<AssetAllocation> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<AssetAllocation> findAllByCompanyIdAndMembershipIdOrderByCreatedAtDesc(UUID companyId, UUID membershipId);
    List<AssetAllocation> findAllByCompanyIdAndOnboardingIdOrderByCreatedAtDesc(UUID companyId, UUID onboardingId);
    List<AssetAllocation> findAllByCompanyIdAndAssetIdOrderByCreatedAtDesc(UUID companyId, UUID assetId);
    Optional<AssetAllocation> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<AssetAllocation> findByAssetIdAndStatus(UUID assetId, AllocationStatus status);
    Optional<AssetAllocation> findByAssetIdAndStatusIn(UUID assetId, Collection<AllocationStatus> statuses);
    boolean existsByAssetIdAndStatus(UUID assetId, AllocationStatus status);
    boolean existsByAssetIdAndStatusIn(UUID assetId, Collection<AllocationStatus> statuses);
    List<AssetAllocation> findAllByOnboardingIdAndStatusIn(UUID onboardingId, Collection<AllocationStatus> statuses);
}
