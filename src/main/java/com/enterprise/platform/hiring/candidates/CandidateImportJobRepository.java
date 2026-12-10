package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateImportJobRepository extends JpaRepository<CandidateImportJob, UUID> {
    List<CandidateImportJob> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<CandidateImportJob> findByIdAndCompanyId(UUID id, UUID companyId);
}
