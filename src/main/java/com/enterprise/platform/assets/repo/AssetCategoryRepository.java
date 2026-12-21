package com.enterprise.platform.assets.repo;

import com.enterprise.platform.assets.model.AssetCategoryEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AssetCategoryRepository extends JpaRepository<AssetCategoryEntity, UUID> {
    List<AssetCategoryEntity> findAllByCompanyIdOrderByNameAsc(UUID companyId);
    Optional<AssetCategoryEntity> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<AssetCategoryEntity> findByCompanyIdAndCodeIgnoreCase(UUID companyId, String code);
    boolean existsByCompanyIdAndNameIgnoreCase(UUID companyId, String name);
    boolean existsByCompanyIdAndCodeIgnoreCase(UUID companyId, String code);
    long countByCompanyId(UUID companyId);
}
