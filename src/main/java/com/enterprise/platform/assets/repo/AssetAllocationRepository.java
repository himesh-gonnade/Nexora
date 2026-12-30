package com.enterprise.platform.assets.repo;

import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.assets.model.AssetEnums.AllocationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AssetAllocationRepository extends JpaRepository<AssetAllocation, UUID> {
    @Query("SELECT a FROM AssetAllocation a " +
           "JOIN FETCH a.asset " +
           "LEFT JOIN FETCH a.membership m " +
           "LEFT JOIN FETCH m.user " +
           "LEFT JOIN FETCH m.department " +
           "LEFT JOIN FETCH a.onboarding o " +
           "LEFT JOIN FETCH a.allocatedBy " +
           "WHERE a.company.id = :companyId " +
           "ORDER BY a.createdAt DESC")
    List<AssetAllocation> findAllWithDetailsByCompanyId(@Param("companyId") UUID companyId);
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
