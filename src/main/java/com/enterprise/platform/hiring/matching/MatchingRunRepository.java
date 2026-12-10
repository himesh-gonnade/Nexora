package com.enterprise.platform.hiring.matching;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MatchingRunRepository extends JpaRepository<MatchingRun, UUID> {
    List<MatchingRun> findAllByCompanyIdAndJobIdOrderByRunVersionDesc(UUID companyId, UUID jobId);
    Optional<MatchingRun> findFirstByCompanyIdAndJobIdOrderByRunVersionDesc(UUID companyId, UUID jobId);
    Optional<MatchingRun> findByIdAndCompanyId(UUID id, UUID companyId);
}
