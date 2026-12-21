package com.enterprise.platform.hiring.dto;

import com.enterprise.platform.company.MembershipStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public class EmployeeConversionDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ConversionCandidateSummary {
        private UUID offerId;
        private UUID applicationId;
        private UUID jobId;
        private String jobTitle;
        private UUID candidateUserId;
        private UUID candidateRecordId;
        private String fullName;
        private String personalEmail;
        private String phone;
        private String address;
        private String skills;
        private Integer experienceYears;
        private String highestEducation;
        private String linkedinUrl;
        private String resumeFilename;
        private boolean hasResume;

        // Offer Details
        private String offeredDesignation;
        private String offeredCtc;
        private LocalDate joiningDate;
        private String offerTerms;
        private Instant offerSentAt;
        private Instant offerAcceptedAt;

        // Conversion & Onboarding Status
        private String conversionStatus; // PENDING_ACCOUNT_CREATION, EMPLOYEE_ACCOUNT_CREATED, ACCOUNT_ACTIVATED
        private String recruitmentStatus;
        private String accountActivationStatus;
        private String onboardingStatus;
        private String employmentStatus;

        // Created Employee Info (if already converted)
        private UUID membershipId;
        private UUID employeeUserId;
        private String employeeId;
        private String officialEmail;
        private UUID departmentId;
        private String departmentName;
        private UUID reportingManagerId;
        private String reportingManagerName;
        private UUID onboardingId;
        private String suggestedEmployeeId;
    }

    @Data
    public static class ConvertCandidateRequest {
        private String fullName;
        private String phone;
        private String address;

        @NotBlank(message = "Official company email is required")
        @Email(message = "Must be a valid official email address")
        private String officialEmail;

        private String employeeId;
        private UUID departmentId;

        @NotBlank(message = "Designation is required")
        private String designation;

        private String employmentType;
        private LocalDate joiningDate;
        private String workLocation;

        @NotEmpty(message = "At least one role must be assigned")
        private List<UUID> roleIds;

        private List<UUID> extraPermissionIds;
        private UUID reportingManagerId;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ConversionOptionsResponse {
        private List<com.enterprise.platform.company.dto.CompanyAdminDtos.DepartmentResponse> departments;
        private List<com.enterprise.platform.role.dto.RoleDtos.RoleResponse> roles;
        private List<com.enterprise.platform.role.dto.RoleDtos.PermissionResponse> permissions;
        private List<com.enterprise.platform.company.dto.CompanyAdminDtos.CompanyUserResponse> managers;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ConvertCandidateResponse {
        private UUID membershipId;
        private UUID employeeUserId;
        private String employeeId;
        private String officialEmail;
        private String personalEmail;
        private String fullName;
        private String designation;
        private MembershipStatus membershipStatus;
        private String accountActivationStatus;
        private String employmentStatus;
        private UUID onboardingId;
        private String reportingManagerName;
        private String activationLink;
        private Instant activationExpiresAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EligibleCandidateDto {
        private UUID candidateId;
        private String fullName;
        private String email;
        private String phone;
        private String location;
        private String appliedPosition;
        private UUID departmentId;
        private String departmentName;
        private String recruitmentStatus;
        private boolean offerAccepted;
        private boolean alreadyConverted;
        private String skills;
        private Integer experienceYears;
        private String highestEducation;
        private String linkedinUrl;
        private UUID applicationId;
        private UUID offerId;
        private String suggestedEmployeeId;
    }
}
