package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "onboarding_document_configs")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OnboardingDocumentConfig extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "category", nullable = false, length = 80)
    private String category;

    @Column(name = "document_name", nullable = false, length = 200)
    private String documentName;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Builder.Default
    @Column(name = "mandatory", nullable = false)
    private boolean mandatory = true;

    @Builder.Default
    @Column(name = "verification_required", nullable = false)
    private boolean verificationRequired = true;

    @Builder.Default
    @Column(name = "active", nullable = false)
    private boolean active = true;
}
