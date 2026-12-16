package com.enterprise.platform.assets.repo;

import com.enterprise.platform.assets.model.AssetMaintenance;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AssetMaintenanceRepository extends JpaRepository<AssetMaintenance, UUID> {
    List<AssetMaintenance> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<AssetMaintenance> findAllByCompanyIdAndAssetIdOrderByCreatedAtDesc(UUID companyId, UUID assetId);
    Optional<AssetMaintenance> findByIdAndCompanyId(UUID id, UUID companyId);
}
