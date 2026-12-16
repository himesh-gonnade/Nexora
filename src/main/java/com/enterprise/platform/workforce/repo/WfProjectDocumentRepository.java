package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfProjectDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfProjectDocumentRepository extends JpaRepository<WfProjectDocument, UUID> {
    List<WfProjectDocument> findAllByCompanyIdAndProjectIdOrderByCreatedAtDesc(UUID companyId, UUID projectId);
    Optional<WfProjectDocument> findByIdAndCompanyId(UUID id, UUID companyId);
}
