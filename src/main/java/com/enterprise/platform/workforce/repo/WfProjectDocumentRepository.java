package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfProjectDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfProjectDocumentRepository extends JpaRepository<WfProjectDocument, UUID> {
    interface DocumentMetadataView {
        UUID getId();
        UUID getProjectId();
        String getFileName();
        String getContentType();
        long getFileSizeBytes();
        String getUploadedByName();
        Instant getCreatedAt();
    }

    @Query("""
            SELECT d.id AS id, d.project.id AS projectId, d.fileName AS fileName,
                   d.contentType AS contentType, d.fileSizeBytes AS fileSizeBytes,
                   u.fullName AS uploadedByName, d.createdAt AS createdAt
            FROM WfProjectDocument d
            LEFT JOIN d.uploadedBy u
            WHERE d.company.id = :companyId AND d.project.id = :projectId
            ORDER BY d.createdAt DESC
            """)
    List<DocumentMetadataView> findMetadataByCompanyIdAndProjectIdOrderByCreatedAtDesc(
            @Param("companyId") UUID companyId, @Param("projectId") UUID projectId);

    List<WfProjectDocument> findAllByCompanyIdAndProjectIdOrderByCreatedAtDesc(UUID companyId, UUID projectId);
    Optional<WfProjectDocument> findByIdAndCompanyId(UUID id, UUID companyId);
}
