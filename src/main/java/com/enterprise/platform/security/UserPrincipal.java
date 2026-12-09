package com.enterprise.platform.security;

import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import lombok.Getter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;

@Getter
public class UserPrincipal implements UserDetails {

    private final UUID id;
    private final String email;
    private final String passwordHash;
    private final String fullName;
    private final UserType userType;
    private final UserStatus status;
    private final UUID activeCompanyId;
    private final Set<String> roleCodes;
    private final Set<String> permissionCodes;
    private final Collection<? extends GrantedAuthority> authorities;

    public UserPrincipal(
            User user,
            UUID activeCompanyId,
            Set<String> roleCodes,
            Set<String> permissionCodes,
            Collection<? extends GrantedAuthority> authorities
    ) {
        this.id = user.getId();
        this.email = user.getEmail();
        this.passwordHash = user.getPasswordHash();
        this.fullName = user.getFullName();
        this.userType = user.getUserType();
        this.status = user.getStatus();
        this.activeCompanyId = activeCompanyId;
        this.roleCodes = roleCodes;
        this.permissionCodes = permissionCodes;
        this.authorities = authorities;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return authorities;
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return status != UserStatus.SUSPENDED;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return status == UserStatus.ACTIVE;
    }
}
