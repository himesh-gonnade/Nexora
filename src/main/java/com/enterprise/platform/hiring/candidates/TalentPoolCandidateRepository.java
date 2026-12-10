package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TalentPoolCandidateRepository extends JpaRepository<TalentPoolCandidate, UUID> {
    List<TalentPoolCandidate> findAllByTalentPoolIdAndCompanyId(UUID talentPoolId, UUID companyId);
    List<TalentPoolCandidate> findAllByCandidateIdAndCompanyId(UUID candidateId, UUID companyId);
    Optional<TalentPoolCandidate> findByTalentPoolIdAndCandidateIdAndCompanyId(UUID talentPoolId, UUID candidateId, UUID companyId);
    boolean existsByTalentPoolIdAndCandidateId(UUID talentPoolId, UUID candidateId);
}
