package com.enterprise.platform.assets.repo;

import com.enterprise.platform.assets.model.AssetHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AssetHistoryRepository extends JpaRepository<AssetHistory, UUID> {
    List<AssetHistory> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<AssetHistory> findAllByCompanyIdAndAssetIdOrderByCreatedAtDesc(UUID companyId, UUID assetId);
}
