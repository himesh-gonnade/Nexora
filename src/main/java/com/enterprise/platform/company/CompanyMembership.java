package com.enterprise.platform.company;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.permission.Permission;
import com.enterprise.platform.role.Role;
import com.enterprise.platform.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(
    name = "company_memberships",
    uniqueConstraints = @UniqueConstraint(name = "uk_memberships_user_company", columnNames = {"user_id", "company_id"})
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CompanyMembership extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    private Department department;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private MembershipStatus status;

    @Builder.Default
    @Column(name = "is_default", nullable = false)
    private boolean defaultCompany = false;

    @Column(name = "joined_at")
    private Instant joinedAt;

    @Column(name = "employee_id", length = 50)
    private String employeeId;

    @Column(name = "designation", length = 200)
    private String designation;

    @Column(name = "employment_type", length = 50)
    private String employmentType;

    @Column(name = "work_location", length = 200)
    private String workLocation;

    @Column(name = "joining_date")
    private LocalDate joiningDate;

    @Builder.Default
    @Column(name = "notice_period_days")
    private Integer noticePeriodDays = 30;

    @Column(name = "personal_email", length = 255)
    private String personalEmail;

    @Column(name = "address", columnDefinition = "TEXT")
    private String address;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reporting_manager_id")
    private User reportingManager;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "source_candidate_user_id")
    private User sourceCandidateUser;

    @Column(name = "source_candidate_record_id")
    private UUID sourceCandidateRecordId;

    @Column(name = "source_application_id")
    private UUID sourceApplicationId;

    @Column(name = "source_offer_id")
    private UUID sourceOfferId;

    @Builder.Default
    @Column(name = "account_activation_status", nullable = false, length = 50)
    private String accountActivationStatus = "ACTIVATED";

    @Builder.Default
    @Column(name = "employment_status", nullable = false, length = 50)
    private String employmentStatus = "ACTIVE";

    @Builder.Default
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "membership_roles",
        joinColumns = @JoinColumn(name = "membership_id"),
        inverseJoinColumns = @JoinColumn(name = "role_id")
    )
    private Set<Role> roles = new HashSet<>();

    @Builder.Default
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "membership_permissions",
        joinColumns = @JoinColumn(name = "membership_id"),
        inverseJoinColumns = @JoinColumn(name = "permission_id")
    )
    private Set<Permission> extraPermissions = new HashSet<>();
}
