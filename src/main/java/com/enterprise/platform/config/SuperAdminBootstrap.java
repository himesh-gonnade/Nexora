package com.enterprise.platform.config;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.Arrays;

@Slf4j
@Component
@RequiredArgsConstructor
public class SuperAdminBootstrap implements ApplicationRunner {

    private final SuperAdminBootstrapProperties properties;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final Environment environment;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!properties.isEnabled()) {
            return;
        }
        boolean isProd = Arrays.asList(environment.getActiveProfiles()).contains("prod");
        if (userRepository.existsByUserType(UserType.SUPER_ADMIN)) {
            if (properties.isSyncPassword() && StringUtils.hasText(properties.getPassword())) {
                if (isProd && "SuperAdmin@123!".equals(properties.getPassword())) {
                    throw new IllegalStateException("Default Super Admin password cannot be used in production");
                }
                userRepository.findFirstByUserType(UserType.SUPER_ADMIN).ifPresent(existing -> {
                    if (StringUtils.hasText(properties.getEmail())) {
                        existing.setEmail(properties.getEmail().trim().toLowerCase());
                    }
                    existing.setPasswordHash(passwordEncoder.encode(properties.getPassword()));
                    existing.setStatus(UserStatus.ACTIVE);
                    userRepository.save(existing);
                    log.info("Synchronized Super Admin credentials for: {}", existing.getEmail());
                });
            }
            return;
        }
        if (!StringUtils.hasText(properties.getEmail()) || !StringUtils.hasText(properties.getPassword())) {
            log.warn("Super Admin bootstrap is enabled, but email or password is not configured. Skipping.");
            return;
        }
        if (isProd && "SuperAdmin@123!".equals(properties.getPassword())) {
            throw new IllegalStateException("Default Super Admin password cannot be used in production");
        }

        User superAdmin = User.builder()
                .email(properties.getEmail().trim().toLowerCase())
                .passwordHash(passwordEncoder.encode(properties.getPassword()))
                .fullName(properties.getFullName())
                .userType(UserType.SUPER_ADMIN)
                .status(UserStatus.ACTIVE)
                .emailVerified(true)
                .build();

        User saved = userRepository.save(superAdmin);
        auditService.log(
                null,
                saved.getId(),
                saved.getEmail(),
                "SUPER_ADMIN_BOOTSTRAPPED",
                "USER",
                saved.getId().toString(),
                "Initial platform Super Admin account created via bootstrap configuration",
                "127.0.0.1"
        );
        log.info("Bootstrapped initial Super Admin account: {}", saved.getEmail());
    }
}
