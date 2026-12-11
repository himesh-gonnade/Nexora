package com.enterprise.platform.security;

import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyStatus;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.permission.Permission;
import com.enterprise.platform.role.Role;
import com.enterprise.platform.role.RoleRepository;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final RoleRepository roleRepository;

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
        return buildPrincipal(user, null);
    }

    @Transactional(readOnly = true)
    public UserPrincipal loadPrincipalById(UUID userId, UUID requestedCompanyId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.unauthorized("User account not found"));

        if (user.getStatus() != UserStatus.ACTIVE) {
            throw ApiException.forbidden("User account is not active");
        }

        return buildPrincipal(user, requestedCompanyId);
    }

    private UserPrincipal buildPrincipal(User user, UUID requestedCompanyId) {
        Set<String> roleCodes = new HashSet<>();
        Set<String> permissionCodes = new HashSet<>();
        Set<GrantedAuthority> authorities = new HashSet<>();
        UUID validatedCompanyId = null;

        if (user.getUserType() == UserType.SUPER_ADMIN) {
            roleCodes.add("SUPER_ADMIN");
            authorities.add(new SimpleGrantedAuthority("ROLE_SUPER_ADMIN"));
            roleRepository.findByCodeAndCompanyIsNull("SUPER_ADMIN").ifPresent(role -> {
                roleRepository.findByIdWithPermissions(role.getId()).ifPresent(loaded -> {
                    for (Permission p : loaded.getPermissions()) {
                        permissionCodes.add(p.getCode());
                        authorities.add(new SimpleGrantedAuthority(p.getCode()));
                    }
                });
            });
        } else if (user.getUserType() == UserType.CANDIDATE) {
            roleCodes.add("CANDIDATE");
            authorities.add(new SimpleGrantedAuthority("ROLE_CANDIDATE"));
        } else if (user.getUserType() == UserType.COMPANY_USER && requestedCompanyId != null) {
            CompanyMembership membership = membershipRepository
                    .findByUserIdAndCompanyIdWithRoles(user.getId(), requestedCompanyId)
                    .orElseThrow(() -> ApiException.tenantDenied("User does not belong to the requested company"));

            if (membership.getStatus() != MembershipStatus.ACTIVE
                    || membership.getCompany().getStatus() != CompanyStatus.ACTIVE) {
                throw ApiException.tenantDenied("Company or membership is not active");
            }

            validatedCompanyId = membership.getCompany().getId();
            for (Role role : membership.getRoles()) {
                roleCodes.add(role.getCode());
                authorities.add(new SimpleGrantedAuthority("ROLE_" + role.getCode()));
                for (Permission permission : role.getPermissions()) {
                    permissionCodes.add(permission.getCode());
                    authorities.add(new SimpleGrantedAuthority(permission.getCode()));
                }
            }
            for (Permission permission : membership.getExtraPermissions()) {
                permissionCodes.add(permission.getCode());
                authorities.add(new SimpleGrantedAuthority(permission.getCode()));
            }
        }

        return new UserPrincipal(user, validatedCompanyId, roleCodes, permissionCodes, authorities);
    }
}
