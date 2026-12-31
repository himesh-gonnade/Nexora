package com.enterprise.platform.authentication;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.authentication.dto.ActivationDtos.*;
import com.enterprise.platform.authentication.dto.AuthResponse;
import com.enterprise.platform.authentication.dto.CandidateRegisterRequest;
import com.enterprise.platform.authentication.dto.ChangePasswordRequest;
import com.enterprise.platform.authentication.dto.CurrentUserResponse;
import com.enterprise.platform.authentication.dto.LoginRequest;
import com.enterprise.platform.authentication.dto.LogoutRequest;
import com.enterprise.platform.authentication.dto.MembershipSummaryDto;
import com.enterprise.platform.authentication.dto.RefreshTokenRequest;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyStatus;
import com.enterprise.platform.company.EmployeeActivationToken;
import com.enterprise.platform.company.EmployeeActivationTokenRepository;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.onboarding.EmployeeActivationStatus;
import com.enterprise.platform.onboarding.OnboardingLifecycleStage;
import com.enterprise.platform.onboarding.OnboardingRecord;
import com.enterprise.platform.onboarding.OnboardingRecordRepository;
import com.enterprise.platform.onboarding.OnboardingStatus;
import com.enterprise.platform.config.JwtProperties;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.exception.ErrorCode;
import com.enterprise.platform.role.Role;
import com.enterprise.platform.security.CustomUserDetailsService;
import com.enterprise.platform.security.JwtTokenProvider;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final EmployeeActivationTokenRepository activationTokenRepository;
    private final OnboardingRecordRepository onboardingRecordRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final JwtProperties jwtProperties;
    private final CustomUserDetailsService userDetailsService;
    private final AuditService auditService;

    @Transactional
    public AuthResponse registerCandidate(CandidateRegisterRequest request, String ipAddress) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw ApiException.conflict("An account with this email already exists");
        }

        User candidate = User.builder()
                .email(normalizedEmail)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .fullName(request.getFullName().trim())
                .phone(request.getPhone() != null ? request.getPhone().trim() : null)
                .userType(UserType.CANDIDATE)
                .status(UserStatus.ACTIVE)
                .emailVerified(false)
                .lastLoginAt(Instant.now())
                .build();

        User saved = userRepository.save(candidate);

        auditService.log(
                null,
                saved.getId(),
                saved.getEmail(),
                "CANDIDATE_REGISTERED",
                "USER",
                saved.getId().toString(),
                "Public candidate self-registration",
                ipAddress
        );

        return issueTokensForUser(saved, null, UUID.randomUUID(), List.of(), false);
    }

    @Transactional
    public AuthResponse login(LoginRequest request, String ipAddress) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> ApiException.invalidCredentials("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw ApiException.invalidCredentials("Invalid email or password");
        }

        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new ApiException(ErrorCode.ACCOUNT_DISABLED, "Your account is " + user.getStatus().name().toLowerCase());
        }

        user.setLastLoginAt(Instant.now());
        userRepository.save(user);

        List<CompanyMembership> memberships = List.of();
        UUID activeCompanyId = null;
        boolean requiresCompanySelection = false;

        if (user.getUserType() == UserType.COMPANY_USER) {
            memberships = membershipRepository.findActiveMembershipsWithRoles(
                    user.getId(), MembershipStatus.ACTIVE, CompanyStatus.ACTIVE
            );

            if (memberships.isEmpty()) {
                throw ApiException.forbidden("No active company membership found for this account");
            }

            if (request.getCompanyId() != null) {
                CompanyMembership selected = memberships.stream()
                        .filter(m -> m.getCompany().getId().equals(request.getCompanyId()))
                        .findFirst()
                        .orElseThrow(() -> ApiException.tenantDenied("User does not have access to the selected company"));
                activeCompanyId = selected.getCompany().getId();
            } else if (memberships.size() == 1) {
                activeCompanyId = memberships.get(0).getCompany().getId();
            } else {
                requiresCompanySelection = true;
            }
        }

        auditService.log(
                activeCompanyId,
                user.getId(),
                user.getEmail(),
                "USER_LOGIN",
                "USER",
                user.getId().toString(),
                "User authenticated successfully",
                ipAddress
        );

        return issueTokensForUser(user, activeCompanyId, UUID.randomUUID(), memberships, requiresCompanySelection);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse refresh(RefreshTokenRequest request, String ipAddress) {
        String tokenHash = sha256(request.getRefreshToken());
        RefreshToken existing = refreshTokenRepository.findByTokenHashWithUser(tokenHash)
                .orElseThrow(() -> ApiException.invalidToken("Invalid refresh token"));

        if (existing.isRevoked()) {
            // Reuse detection: revoke entire token family
            refreshTokenRepository.revokeFamily(existing.getTokenFamily());
            throw ApiException.invalidToken("Refresh token has been revoked. Please sign in again.");
        }

        if (existing.getExpiresAt().isBefore(Instant.now())) {
            existing.setRevoked(true);
            refreshTokenRepository.save(existing);
            throw ApiException.invalidToken("Refresh token has expired. Please sign in again.");
        }

        User user = existing.getUser();
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new ApiException(ErrorCode.ACCOUNT_DISABLED, "User account is not active");
        }

        existing.setRevoked(true);
        refreshTokenRepository.save(existing);

        List<CompanyMembership> memberships = List.of();
        UUID targetCompanyId = null;

        if (user.getUserType() == UserType.COMPANY_USER) {
            memberships = membershipRepository.findActiveMembershipsWithRoles(
                    user.getId(), MembershipStatus.ACTIVE, CompanyStatus.ACTIVE
            );
            UUID requestedCompanyId = request.getCompanyId() != null
                    ? request.getCompanyId()
                    : (existing.getCompany() != null ? existing.getCompany().getId() : null);

            if (requestedCompanyId != null) {
                boolean validMembership = memberships.stream()
                        .anyMatch(m -> m.getCompany().getId().equals(requestedCompanyId));
                if (!validMembership) {
                    throw ApiException.tenantDenied("User does not have active access to the requested company");
                }
                targetCompanyId = requestedCompanyId;
            } else if (memberships.size() == 1) {
                targetCompanyId = memberships.get(0).getCompany().getId();
            }
        }

        return issueTokensForUser(user, targetCompanyId, existing.getTokenFamily(), memberships, false);
    }

    @Transactional
    public void logout(LogoutRequest request, UserPrincipal principal, String ipAddress) {
        String tokenHash = sha256(request.getRefreshToken());
        refreshTokenRepository.findByTokenHashWithUser(tokenHash).ifPresent(token -> {
            if (principal == null || token.getUser().getId().equals(principal.getId())) {
                token.setRevoked(true);
                refreshTokenRepository.save(token);
            }
        });

        if (principal != null) {
            auditService.log(
                    principal.getActiveCompanyId(),
                    principal.getId(),
                    principal.getEmail(),
                    "USER_LOGOUT",
                    "USER",
                    principal.getId().toString(),
                    "User logged out and refresh token revoked",
                    ipAddress
            );
        }
    }

    @Transactional
    public CurrentUserResponse updateCurrentUserProfile(UserPrincipal principal, String fullName, String phone) {
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));
        if (fullName != null && !fullName.isBlank()) {
            user.setFullName(fullName.trim());
        }
        if (phone != null) {
            user.setPhone(phone.isBlank() ? null : phone.trim());
        }
        userRepository.save(user);
        return getCurrentUser(principal);
    }

    @Transactional(readOnly = true)
    public CurrentUserResponse getCurrentUser(UserPrincipal principal) {
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));

        List<MembershipSummaryDto> membershipSummaries = List.of();
        if (user.getUserType() == UserType.COMPANY_USER) {
            membershipSummaries = membershipRepository
                    .findActiveMembershipsWithRoles(user.getId(), MembershipStatus.ACTIVE, CompanyStatus.ACTIVE)
                    .stream()
                    .map(this::toMembershipSummary)
                    .toList();
        }

        return CurrentUserResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .phone(user.getPhone())
                .userType(user.getUserType())
                .status(user.getStatus())
                .activeCompanyId(principal.getActiveCompanyId())
                .roles(principal.getRoleCodes())
                .permissions(principal.getPermissionCodes())
                .memberships(membershipSummaries)
                .build();
    }

    private AuthResponse issueTokensForUser(
            User user,
            UUID activeCompanyId,
            UUID tokenFamily,
            List<CompanyMembership> memberships,
            boolean requiresCompanySelection
    ) {
        UserPrincipal principal = userDetailsService.loadPrincipalById(user.getId(), activeCompanyId);
        String accessToken = jwtTokenProvider.generateAccessToken(
                user.getId(), user.getEmail(), user.getUserType(), activeCompanyId
        );

        String rawRefreshToken = generateOpaqueToken();
        Company activeCompanyRef = activeCompanyId != null
                ? memberships.stream()
                        .map(CompanyMembership::getCompany)
                        .filter(c -> c.getId().equals(activeCompanyId))
                        .findFirst()
                        .orElse(null)
                : null;

        RefreshToken refreshTokenEntity = RefreshToken.builder()
                .user(user)
                .company(activeCompanyRef)
                .tokenHash(sha256(rawRefreshToken))
                .tokenFamily(tokenFamily)
                .revoked(false)
                .expiresAt(Instant.now().plusMillis(jwtProperties.getRefreshTokenExpirationMs()))
                .createdAt(Instant.now())
                .build();
        refreshTokenRepository.save(refreshTokenEntity);

        List<MembershipSummaryDto> membershipDtos = memberships.stream()
                .map(this::toMembershipSummary)
                .toList();

        CurrentUserResponse userDto = CurrentUserResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .phone(user.getPhone())
                .userType(user.getUserType())
                .status(user.getStatus())
                .activeCompanyId(activeCompanyId)
                .roles(principal.getRoleCodes())
                .permissions(principal.getPermissionCodes())
                .memberships(membershipDtos)
                .build();

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(rawRefreshToken)
                .tokenType("Bearer")
                .expiresInSeconds(jwtProperties.getAccessTokenExpirationMs() / 1000)
                .requiresCompanySelection(requiresCompanySelection)
                .activeCompanyId(activeCompanyId)
                .user(userDto)
                .memberships(membershipDtos)
                .build();
    }

    private MembershipSummaryDto toMembershipSummary(CompanyMembership membership) {
        return MembershipSummaryDto.builder()
                .companyId(membership.getCompany().getId())
                .companyName(membership.getCompany().getName())
                .companySlug(membership.getCompany().getSlug())
                .defaultCompany(membership.isDefaultCompany())
                .roles(membership.getRoles().stream().map(Role::getCode).collect(Collectors.toSet()))
                .build();
    }

    @Transactional(readOnly = true)
    public ActivationTokenInfoResponse validateActivationToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw ApiException.badRequest("Activation token is required");
        }
        EmployeeActivationToken token = activationTokenRepository.findByTokenHash(sha256(rawToken.trim()))
                .orElseThrow(() -> ApiException.badRequest("Invalid activation link"));
        if (token.getUsedAt() != null) {
            throw ApiException.badRequest("This activation link has already been used");
        }
        if (token.getExpiresAt().isBefore(Instant.now())) {
            throw ApiException.badRequest("This activation link has expired. Please contact HR for a new activation link.");
        }
        return ActivationTokenInfoResponse.builder()
                .valid(true)
                .officialEmail(token.getUser().getEmail())
                .fullName(token.getUser().getFullName())
                .employeeId(token.getMembership().getEmployeeId())
                .companyName(token.getCompany().getName())
                .designation(token.getMembership().getDesignation())
                .expiresAt(token.getExpiresAt())
                .build();
    }

    @Transactional
    public ActivateAccountResponse activateAccount(ActivateAccountRequest request, String ipAddress) {
        EmployeeActivationToken token = activationTokenRepository.findByTokenHash(sha256(request.getToken().trim()))
                .orElseThrow(() -> ApiException.badRequest("Invalid activation link"));
        if (token.getUsedAt() != null) {
            throw ApiException.badRequest("This activation link has already been used");
        }
        Instant now = Instant.now();
        if (token.getExpiresAt().isBefore(now)) {
            throw ApiException.badRequest("This activation link has expired. Please contact HR for a new activation link.");
        }

        User user = token.getUser();
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        user.setStatus(UserStatus.ACTIVE);
        user.setEmailVerified(true);
        userRepository.save(user);

        CompanyMembership membership = token.getMembership();
        membership.setAccountActivationStatus("ACTIVATED");
        membership.setStatus(MembershipStatus.ACTIVE);
        if (membership.getJoinedAt() == null) {
            membership.setJoinedAt(now);
        }
        membershipRepository.save(membership);

        List<OnboardingRecord> onboardings = onboardingRecordRepository.findAllByOwnerUserIdOrderByCreatedAtDesc(user.getId());
        for (OnboardingRecord rec : onboardings) {
            rec.setActivationStatus(EmployeeActivationStatus.ACTIVATED);
            if (rec.getActivatedAt() == null) {
                rec.setActivatedAt(now);
            }
            if (rec.getLifecycleStage() == OnboardingLifecycleStage.OFFER_ACCEPTED) {
                rec.setLifecycleStage(OnboardingLifecycleStage.PRE_JOINING);
            }
            if (rec.getStatus() == OnboardingStatus.NOT_STARTED) {
                rec.setStatus(OnboardingStatus.IN_PROGRESS);
            }
            onboardingRecordRepository.save(rec);
        }

        token.setUsedAt(now);
        activationTokenRepository.save(token);

        auditService.log(
                token.getCompany().getId(),
                user.getId(),
                user.getEmail(),
                "EMPLOYEE_ACCOUNT_ACTIVATED",
                "USER",
                user.getId().toString(),
                "Employee activated official account (" + membership.getEmployeeId() + ")",
                ipAddress
        );

        return ActivateAccountResponse.builder()
                .officialEmail(user.getEmail())
                .fullName(user.getFullName())
                .employeeId(membership.getEmployeeId())
                .companyName(token.getCompany().getName())
                .activatedAt(now)
                .build();
    }

    @Transactional
    public void changePassword(UserPrincipal principal, ChangePasswordRequest request, String ipAddress) {
        if (principal == null) {
            throw ApiException.unauthorized("Authentication required");
        }
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User account not found"));

        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("Current password is incorrect");
        }
        if (!request.getNewPassword().equals(request.getConfirmNewPassword())) {
            throw ApiException.badRequest("New password and confirm password do not match");
        }
        if (passwordEncoder.matches(request.getNewPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("New password must be different from your current password");
        }
        validatePasswordComplexity(request.getNewPassword());

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);

        // Invalidate existing refresh tokens across all sessions after password change
        refreshTokenRepository.revokeAllForUser(user.getId());

        auditService.log(
                principal.getActiveCompanyId(),
                user.getId(),
                user.getEmail(),
                "PASSWORD_CHANGED",
                "USER",
                user.getId().toString(),
                "User changed account password",
                ipAddress
        );
    }

    private void validatePasswordComplexity(String password) {
        if (password == null || password.length() < 8) {
            throw ApiException.badRequest("New password must be at least 8 characters long");
        }
        boolean hasUpper = password.chars().anyMatch(Character::isUpperCase);
        boolean hasLower = password.chars().anyMatch(Character::isLowerCase);
        boolean hasDigit = password.chars().anyMatch(Character::isDigit);
        boolean hasSpecial = password.chars().anyMatch(ch -> !Character.isLetterOrDigit(ch));
        if (!hasUpper || !hasLower || !hasDigit || !hasSpecial) {
            throw ApiException.badRequest("Password must contain uppercase, lowercase, a number, and a special character");
        }
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[48];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", e);
        }
    }
}
