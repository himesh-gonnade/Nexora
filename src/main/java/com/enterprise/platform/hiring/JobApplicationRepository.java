package com.enterprise.platform.hiring;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface JobApplicationRepository extends JpaRepository<JobApplication, UUID> {
    List<JobApplication> findAllByCompanyIdOrderByAppliedAtDesc(UUID companyId);
    Optional<JobApplication> findByIdAndCompanyId(UUID id, UUID companyId);
    List<JobApplication> findAllByCandidateIdOrderByAppliedAtDesc(UUID candidateId);
    List<JobApplication> findAllByJobId(UUID jobId);
    boolean existsByJobIdAndCandidateId(UUID jobId, UUID candidateId);
}
