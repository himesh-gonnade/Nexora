package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingDocumentRepository extends JpaRepository<OnboardingDocument, UUID> {

    interface MetadataView {
        UUID getId();
        UUID getOnboardingId();
        String getCandidateName();
        UUID getConfigId();
        String getCategory();
        String getDocumentName();
        String getFileName();
        String getContentType();
        Long getFileSizeBytes();
        boolean isHasFile();
        OnboardingDocumentStatus getStatus();
        String getRejectionReason();
        UUID getUploadedBy();
        String getUploadedByName();
        Instant getUploadedAt();
        UUID getVerifiedBy();
        String getVerifiedByName();
        Instant getVerifiedAt();
        int getVersionNumber();
        UUID getStageId();
        String getStageCode();
        String getStageName();
        String getRemarks();
    }

    interface StatusSummaryView {
        UUID getId();
        UUID getOnboardingId();
        OnboardingDocumentStatus getStatus();
        UUID getStageId();
        String getStageCode();
        boolean isMandatory();
    }

    List<OnboardingDocument> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<OnboardingDocument> findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(UUID onboardingId, UUID companyId);
    List<OnboardingDocument> findAllByOnboardingIdOrderByCreatedAtAsc(UUID onboardingId);
    Optional<OnboardingDocument> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<OnboardingDocument> findByIdAndOnboardingCandidateUserId(UUID id, UUID candidateUserId);

    @Query("""
            SELECT d.id AS id,
                   o.id AS onboardingId,
                   cu.fullName AS candidateName,
                   cfg.id AS configId,
                   d.category AS category,
                   d.documentName AS documentName,
                   d.fileName AS fileName,
                   d.contentType AS contentType,
                   d.fileSizeBytes AS fileSizeBytes,
                   CASE WHEN d.fileData IS NOT NULL THEN true ELSE false END AS hasFile,
                   d.status AS status,
                   d.rejectionReason AS rejectionReason,
                   ub.id AS uploadedBy,
                   ub.fullName AS uploadedByName,
                   d.uploadedAt AS uploadedAt,
                   vb.id AS verifiedBy,
                   vb.fullName AS verifiedByName,
                   d.verifiedAt AS verifiedAt,
                   d.versionNumber AS versionNumber,
                   st.id AS stageId,
                   d.stageCode AS stageCode,
                   st.name AS stageName,
                   d.remarks AS remarks
            FROM OnboardingDocument d
            JOIN d.onboarding o
            JOIN o.candidateUser cu
            LEFT JOIN d.config cfg
            LEFT JOIN d.uploadedBy ub
            LEFT JOIN d.verifiedBy vb
            LEFT JOIN d.stage st
            WHERE d.company.id = :companyId
            ORDER BY d.createdAt DESC
            """)
    List<MetadataView> findAllMetadataByCompanyIdOrderByCreatedAtDesc(@Param("companyId") UUID companyId);

    @Query("""
            SELECT d.id AS id,
                   o.id AS onboardingId,
                   cu.fullName AS candidateName,
                   cfg.id AS configId,
                   d.category AS category,
                   d.documentName AS documentName,
                   d.fileName AS fileName,
                   d.contentType AS contentType,
                   d.fileSizeBytes AS fileSizeBytes,
                   CASE WHEN d.fileData IS NOT NULL THEN true ELSE false END AS hasFile,
                   d.status AS status,
                   d.rejectionReason AS rejectionReason,
                   ub.id AS uploadedBy,
                   ub.fullName AS uploadedByName,
                   d.uploadedAt AS uploadedAt,
                   vb.id AS verifiedBy,
                   vb.fullName AS verifiedByName,
                   d.verifiedAt AS verifiedAt,
                   d.versionNumber AS versionNumber,
                   st.id AS stageId,
                   d.stageCode AS stageCode,
                   st.name AS stageName,
                   d.remarks AS remarks
            FROM OnboardingDocument d
            JOIN d.onboarding o
            JOIN o.candidateUser cu
            LEFT JOIN d.config cfg
            LEFT JOIN d.uploadedBy ub
            LEFT JOIN d.verifiedBy vb
            LEFT JOIN d.stage st
            WHERE o.id = :onboardingId AND d.company.id = :companyId
            ORDER BY d.createdAt ASC
            """)
    List<MetadataView> findAllMetadataByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(
            @Param("onboardingId") UUID onboardingId,
            @Param("companyId") UUID companyId);

    @Query("""
            SELECT d.id AS id,
                   o.id AS onboardingId,
                   cu.fullName AS candidateName,
                   cfg.id AS configId,
                   d.category AS category,
                   d.documentName AS documentName,
                   d.fileName AS fileName,
                   d.contentType AS contentType,
                   d.fileSizeBytes AS fileSizeBytes,
                   CASE WHEN d.fileData IS NOT NULL THEN true ELSE false END AS hasFile,
                   d.status AS status,
                   d.rejectionReason AS rejectionReason,
                   ub.id AS uploadedBy,
                   ub.fullName AS uploadedByName,
                   d.uploadedAt AS uploadedAt,
                   vb.id AS verifiedBy,
                   vb.fullName AS verifiedByName,
                   d.verifiedAt AS verifiedAt,
                   d.versionNumber AS versionNumber,
                   st.id AS stageId,
                   d.stageCode AS stageCode,
                   st.name AS stageName,
                   d.remarks AS remarks
            FROM OnboardingDocument d
            JOIN d.onboarding o
            JOIN o.candidateUser cu
            LEFT JOIN d.config cfg
            LEFT JOIN d.uploadedBy ub
            LEFT JOIN d.verifiedBy vb
            LEFT JOIN d.stage st
            WHERE o.id = :onboardingId
            ORDER BY d.createdAt ASC
            """)
    List<MetadataView> findAllMetadataByOnboardingIdOrderByCreatedAtAsc(@Param("onboardingId") UUID onboardingId);

    @Query("""
            SELECT d.id AS id,
                   d.onboarding.id AS onboardingId,
                   d.status AS status,
                   st.id AS stageId,
                   d.stageCode AS stageCode,
                   CASE WHEN cfg IS NULL OR cfg.mandatory = true THEN true ELSE false END AS mandatory
            FROM OnboardingDocument d
            LEFT JOIN d.stage st
            LEFT JOIN d.config cfg
            WHERE d.company.id = :companyId
            """)
    List<StatusSummaryView> findAllStatusSummariesByCompanyId(@Param("companyId") UUID companyId);

    @Query("""
            SELECT d.id AS id,
                   d.onboarding.id AS onboardingId,
                   d.status AS status,
                   st.id AS stageId,
                   d.stageCode AS stageCode,
                   CASE WHEN cfg IS NULL OR cfg.mandatory = true THEN true ELSE false END AS mandatory
            FROM OnboardingDocument d
            LEFT JOIN d.stage st
            LEFT JOIN d.config cfg
            WHERE d.onboarding.id = :onboardingId
            """)
    List<StatusSummaryView> findAllStatusSummariesByOnboardingId(@Param("onboardingId") UUID onboardingId);

    @Modifying
    @Query("UPDATE OnboardingDocument d SET d.config = null WHERE d.company.id = :companyId AND d.config.id = :configId")
    void unlinkConfigFromDocuments(@Param("companyId") UUID companyId, @Param("configId") UUID configId);
}
