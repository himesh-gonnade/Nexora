package com.enterprise.platform.offboarding.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.offboarding.model.OffboardingEnums.AssetClearanceStatus;
import com.enterprise.platform.offboarding.model.OffboardingEnums.ExitType;
import com.enterprise.platform.offboarding.model.OffboardingEnums.OffboardingStatus;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "offboarding_cases")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OffboardingCase extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "membership_id", nullable = false)
    private CompanyMembership membership;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_user_id", nullable = false)
    private User employeeUser;

    @Column(name = "employee_id_code", length = 50)
    private String employeeIdCode;

    @Column(name = "employee_name", nullable = false, length = 200)
    private String employeeName;

    @Column(name = "employee_email", length = 255)
    private String employeeEmail;

    @Column(name = "department_name", length = 200)
    private String departmentName;

    @Column(name = "designation", length = 200)
    private String designation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reporting_manager_id")
    private User reportingManager;

    @Column(name = "reporting_manager_name", length = 200)
    private String reportingManagerName;

    @Enumerated(EnumType.STRING)
    @Column(name = "exit_type", nullable = false, length = 40)
    private ExitType exitType;

    @Column(name = "exit_reason", columnDefinition = "TEXT")
    private String exitReason;

    @Column(name = "resignation_date")
    private LocalDate resignationDate;

    @Column(name = "proposed_last_working_day")
    private LocalDate proposedLastWorkingDay;

    @Column(name = "actual_last_working_day")
    private LocalDate actualLastWorkingDay;

    @Column(name = "notice_period_days")
    private Integer noticePeriodDays;

    @Column(name = "notice_period_notes", columnDefinition = "TEXT")
    private String noticePeriodNotes;

    @Column(name = "hr_remarks", columnDefinition = "TEXT")
    private String hrRemarks;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 40)
    @Builder.Default
    private OffboardingStatus status = OffboardingStatus.INITIATED;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "initiated_by")
    private User initiatedBy;

    @Builder.Default
    @Column(name = "initiated_at", nullable = false)
    private Instant initiatedAt = Instant.now();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "completed_by")
    private User completedBy;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "asset_clearance_status", nullable = false, length = 40)
    @Builder.Default
    private AssetClearanceStatus assetClearanceStatus = AssetClearanceStatus.PENDING;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_clearance_approved_by")
    private User assetClearanceApprovedBy;

    @Column(name = "asset_clearance_approved_at")
    private Instant assetClearanceApprovedAt;

    @Column(name = "asset_clearance_remarks", columnDefinition = "TEXT")
    private String assetClearanceRemarks;

    @Column(name = "resignation_request_id")
    private UUID resignationRequestId;

    @Column(name = "resignation_accepted_at")
    private Instant resignationAcceptedAt;

    @Column(name = "notice_period_start_date")
    private LocalDate noticePeriodStartDate;

    @Column(name = "approved_last_working_day")
    private LocalDate approvedLastWorkingDay;

    @Builder.Default
    @Column(name = "early_release_requested", nullable = false)
    private boolean earlyReleaseRequested = false;

    @Builder.Default
    @Column(name = "early_release_approved", nullable = false)
    private boolean earlyReleaseApproved = false;

    @Builder.Default
    @Column(name = "notice_waived", nullable = false)
    private boolean noticeWaived = false;

    @Column(name = "notice_waiver_reason", columnDefinition = "TEXT")
    private String noticeWaiverReason;

    @Builder.Default
    @Column(name = "notice_buyout_amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal noticeBuyoutAmount = BigDecimal.ZERO;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "hr_owner_id")
    private User hrOwner;

    @Builder.Default
    @Column(name = "is_non_resignation_exit", nullable = false)
    private boolean nonResignationExit = false;

    @Column(name = "exception_authorization_reason", columnDefinition = "TEXT")
    private String exceptionAuthorizationReason;

    @Column(name = "cancellation_reason", columnDefinition = "TEXT")
    private String cancellationReason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cancelled_by")
    private User cancelledBy;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;
}
