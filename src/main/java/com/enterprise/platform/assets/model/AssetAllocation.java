package com.enterprise.platform.assets.model;

import com.enterprise.platform.assets.model.AssetEnums.AllocationStatus;
import com.enterprise.platform.assets.model.AssetEnums.AssetCondition;
import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.onboarding.OnboardingRecord;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "am_asset_allocations")
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class AssetAllocation extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "membership_id")
    private CompanyMembership membership;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "onboarding_id")
    private OnboardingRecord onboarding;

    @Column(name = "allocation_date", nullable = false)
    private LocalDate allocationDate;

    @Column(name = "expected_return_date")
    private LocalDate expectedReturnDate;

    @Column(name = "actual_return_date")
    private LocalDate actualReturnDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 40)
    @Builder.Default
    private AllocationStatus status = AllocationStatus.ACTIVE;

    @Enumerated(EnumType.STRING)
    @Column(name = "condition_at_allocation", length = 40)
    private AssetCondition conditionAtAllocation;

    @Enumerated(EnumType.STRING)
    @Column(name = "condition_at_return", length = 40)
    private AssetCondition conditionAtReturn;

    @Column(name = "allocation_notes", columnDefinition = "TEXT")
    private String allocationNotes;

    @Column(name = "return_notes", columnDefinition = "TEXT")
    private String returnNotes;

    @Column(name = "return_requested_at")
    private Instant returnRequestedAt;

    @Column(name = "return_requested_by")
    private java.util.UUID returnRequestedBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "return_request_condition", length = 40)
    private AssetCondition returnRequestCondition;

    @Column(name = "return_request_notes", columnDefinition = "TEXT")
    private String returnRequestNotes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "allocated_by")
    private User allocatedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "returned_by")
    private User returnedBy;
}
