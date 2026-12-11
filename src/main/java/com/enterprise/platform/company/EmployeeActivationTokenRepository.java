package com.enterprise.platform.company;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface EmployeeActivationTokenRepository extends JpaRepository<EmployeeActivationToken, UUID> {
    Optional<EmployeeActivationToken> findByTokenHash(String tokenHash);
}
