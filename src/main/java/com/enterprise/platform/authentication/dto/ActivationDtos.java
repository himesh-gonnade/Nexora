package com.enterprise.platform.authentication.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

public class ActivationDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ActivationTokenInfoResponse {
        private boolean valid;
        private String officialEmail;
        private String fullName;
        private String employeeId;
        private String companyName;
        private String designation;
        private Instant expiresAt;
    }

    @Data
    public static class ActivateAccountRequest {
        @NotBlank(message = "Activation token is required")
        private String token;

        @NotBlank(message = "Password is required")
        @Size(min = 8, max = 100, message = "Password must be at least 8 characters")
        private String password;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ActivateAccountResponse {
        private String officialEmail;
        private String fullName;
        private String employeeId;
        private String companyName;
        private Instant activatedAt;
    }
}
