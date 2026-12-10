package com.enterprise.platform.hiring.matching;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateMatchRepository extends JpaRepository<CandidateMatch, UUID> {
    List<CandidateMatch> findAllByRunIdAndCompanyIdOrderByOverallScoreDesc(UUID runId, UUID companyId);
    Optional<CandidateMatch> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<CandidateMatch> findFirstByRunIdAndApplicationIdAndCompanyId(UUID runId, UUID applicationId, UUID companyId);
}
