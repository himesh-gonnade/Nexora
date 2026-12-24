package com.enterprise.platform.offboarding.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.offboarding.model.OffboardingEnums.ExitInterviewStatus;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "offboarding_exit_interviews",
    uniqueConstraints = @UniqueConstraint(name = "uk_ob_ei_case", columnNames = {"offboarding_case_id"})
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OffboardingExitInterview extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "offboarding_case_id", nullable = false)
    private OffboardingCase offboardingCase;

    @Column(name = "scheduled_at")
    private Instant scheduledAt;

    @Column(name = "conducted_at")
    private Instant conductedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "interviewer_user_id")
    private User interviewerUser;

    @Column(name = "interviewer_name", length = 200)
    private String interviewerName;

    @Column(name = "reason_for_leaving", length = 250)
    private String reasonForLeaving;

    @Column(name = "satisfaction_rating")
    private Integer satisfactionRating;

    @Column(name = "would_recommend")
    private Boolean wouldRecommend;

    @Column(name = "employee_feedback", columnDefinition = "TEXT")
    private String employeeFeedback;

    @Column(name = "confidential_hr_comments", columnDefinition = "TEXT")
    private String confidentialHrComments;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 40)
    @Builder.Default
    private ExitInterviewStatus status = ExitInterviewStatus.SCHEDULED;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "updated_by")
    private UUID updatedBy;
}
