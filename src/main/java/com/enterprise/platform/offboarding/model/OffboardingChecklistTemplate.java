package com.enterprise.platform.offboarding.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.offboarding.model.OffboardingEnums.OffboardingCategory;
import com.enterprise.platform.offboarding.model.OffboardingEnums.OffboardingDepartment;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "offboarding_checklist_templates")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OffboardingChecklistTemplate extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 60)
    private OffboardingCategory category;

    @Column(name = "title", nullable = false, length = 250)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Builder.Default
    @Column(name = "mandatory", nullable = false)
    private boolean mandatory = true;

    @Builder.Default
    @Column(name = "approval_required", nullable = false)
    private boolean approvalRequired = false;

    @Enumerated(EnumType.STRING)
    @Column(name = "assigned_department", nullable = false, length = 60)
    @Builder.Default
    private OffboardingDepartment assignedDepartment = OffboardingDepartment.HR;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "default_assignee_user_id")
    private User defaultAssigneeUser;

    @Builder.Default
    @Column(name = "due_days_before_lwd", nullable = false)
    private int dueDaysBeforeLwd = 0;

    @Builder.Default
    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;

    @Builder.Default
    @Column(name = "enabled", nullable = false)
    private boolean enabled = true;
}
