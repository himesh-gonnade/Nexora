package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CandidateProjectRepository extends JpaRepository<CandidateProject, UUID> {
    List<CandidateProject> findAllByCandidateIdAndCompanyIdOrderByCreatedAtAsc(UUID candidateId, UUID companyId);
    void deleteAllByCandidateIdAndCompanyId(UUID candidateId, UUID companyId);
}
