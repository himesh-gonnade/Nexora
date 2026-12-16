package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AgreementRepository extends JpaRepository<Agreement, UUID> {

    interface MetadataView {
        UUID getId();
        String getTitle();
        AgreementType getAgreementType();
        String getVersion();
        String getContentText();
        String getFileName();
        boolean isHasFile();
        boolean isMandatory();
        boolean isActive();
        Integer getExpiryDays();
        Instant getCreatedAt();
    }

    List<Agreement> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<Agreement> findAllByCompanyIdAndActiveTrueOrderByCreatedAtDesc(UUID companyId);
    Optional<Agreement> findByIdAndCompanyId(UUID id, UUID companyId);

    @Query("""
            SELECT a.id AS id,
                   a.title AS title,
                   a.agreementType AS agreementType,
                   a.version AS version,
                   a.contentText AS contentText,
                   a.fileName AS fileName,
                   CASE WHEN a.fileData IS NOT NULL THEN true ELSE false END AS hasFile,
                   a.mandatory AS mandatory,
                   a.active AS active,
                   a.expiryDays AS expiryDays,
                   a.createdAt AS createdAt
            FROM Agreement a
            WHERE a.company.id = :companyId
            ORDER BY a.createdAt DESC
            """)
    List<MetadataView> findAllMetadataByCompanyIdOrderByCreatedAtDesc(@Param("companyId") UUID companyId);
}
