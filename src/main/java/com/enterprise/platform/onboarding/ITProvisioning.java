package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "it_provisionings")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ITProvisioning extends BaseEntity {

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "onboarding_id", nullable = false, unique = true)
    private OnboardingRecord onboarding;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "corporate_email", length = 255)
    private String corporateEmail;

    @Builder.Default
    @Column(name = "email_status", nullable = false, length = 50)
    private String emailStatus = "PENDING";

    @Column(name = "sso_account_id", length = 255)
    private String ssoAccountId;

    @Builder.Default
    @Column(name = "sso_status", nullable = false, length = 50)
    private String ssoStatus = "PENDING";

    @Column(name = "application_access", columnDefinition = "TEXT")
    private String applicationAccess;

    @Column(name = "id_card_number", length = 100)
    private String idCardNumber;

    @Builder.Default
    @Column(name = "id_card_status", nullable = false, length = 50)
    private String idCardStatus = "PENDING";

    @Column(name = "software_licenses", columnDefinition = "TEXT")
    private String softwareLicenses;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "provisioned_by")
    private User provisionedBy;

    @Column(name = "provisioned_at")
    private Instant provisionedAt;
}
