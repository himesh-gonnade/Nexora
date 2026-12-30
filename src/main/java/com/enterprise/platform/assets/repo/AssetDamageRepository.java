package com.enterprise.platform.assets.repo;

import com.enterprise.platform.assets.model.AssetDamage;
import com.enterprise.platform.assets.model.AssetEnums.DamageRecoveryStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AssetDamageRepository extends JpaRepository<AssetDamage, UUID> {
    List<AssetDamage> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<AssetDamage> findAllByCompanyIdAndAssetIdOrderByCreatedAtDesc(UUID companyId, UUID assetId);
    List<AssetDamage> findAllByCompanyIdAndMembershipIdAndEmployeeLiableTrueAndRecoveryStatus(
            UUID companyId, UUID membershipId, DamageRecoveryStatus recoveryStatus);
    Optional<AssetDamage> findByIdAndCompanyId(UUID id, UUID companyId);
    long countByCompanyId(UUID companyId);
}
