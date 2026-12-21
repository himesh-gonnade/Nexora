package com.enterprise.platform.company.dto;

import com.enterprise.platform.company.CompanyStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

public class CompanyDtos {

    @Data
    public static class CreateCompanyRequest {
        @NotBlank(message = "Company name is required")
        @Size(min = 2, max = 255)
        private String name;

        @Size(max = 150)
        private String slug;

        @Size(max = 255)
        private String domain;

        @Size(max = 150)
        private String industry;

        @Size(max = 100)
        private String size;
    }

    @Data
    public static class UpdateCompanyProfileRequest {
        @NotBlank(message = "Company name is required")
        @Size(min = 2, max = 255)
        private String name;

        @Size(max = 255)
        private String domain;

        @Size(max = 150)
        private String industry;

        @Size(max = 100)
        private String size;
    }

    @Data
    public static class UpdateCompanyStatusRequest {
        @NotNull(message = "Status is required")
        private CompanyStatus status;
    }

    @Data
    public static class CreateCompanyAdminRequest {
        @NotBlank(message = "Full name is required")
        @Size(min = 2, max = 150)
        private String fullName;

        @NotBlank(message = "Email is required")
        @jakarta.validation.constraints.Email
        private String email;

        @NotBlank(message = "Password is required")
        @Size(min = 8, max = 100)
        private String password;

        private String phone;
    }

    @Data
    public static class UpdateCompanyAdminRequest {
        @NotBlank(message = "Full name is required")
        @Size(min = 2, max = 150)
        private String fullName;

        @NotBlank(message = "Email is required")
        @jakarta.validation.constraints.Email
        private String email;

        @Size(max = 50)
        private String phone;

        private com.enterprise.platform.company.MembershipStatus status;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CompanyResponse {
        private UUID id;
        private String name;
        private String slug;
        private String domain;
        private CompanyStatus status;
        private String industry;
        private String size;
        private Instant createdAt;
        private Instant updatedAt;
        private long memberCount;
        private long adminCount;
        private long enabledModuleCount;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PlatformStatsResponse {
        private long totalCompanies;
        private long activeCompanies;
        private long suspendedCompanies;
        private long totalUsers;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CompanyAdminResponse {
        private UUID membershipId;
        private UUID userId;
        private UUID companyId;
        private String companyName;
        private String fullName;
        private String email;
        private String phone;
        private com.enterprise.platform.company.MembershipStatus status;
        private Instant joinedAt;
    }
}
