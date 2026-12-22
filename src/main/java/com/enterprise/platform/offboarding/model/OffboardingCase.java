package com.enterprise.platform.offboarding.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.offboarding.model.OffboardingEnums.ExitType;
import com.enterprise.platform.offboarding.model.OffboardingEnums.OffboardingStatus;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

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
}
