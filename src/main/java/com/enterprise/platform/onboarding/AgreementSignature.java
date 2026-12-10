package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "agreement_signatures")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AgreementSignature extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "onboarding_id", nullable = false)
    private OnboardingRecord onboarding;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "agreement_id", nullable = false)
    private Agreement agreement;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private AgreementSignatureStatus status = AgreementSignatureStatus.PENDING;

    @Builder.Default
    @Column(name = "provider_name", nullable = false, length = 100)
    private String providerName = "INTERNAL_ESIGN_READY";

    @Column(name = "external_envelope_id", length = 255)
    private String externalEnvelopeId;

    @Column(name = "provider_status", length = 100)
    private String providerStatus;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "signed_by_user_id")
    private User signedByUser;

    @Column(name = "signed_at")
    private Instant signedAt;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "signature_metadata", columnDefinition = "TEXT")
    private String signatureMetadata;

    @Column(name = "signed_file_name", length = 255)
    private String signedFileName;

    @Column(name = "signed_file_data")
    private byte[] signedFileData;

    @Builder.Default
    @Column(name = "version_number", nullable = false)
    private int versionNumber = 1;
}
