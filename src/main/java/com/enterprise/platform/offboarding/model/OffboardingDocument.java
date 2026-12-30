package com.enterprise.platform.offboarding.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.offboarding.model.OffboardingEnums.ExitDocumentType;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "offboarding_documents")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OffboardingDocument extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "offboarding_case_id")
    private OffboardingCase offboardingCase;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "resignation_request_id")
    private OffboardingResignationRequest resignationRequest;

    @Enumerated(EnumType.STRING)
    @Column(name = "document_type", nullable = false, length = 60)
    private ExitDocumentType documentType;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "category", length = 100)
    private String category;

    @Column(name = "upload_date")
    private LocalDate uploadDate;

    @Column(name = "filename", nullable = false, length = 255)
    private String filename;

    @Column(name = "content_type", nullable = false, length = 150)
    private String contentType;

    @Column(name = "content_text", columnDefinition = "TEXT")
    private String contentText;

    @Column(name = "file_data")
    private byte[] fileData;

    @Column(name = "file_size")
    private Long fileSize;

    @Builder.Default
    @Column(name = "is_uploaded", nullable = false)
    private boolean uploaded = false;

    @Column(name = "replaced_by")
    private UUID replacedBy;

    @Column(name = "replaced_at")
    private Instant replacedAt;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "generated_by")
    private User generatedBy;

    @Builder.Default
    @Column(name = "generated_at", nullable = false)
    private Instant generatedAt = Instant.now();
}
