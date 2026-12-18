package com.enterprise.platform.training;

import com.enterprise.platform.training.OrientationTrainingSession.SessionStatus;
import com.enterprise.platform.training.OrientationTrainingSession.SessionType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public class OrientationTrainingDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AssignedEmployeeDto {
        private UUID membershipId;
        private String fullName;
        private String email;
        private String employeeId;
        private String departmentName;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OrientationTrainingSessionDto {
        private UUID id;
        private String title;
        private SessionType sessionType;
        private String description;
        private String trainerName;
        private LocalDate sessionDate;
        private LocalTime startTime;
        private LocalTime endTime;
        private String meetingLocation;
        private String meetingLink;
        private String additionalInstructions;
        private SessionStatus status;
        private String createdByName;
        private Instant createdAt;
        private List<AssignedEmployeeDto> assignedEmployees;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SaveOrientationTrainingSessionRequest {
        @NotBlank(message = "Session title is required")
        private String title;
        @NotNull(message = "Session type is required")
        private SessionType sessionType;
        private String description;
        @NotBlank(message = "Trainer / Instructor name is required")
        private String trainerName;
        @NotNull(message = "Session date is required")
        private LocalDate sessionDate;
        @NotNull(message = "Start time is required")
        private LocalTime startTime;
        @NotNull(message = "End time is required")
        private LocalTime endTime;
        private String meetingLocation;
        private String meetingLink;
        private String additionalInstructions;
        private SessionStatus status;
        @NotEmpty(message = "Assign at least one employee to the session")
        private List<UUID> membershipIds;
    }
}
