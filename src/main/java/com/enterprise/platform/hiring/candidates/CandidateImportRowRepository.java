package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateImportRowRepository extends JpaRepository<CandidateImportRow, UUID> {
    List<CandidateImportRow> findAllByImportJobIdAndCompanyIdOrderByRowNumberAsc(UUID importJobId, UUID companyId);
    Optional<CandidateImportRow> findByIdAndCompanyId(UUID id, UUID companyId);
}
