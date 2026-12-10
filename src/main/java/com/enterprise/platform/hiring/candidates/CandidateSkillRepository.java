package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateSkillRepository extends JpaRepository<CandidateSkill, UUID> {
    List<CandidateSkill> findAllByCandidateIdAndCompanyIdOrderByPrimaryDescSkillNameAsc(UUID candidateId, UUID companyId);
    Optional<CandidateSkill> findByIdAndCompanyId(UUID id, UUID companyId);
}
