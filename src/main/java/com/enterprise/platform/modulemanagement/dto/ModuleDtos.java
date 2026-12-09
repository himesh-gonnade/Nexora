package com.enterprise.platform.modulemanagement.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public class ModuleDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ModuleResponse {
        private UUID id;
        private String code;
        private String name;
        private String description;
        private boolean activeByDefault;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CompanyModuleResponse {
        private UUID id;
        private UUID moduleId;
        private String moduleCode;
        private String moduleName;
        private String description;
        private boolean enabled;
        private Instant assignedAt;
    }

    @Data
    public static class AssignModulesRequest {
        @NotEmpty(message = "At least one moduleId must be provided")
        private List<UUID> moduleIds;
    }

    @Data
    public static class UpdateModuleStatusRequest {
        @NotNull(message = "enabled flag is required")
        private Boolean enabled;
    }

    @Data
    public static class CreateModuleRequest {
        @jakarta.validation.constraints.NotBlank(message = "Module code is required")
        @jakarta.validation.constraints.Size(min = 2, max = 100)
        private String code;

        @jakarta.validation.constraints.NotBlank(message = "Module name is required")
        @jakarta.validation.constraints.Size(min = 2, max = 150)
        private String name;

        private String description;
        private boolean activeByDefault = false;
    }
}
