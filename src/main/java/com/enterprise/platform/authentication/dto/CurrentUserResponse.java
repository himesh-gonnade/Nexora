package com.enterprise.platform.authentication.dto;

import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Set;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CurrentUserResponse {
    private UUID id;
    private String email;
    private String fullName;
    private String phone;
    private UserType userType;
    private UserStatus status;
    private UUID activeCompanyId;
    private Set<String> roles;
    private Set<String> permissions;
    private List<MembershipSummaryDto> memberships;
}
