package com.enterprise.platform.offboarding.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.offboarding.model.OffboardingEnums.ManagerRecommendation;
import com.enterprise.platform.offboarding.model.OffboardingEnums.ResignationStatus;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
    name = "offboarding_resignation_requests",
    uniqueConstraints = @UniqueConstraint(name = "uk_ob_res_code", columnNames = {"company_id", "request_code"})
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OffboardingResignationRequest extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "request_code", nullable = false, length = 40)
    private String requestCode;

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

    @Column(name = "submission_date", nullable = false)
    private LocalDate submissionDate;

    @Column(name = "proposed_last_working_day", nullable = false)
    private LocalDate proposedLastWorkingDay;

    @Column(name = "approved_last_working_day")
    private LocalDate approvedLastWorkingDay;

    @Builder.Default
    @Column(name = "contractual_notice_days", nullable = false)
    private int contractualNoticeDays = 30;

    @Column(name = "reason", nullable = false, length = 200)
    private String reason;

    @Column(name = "detailed_explanation", nullable = false, columnDefinition = "TEXT")
    private String detailedExplanation;

    @Column(name = "letter_filename", nullable = false, length = 255)
    private String letterFilename;

    @Column(name = "letter_content_type", nullable = false, length = 150)
    private String letterContentType;

    @Column(name = "letter_data", nullable = false)
    private byte[] letterData;

    @Column(name = "support_doc_filename", length = 255)
    private String supportDocFilename;

    @Column(name = "support_doc_content_type", length = 150)
    private String supportDocContentType;

    @Column(name = "support_doc_data")
    private byte[] supportDocData;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 40)
    @Builder.Default
    private ResignationStatus status = ResignationStatus.PENDING_HR_REVIEW;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "hr_reviewer_id")
    private User hrReviewer;

    @Column(name = "hr_reviewed_at")
    private Instant hrReviewedAt;

    @Column(name = "hr_decision_remarks", columnDefinition = "TEXT")
    private String hrDecisionRemarks;

    @Column(name = "lwd_change_reason", columnDefinition = "TEXT")
    private String lwdChangeReason;

    @Enumerated(EnumType.STRING)
    @Column(name = "manager_recommendation", length = 40)
    private ManagerRecommendation managerRecommendation;

    @Column(name = "manager_comments", columnDefinition = "TEXT")
    private String managerComments;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "manager_reviewed_by")
    private User managerReviewedBy;

    @Column(name = "manager_reviewed_at")
    private Instant managerReviewedAt;

    @Column(name = "withdrawal_reason", columnDefinition = "TEXT")
    private String withdrawalReason;

    @Column(name = "withdrawal_requested_at")
    private Instant withdrawalRequestedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "withdrawal_reviewed_by")
    private User withdrawalReviewedBy;

    @Column(name = "withdrawal_reviewed_at")
    private Instant withdrawalReviewedAt;

    @Column(name = "withdrawal_decision_remarks", columnDefinition = "TEXT")
    private String withdrawalDecisionRemarks;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "offboarding_case_id")
    private OffboardingCase offboardingCase;
}
