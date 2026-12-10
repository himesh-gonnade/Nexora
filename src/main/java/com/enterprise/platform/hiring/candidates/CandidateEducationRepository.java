package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateEducationRepository extends JpaRepository<CandidateEducation, UUID> {
    List<CandidateEducation> findAllByCandidateIdAndCompanyIdOrderByGraduationYearDesc(UUID candidateId, UUID companyId);
    Optional<CandidateEducation> findByIdAndCompanyId(UUID id, UUID companyId);
}
