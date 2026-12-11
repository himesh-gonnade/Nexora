package com.enterprise.platform.company.dto;

import com.enterprise.platform.company.MembershipStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public class CompanyAdminDtos {

    @Data
    public static class InviteCompanyUserRequest {
        @NotBlank(message = "Full name is required")
        @Size(min = 2, max = 150)
        private String fullName;

        @NotBlank(message = "Email is required")
        @Email(message = "Must be a valid email address")
        private String email;

        @NotBlank(message = "Initial password is required")
        @Size(min = 8, max = 100)
        private String password;

        private String phone;
        private UUID departmentId;
        private List<UUID> roleIds;
    }

    @Data
    public static class UpdateCompanyUserRequest {
        private UUID departmentId;
        private List<UUID> roleIds;
        private UUID reportingManagerId;
        private String designation;
        private String employmentType;
        private String workLocation;
    }

    @Data
    public static class UpdateMembershipStatusRequest {
        @NotNull(message = "Status is required")
        private MembershipStatus status;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CompanyUserResponse {
        private UUID membershipId;
        private UUID userId;
        private String email;
        private String fullName;
        private String phone;
        private MembershipStatus status;
        private UUID departmentId;
        private String departmentName;
        private Set<String> roles;
        private List<UUID> roleIds;
        private Instant joinedAt;
        private String employeeId;
        private String designation;
        private String employmentType;
        private String workLocation;
        private LocalDate joiningDate;
        private String personalEmail;
        private String address;
        private UUID reportingManagerId;
        private String reportingManagerName;
        private String accountActivationStatus;
        private String employmentStatus;
        private UUID sourceOfferId;
    }

    @Data
    public static class DepartmentRequest {
        @NotBlank(message = "Department name is required")
        @Size(min = 2, max = 150)
        private String name;

        @NotBlank(message = "Department code is required")
        @Size(min = 2, max = 50)
        private String code;

        private String description;
        private boolean active = true;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DepartmentResponse {
        private UUID id;
        private String name;
        private String code;
        private String description;
        private boolean active;
        private Instant createdAt;
    }
}
