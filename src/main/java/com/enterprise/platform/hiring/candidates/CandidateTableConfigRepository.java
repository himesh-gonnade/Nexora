package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CandidateTableConfigRepository extends JpaRepository<CandidateTableConfig, UUID> {
    Optional<CandidateTableConfig> findByCompanyIdAndUserId(UUID companyId, UUID userId);
}
