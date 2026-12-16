package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AgreementSignatureRepository extends JpaRepository<AgreementSignature, UUID> {

    interface MetadataView {
        UUID getId();
        UUID getOnboardingId();
        String getCandidateName();
        UUID getAgreementId();
        String getAgreementTitle();
        AgreementType getAgreementType();
        String getAgreementVersion();
        String getAgreementContentText();
        AgreementSignatureStatus getStatus();
        String getProviderName();
        String getExternalEnvelopeId();
        String getProviderStatus();
        String getSignedByName();
        Instant getSignedAt();
        Instant getExpiresAt();
        String getSignedFileName();
        boolean isHasSignedFile();
        int getVersionNumber();
    }

    List<AgreementSignature> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<AgreementSignature> findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(UUID onboardingId, UUID companyId);
    List<AgreementSignature> findAllByOnboardingIdOrderByCreatedAtAsc(UUID onboardingId);
    Optional<AgreementSignature> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<AgreementSignature> findByIdAndOnboardingCandidateUserId(UUID id, UUID candidateUserId);
    boolean existsByOnboardingIdAndAgreementId(UUID onboardingId, UUID agreementId);

    @Query("""
            SELECT s.id AS id,
                   o.id AS onboardingId,
                   cu.fullName AS candidateName,
                   a.id AS agreementId,
                   a.title AS agreementTitle,
                   a.agreementType AS agreementType,
                   a.version AS agreementVersion,
                   a.contentText AS agreementContentText,
                   s.status AS status,
                   s.providerName AS providerName,
                   s.externalEnvelopeId AS externalEnvelopeId,
                   s.providerStatus AS providerStatus,
                   sb.fullName AS signedByName,
                   s.signedAt AS signedAt,
                   s.expiresAt AS expiresAt,
                   s.signedFileName AS signedFileName,
                   CASE WHEN s.signedFileData IS NOT NULL THEN true ELSE false END AS hasSignedFile,
                   s.versionNumber AS versionNumber
            FROM AgreementSignature s
            JOIN s.onboarding o
            JOIN o.candidateUser cu
            JOIN s.agreement a
            LEFT JOIN s.signedByUser sb
            WHERE s.company.id = :companyId
            ORDER BY s.createdAt DESC
            """)
    List<MetadataView> findAllMetadataByCompanyIdOrderByCreatedAtDesc(@Param("companyId") UUID companyId);

    @Query("""
            SELECT s.id AS id,
                   o.id AS onboardingId,
                   cu.fullName AS candidateName,
                   a.id AS agreementId,
                   a.title AS agreementTitle,
                   a.agreementType AS agreementType,
                   a.version AS agreementVersion,
                   a.contentText AS agreementContentText,
                   s.status AS status,
                   s.providerName AS providerName,
                   s.externalEnvelopeId AS externalEnvelopeId,
                   s.providerStatus AS providerStatus,
                   sb.fullName AS signedByName,
                   s.signedAt AS signedAt,
                   s.expiresAt AS expiresAt,
                   s.signedFileName AS signedFileName,
                   CASE WHEN s.signedFileData IS NOT NULL THEN true ELSE false END AS hasSignedFile,
                   s.versionNumber AS versionNumber
            FROM AgreementSignature s
            JOIN s.onboarding o
            JOIN o.candidateUser cu
            JOIN s.agreement a
            LEFT JOIN s.signedByUser sb
            WHERE o.id = :onboardingId AND s.company.id = :companyId
            ORDER BY s.createdAt ASC
            """)
    List<MetadataView> findAllMetadataByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(
            @Param("onboardingId") UUID onboardingId,
            @Param("companyId") UUID companyId);

    @Query("""
            SELECT s.id AS id,
                   o.id AS onboardingId,
                   cu.fullName AS candidateName,
                   a.id AS agreementId,
                   a.title AS agreementTitle,
                   a.agreementType AS agreementType,
                   a.version AS agreementVersion,
                   a.contentText AS agreementContentText,
                   s.status AS status,
                   s.providerName AS providerName,
                   s.externalEnvelopeId AS externalEnvelopeId,
                   s.providerStatus AS providerStatus,
                   sb.fullName AS signedByName,
                   s.signedAt AS signedAt,
                   s.expiresAt AS expiresAt,
                   s.signedFileName AS signedFileName,
                   CASE WHEN s.signedFileData IS NOT NULL THEN true ELSE false END AS hasSignedFile,
                   s.versionNumber AS versionNumber
            FROM AgreementSignature s
            JOIN s.onboarding o
            JOIN o.candidateUser cu
            JOIN s.agreement a
            LEFT JOIN s.signedByUser sb
            WHERE o.id = :onboardingId
            ORDER BY s.createdAt ASC
            """)
    List<MetadataView> findAllMetadataByOnboardingIdOrderByCreatedAtAsc(@Param("onboardingId") UUID onboardingId);
}
