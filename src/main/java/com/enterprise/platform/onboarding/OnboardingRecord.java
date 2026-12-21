package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.Department;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "onboarding_records")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OnboardingRecord extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "candidate_user_id", nullable = false)
    private User candidateUser;

    @Column(name = "application_id")
    private UUID applicationId;

    @Column(name = "offer_id", unique = true)
    private UUID offerId;

    @Column(name = "candidate_record_id")
    private UUID candidateRecordId;

    @Column(name = "position_title", nullable = false, length = 200)
    private String positionTitle;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private OnboardingStatus status;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "template_id")
    private OnboardingTemplate template;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    private Department department;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "coordinator_user_id")
    private User coordinatorUser;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reporting_manager_id")
    private User reportingManager;

    @Column(name = "offered_ctc", length = 100)
    private String offeredCtc;

    @Column(name = "recruitment_source", length = 150)
    private String recruitmentSource;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "lifecycle_stage", nullable = false, length = 50)
    private OnboardingLifecycleStage lifecycleStage = OnboardingLifecycleStage.OFFER_ACCEPTED;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "activation_status", nullable = false, length = 50)
    private EmployeeActivationStatus activationStatus = EmployeeActivationStatus.NOT_ACTIVATED;

    @Column(name = "activated_at")
    private Instant activatedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "activated_membership_id")
    private CompanyMembership activatedMembership;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "employee_user_id")
    private User employeeUser;

    @Column(name = "employee_id_code", length = 50)
    private String employeeIdCode;

    @Builder.Default
    @Column(name = "joining_confirmed", nullable = false)
    private boolean joiningConfirmed = false;

    @Column(name = "joining_confirmed_at")
    private Instant joiningConfirmedAt;

    @Column(name = "hold_reason", columnDefinition = "TEXT")
    private String holdReason;

    @Column(name = "cancellation_reason", columnDefinition = "TEXT")
    private String cancellationReason;

    @Column(name = "completed_at")
    private Instant completedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "current_stage_id")
    private OnboardingStage currentStage;

    @Builder.Default
    @Column(name = "recruitment_status", nullable = false, length = 40)
    private String recruitmentStatus = "OFFER_ACCEPTED"; // OFFER_ACCEPTED, HIRED

    @Builder.Default
    @Column(name = "account_status", nullable = false, length = 40)
    private String accountStatus = "PENDING_ACTIVATION"; // PENDING_ACTIVATION, ACTIVE, DISABLED

    @Builder.Default
    @Column(name = "employment_status", nullable = false, length = 40)
    private String employmentStatus = "PRE_JOINING"; // PRE_JOINING, ACTIVE, ON_LEAVE, RESIGNED, TERMINATED

    @Builder.Default
    @Column(name = "probation_status", nullable = false, length = 40)
    private String probationStatus = "NOT_APPLICABLE"; // NOT_APPLICABLE, PENDING, IN_PROGRESS, COMPLETED

    @Builder.Default
    @Column(name = "ready_to_start", nullable = false)
    private boolean readyToStart = false;

    @Column(name = "readiness_updated_at")
    private Instant readinessUpdatedAt;

    @Column(name = "readiness_notes", columnDefinition = "TEXT")
    private String readinessNotes;
}
