package com.enterprise.platform.role.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Set;
import java.util.UUID;

public class RoleDtos {

    @Data
    public static class CreateRoleRequest {
        @NotBlank(message = "Role name is required")
        @Size(min = 2, max = 150)
        private String name;

        @Size(max = 100)
        private String code;

        private String description;
        private List<UUID> permissionIds;
    }

    @Data
    public static class UpdateRoleRequest {
        @NotBlank(message = "Role name is required")
        @Size(min = 2, max = 150)
        private String name;

        private String description;
    }

    @Data
    public static class UpdateRolePermissionsRequest {
        @NotNull(message = "permissionIds is required")
        private List<UUID> permissionIds;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PermissionResponse {
        private UUID id;
        private String code;
        private String name;
        private String category;
        private String description;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RoleResponse {
        private UUID id;
        private String name;
        private String code;
        private boolean system;
        private String description;
        private Set<PermissionResponse> permissions;
    }
}
