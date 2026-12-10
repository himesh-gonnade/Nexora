package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateExperienceRepository extends JpaRepository<CandidateExperience, UUID> {
    List<CandidateExperience> findAllByCandidateIdAndCompanyIdOrderByCurrentDescStartDateDesc(UUID candidateId, UUID companyId);
    Optional<CandidateExperience> findByIdAndCompanyId(UUID id, UUID companyId);
}
