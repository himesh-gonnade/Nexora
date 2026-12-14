package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "onboarding_tasks")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OnboardingTask extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "onboarding_id", nullable = false)
    private OnboardingRecord onboarding;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private OnboardingTaskStatus status;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "assigned_department", nullable = false, length = 50)
    private OnboardingDepartment assignedDepartment = OnboardingDepartment.HR;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_to_user_id")
    private User assignedToUser;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "priority", nullable = false, length = 20)
    private TaskPriority priority = TaskPriority.MEDIUM;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "stage", nullable = false, length = 50)
    private OnboardingLifecycleStage stage = OnboardingLifecycleStage.PRE_JOINING;

    @Builder.Default
    @Column(name = "approval_required", nullable = false)
    private boolean approvalRequired = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approved_by")
    private User approvedBy;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "depends_on_task_id")
    private OnboardingTask dependsOnTask;

    @Column(name = "attachment_name", length = 255)
    private String attachmentName;

    @Column(name = "comments", columnDefinition = "TEXT")
    private String comments;

    @Column(name = "reminder_sent_at")
    private Instant reminderSentAt;

    @Builder.Default
    @Column(name = "requires_manager_approval", nullable = false)
    private boolean requiresManagerApproval = false;

    @Column(name = "manager_approved")
    private Boolean managerApproved;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "manager_approved_by")
    private User managerApprovedBy;

    @Column(name = "manager_approved_at")
    private Instant managerApprovedAt;

    @Column(name = "manager_approval_notes", columnDefinition = "TEXT")
    private String managerApprovalNotes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "stage_id")
    private OnboardingStage configurableStage;

    @Column(name = "stage_code", length = 80)
    private String stageCode;

    @Builder.Default
    @Column(name = "assigned_to_type", nullable = false, length = 50)
    private String assignedToType = "HR";

    @Builder.Default
    @Column(name = "mandatory", nullable = false)
    private boolean mandatory = true;

    @Builder.Default
    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 1;

    @Column(name = "remarks", columnDefinition = "TEXT")
    private String remarks;

    @Builder.Default
    @Column(name = "execution_mode", nullable = false, length = 20)
    private String executionMode = "PARALLEL";

    @Builder.Default
    @Column(name = "due_date_rule", nullable = false, length = 30)
    private String dueDateRule = "ON_JOINING";

    @Column(name = "approaching_reminder_sent_at")
    private Instant approachingReminderSentAt;

    @Column(name = "source_stage_task_id")
    private java.util.UUID sourceStageTaskId;
}
