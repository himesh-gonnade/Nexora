package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Entity
@Table(name = "onboarding_stage_tasks")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OnboardingStageTask extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "stage_id", nullable = false)
    private OnboardingStage stage;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Builder.Default
    @Column(name = "assigned_to_type", nullable = false, length = 50)
    private String assignedToType = "HR";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_user_id")
    private User assignedUser;

    @Builder.Default
    @Column(name = "due_days_offset", nullable = false)
    private int dueDaysOffset = 0;

    @Builder.Default
    @Column(name = "mandatory", nullable = false)
    private boolean mandatory = true;

    @Builder.Default
    @Column(name = "requires_approval", nullable = false)
    private boolean requiresApproval = false;

    @Builder.Default
    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Builder.Default
    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 1;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "template_id")
    private OnboardingTemplate template;

    @Builder.Default
    @Column(name = "execution_mode", nullable = false, length = 20)
    private String executionMode = "PARALLEL"; // SEQUENTIAL, PARALLEL

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "prerequisite_task_id")
    private OnboardingStageTask prerequisiteTask;

    @Builder.Default
    @Column(name = "due_date_rule", nullable = false, length = 30)
    private String dueDateRule = "ON_JOINING"; // BEFORE_JOINING, ON_JOINING, AFTER_JOINING, CUSTOM

    @Column(name = "custom_due_date")
    private LocalDate customDueDate;
}
