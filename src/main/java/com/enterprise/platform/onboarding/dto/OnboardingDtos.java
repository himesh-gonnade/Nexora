package com.enterprise.platform.onboarding.dto;

import com.enterprise.platform.onboarding.OnboardingStatus;
import com.enterprise.platform.onboarding.OnboardingTaskStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public class OnboardingDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingTaskResponse {
        private UUID id;
        private String title;
        private String description;
        private OnboardingTaskStatus status;
        private LocalDate dueDate;
        private Instant completedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OnboardingRecordResponse {
        private UUID id;
        private UUID candidateUserId;
        private String candidateName;
        private String candidateEmail;
        private String positionTitle;
        private LocalDate startDate;
        private OnboardingStatus status;
        private List<OnboardingTaskResponse> tasks;
        private Instant createdAt;
    }

    @Data
    public static class CreateOnboardingTaskRequest {
        @NotBlank(message = "Task title is required")
        private String title;
        private String description;
        private LocalDate dueDate;
    }

    @Data
    public static class UpdateOnboardingTaskStatusRequest {
        @NotNull(message = "Status is required")
        private OnboardingTaskStatus status;
    }
}
