package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "agreements")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Agreement extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(name = "agreement_type", nullable = false, length = 60)
    private AgreementType agreementType;

    @Builder.Default
    @Column(name = "version", nullable = false, length = 50)
    private String version = "1.0";

    @Column(name = "content_text", columnDefinition = "TEXT")
    private String contentText;

    @Column(name = "file_name", length = 255)
    private String fileName;

    @Column(name = "content_type", length = 150)
    private String contentType;

    @Column(name = "file_data")
    private byte[] fileData;

    @Builder.Default
    @Column(name = "mandatory", nullable = false)
    private boolean mandatory = true;

    @Builder.Default
    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "expiry_days")
    private Integer expiryDays;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;
}
