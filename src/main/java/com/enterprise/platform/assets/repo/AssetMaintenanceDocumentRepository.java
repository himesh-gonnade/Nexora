package com.enterprise.platform.assets.repo;

import com.enterprise.platform.assets.model.AssetMaintenanceDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AssetMaintenanceDocumentRepository extends JpaRepository<AssetMaintenanceDocument, UUID> {
    List<AssetMaintenanceDocument> findAllByCompanyIdAndMaintenanceIdOrderByCreatedAtDesc(UUID companyId, UUID maintenanceId);
    Optional<AssetMaintenanceDocument> findByIdAndCompanyId(UUID id, UUID companyId);
}
