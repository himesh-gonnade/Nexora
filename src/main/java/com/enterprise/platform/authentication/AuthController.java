package com.enterprise.platform.authentication;

import com.enterprise.platform.authentication.dto.ActivationDtos.*;
import com.enterprise.platform.authentication.dto.AuthResponse;
import com.enterprise.platform.authentication.dto.CandidateRegisterRequest;
import com.enterprise.platform.authentication.dto.ChangePasswordRequest;
import com.enterprise.platform.authentication.dto.CurrentUserResponse;
import com.enterprise.platform.authentication.dto.LoginRequest;
import com.enterprise.platform.authentication.dto.LogoutRequest;
import com.enterprise.platform.authentication.dto.RefreshTokenRequest;
import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication", description = "Centralized authentication, registration, token refresh, and current user endpoints")
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register/candidate")
    @Operation(summary = "Register a new Candidate account (public self-registration)")
    public ResponseEntity<ApiResponse<AuthResponse>> registerCandidate(
            @Valid @RequestBody CandidateRegisterRequest request,
            HttpServletRequest httpRequest
    ) {
        AuthResponse response = authService.registerCandidate(request, resolveClientIp(httpRequest));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Candidate account registered successfully", response));
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate any user type (Super Admin, Company Admin, HR, Candidate)")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest
    ) {
        AuthResponse response = authService.login(request, resolveClientIp(httpRequest));
        return ResponseEntity.ok(ApiResponse.ok("Login successful", response));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Rotate refresh token and issue new access/refresh tokens")
    public ResponseEntity<ApiResponse<AuthResponse>> refresh(
            @Valid @RequestBody RefreshTokenRequest request,
            HttpServletRequest httpRequest
    ) {
        AuthResponse response = authService.refresh(request, resolveClientIp(httpRequest));
        return ResponseEntity.ok(ApiResponse.ok("Token refreshed successfully", response));
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke refresh token and log out")
    public ResponseEntity<ApiResponse<Void>> logout(
            @Valid @RequestBody LogoutRequest request,
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        authService.logout(request, principal, resolveClientIp(httpRequest));
        return ResponseEntity.ok(ApiResponse.ok("Logged out successfully", null));
    }

    @GetMapping("/activate/validate")
    @Operation(summary = "Validate an employee account activation link token")
    public ResponseEntity<ApiResponse<ActivationTokenInfoResponse>> validateActivationToken(
            @RequestParam("token") String token
    ) {
        return ResponseEntity.ok(ApiResponse.ok(authService.validateActivationToken(token)));
    }

    @PostMapping("/activate")
    @Operation(summary = "Activate an employee account and set initial password")
    public ResponseEntity<ApiResponse<ActivateAccountResponse>> activateAccount(
            @Valid @RequestBody ActivateAccountRequest request,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Account activated successfully. You can now log in with your official company email.",
                authService.activateAccount(request, resolveClientIp(httpRequest))
        ));
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user profile, roles, permissions, and company memberships")
    public ResponseEntity<ApiResponse<CurrentUserResponse>> me(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        CurrentUserResponse response = authService.getCurrentUser(principal);
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    @PutMapping("/me")
    @Operation(summary = "Update current authenticated user's own profile details")
    public ResponseEntity<ApiResponse<CurrentUserResponse>> updateMe(
            @RequestBody java.util.Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        CurrentUserResponse response = authService.updateCurrentUserProfile(
                principal,
                body != null ? body.get("fullName") : null,
                body != null ? body.get("phone") : null
        );
        return ResponseEntity.ok(ApiResponse.ok("Profile updated", response));
    }

    @PostMapping("/change-password")
    @Operation(summary = "Change current authenticated user's password")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        authService.changePassword(principal, request, resolveClientIp(httpRequest));
        return ResponseEntity.ok(ApiResponse.ok("Password changed successfully", null));
    }

    private String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
