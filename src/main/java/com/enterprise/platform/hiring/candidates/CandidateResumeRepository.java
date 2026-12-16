package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateResumeRepository extends JpaRepository<CandidateResume, UUID> {

    interface MetadataView {
        UUID getId();
        UUID getCandidateId();
        String getFileName();
        String getContentType();
        Long getFileSizeBytes();
        boolean isPrimary();
        String getUploadedByName();
        Instant getUploadedAt();
        String getExtractedText();
    }

    List<CandidateResume> findAllByCandidateIdAndCompanyIdOrderByUploadedAtDesc(UUID candidateId, UUID companyId);
    Optional<CandidateResume> findFirstByCandidateIdAndCompanyIdAndPrimaryTrue(UUID candidateId, UUID companyId);
    Optional<CandidateResume> findByIdAndCompanyId(UUID id, UUID companyId);

    @Query("""
            SELECT r.id AS id,
                   r.candidate.id AS candidateId,
                   r.fileName AS fileName,
                   r.contentType AS contentType,
                   r.fileSizeBytes AS fileSizeBytes,
                   r.primary AS primary,
                   ub.fullName AS uploadedByName,
                   r.uploadedAt AS uploadedAt,
                   r.extractedText AS extractedText
            FROM CandidateResume r
            LEFT JOIN r.uploadedBy ub
            WHERE r.candidate.id = :candidateId AND r.company.id = :companyId
            ORDER BY r.uploadedAt DESC
            """)
    List<MetadataView> findAllMetadataByCandidateIdAndCompanyIdOrderByUploadedAtDesc(
            @Param("candidateId") UUID candidateId,
            @Param("companyId") UUID companyId);

    @Query("""
            SELECT r.id AS id,
                   r.candidate.id AS candidateId,
                   r.fileName AS fileName,
                   r.contentType AS contentType,
                   r.fileSizeBytes AS fileSizeBytes,
                   r.primary AS primary,
                   ub.fullName AS uploadedByName,
                   r.uploadedAt AS uploadedAt,
                   r.extractedText AS extractedText
            FROM CandidateResume r
            LEFT JOIN r.uploadedBy ub
            WHERE r.candidate.id IN :candidateIds AND r.company.id = :companyId AND r.primary = true
            """)
    List<MetadataView> findPrimaryMetadataByCandidateIdInAndCompanyId(
            @Param("candidateIds") Collection<UUID> candidateIds,
            @Param("companyId") UUID companyId);
}
