package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "onboarding_template_tasks")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OnboardingTemplateTask extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "template_id", nullable = false)
    private OnboardingTemplate template;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "assigned_department", nullable = false, length = 50)
    private OnboardingDepartment assignedDepartment = OnboardingDepartment.HR;

    @Column(name = "default_owner_role", length = 100)
    private String defaultOwnerRole;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "priority", nullable = false, length = 20)
    private TaskPriority priority = TaskPriority.MEDIUM;

    @Builder.Default
    @Column(name = "due_days_offset", nullable = false)
    private int dueDaysOffset = 0;

    @Builder.Default
    @Column(name = "approval_required", nullable = false)
    private boolean approvalRequired = false;

    @Column(name = "dependency_order")
    private Integer dependencyOrder;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "stage", nullable = false, length = 50)
    private OnboardingLifecycleStage stage = OnboardingLifecycleStage.PRE_JOINING;

    @Column(name = "condition_expression", length = 255)
    private String conditionExpression;

    @Builder.Default
    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;
}
