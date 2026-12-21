package com.enterprise.platform.assets.repo;

import com.enterprise.platform.assets.model.Asset;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AssetRepository extends JpaRepository<Asset, UUID> {
    List<Asset> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<Asset> findByIdAndCompanyId(UUID id, UUID companyId);
    long countByCompanyId(UUID companyId);
    long countByCompanyIdAndCategoryIgnoreCase(UUID companyId, String category);
    List<Asset> findAllByCompanyIdAndCategoryIgnoreCase(UUID companyId, String category);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM Asset a WHERE a.id = :id AND a.company.id = :companyId")
    Optional<Asset> findByIdAndCompanyIdForUpdate(@Param("id") UUID id, @Param("companyId") UUID companyId);
}
