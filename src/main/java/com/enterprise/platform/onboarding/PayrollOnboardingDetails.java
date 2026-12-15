package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "payroll_onboarding_details")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PayrollOnboardingDetails extends BaseEntity {

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "onboarding_id", nullable = false, unique = true)
    private OnboardingRecord onboarding;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "offered_ctc", length = 100)
    private String offeredCtc;

    @Column(name = "bank_name", length = 150)
    private String bankName;

    @Column(name = "account_holder_name", length = 200)
    private String accountHolderName;

    @Column(name = "account_number_masked", length = 100)
    private String accountNumberMasked;

    @Column(name = "account_number_encrypted", length = 500)
    private String accountNumberEncrypted;

    @Column(name = "ifsc_or_routing_code", length = 50)
    private String ifscOrRoutingCode;

    @Column(name = "branch_name", length = 150)
    private String branchName;

    @Column(name = "change_request_status", length = 40)
    private String changeRequestStatus;

    @Column(name = "pan_number", length = 50)
    private String panNumber;

    @Column(name = "pf_uan_number", length = 50)
    private String pfUanNumber;

    @Column(name = "tax_regime", length = 50)
    private String taxRegime;

    @Column(name = "tax_declarations", columnDefinition = "TEXT")
    private String taxDeclarations;

    @Builder.Default
    @Column(name = "salary_structure_confirmed", nullable = false)
    private boolean salaryStructureConfirmed = false;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private PayrollSetupStatus status = PayrollSetupStatus.PENDING;

    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    private String rejectionReason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "verified_by")
    private User verifiedBy;

    @Column(name = "verified_at")
    private Instant verifiedAt;
}
