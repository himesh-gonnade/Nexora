package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "bank_verification_history")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BankVerificationHistory extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "onboarding_id", nullable = false)
    private OnboardingRecord onboarding;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "payroll_details_id", nullable = false)
    private PayrollOnboardingDetails payrollDetails;

    @Column(name = "action", nullable = false, length = 60)
    private String action;

    @Column(name = "status", nullable = false, length = 50)
    private String status;

    @Column(name = "bank_name", length = 150)
    private String bankName;

    @Column(name = "account_holder_name", length = 200)
    private String accountHolderName;

    @Column(name = "account_number_masked", length = 100)
    private String accountNumberMasked;

    @Column(name = "ifsc_or_routing_code", length = 50)
    private String ifscOrRoutingCode;

    @Column(name = "branch_name", length = 150)
    private String branchName;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "actor_user_id")
    private User actorUser;

    @Column(name = "remarks", columnDefinition = "TEXT")
    private String remarks;
}
