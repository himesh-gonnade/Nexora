package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateResumeRepository extends JpaRepository<CandidateResume, UUID> {
    List<CandidateResume> findAllByCandidateIdAndCompanyIdOrderByUploadedAtDesc(UUID candidateId, UUID companyId);
    Optional<CandidateResume> findFirstByCandidateIdAndCompanyIdAndPrimaryTrue(UUID candidateId, UUID companyId);
    Optional<CandidateResume> findByIdAndCompanyId(UUID id, UUID companyId);
}
