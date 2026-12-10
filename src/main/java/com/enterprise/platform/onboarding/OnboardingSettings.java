package com.enterprise.platform.onboarding;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "onboarding_settings")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OnboardingSettings extends BaseEntity {

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false, unique = true)
    private Company company;

    @Builder.Default
    @Column(name = "auto_start_on_offer_accept", nullable = false)
    private boolean autoStartOnOfferAccept = true;

    @Builder.Default
    @Column(name = "allow_activation_with_non_critical_tasks", nullable = false)
    private boolean allowActivationWithNonCriticalTasks = true;

    @Builder.Default
    @Column(name = "default_due_days_offset", nullable = false)
    private int defaultDueDaysOffset = 7;

    @Builder.Default
    @Column(name = "email_notifications_enabled", nullable = false)
    private boolean emailNotificationsEnabled = true;

    @Builder.Default
    @Column(name = "in_app_notifications_enabled", nullable = false)
    private boolean inAppNotificationsEnabled = true;

    @Builder.Default
    @Column(name = "task_assignment_alerts", nullable = false)
    private boolean taskAssignmentAlerts = true;

    @Builder.Default
    @Column(name = "due_date_reminders", nullable = false)
    private boolean dueDateReminders = true;

    @Builder.Default
    @Column(name = "overdue_notifications", nullable = false)
    private boolean overdueNotifications = true;

    @Builder.Default
    @Column(name = "reminder_days_before_due", nullable = false)
    private int reminderDaysBeforeDue = 2;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "default_hr_owner_id")
    private User defaultHrOwner;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "default_it_owner_id")
    private User defaultItOwner;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "default_finance_owner_id")
    private User defaultFinanceOwner;

    @Builder.Default
    @Column(name = "e_signature_provider", nullable = false, length = 100)
    private String eSignatureProvider = "INTERNAL_ESIGN_READY";
}
