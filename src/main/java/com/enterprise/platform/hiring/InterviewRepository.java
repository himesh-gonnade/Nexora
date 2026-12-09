package com.enterprise.platform.hiring;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InterviewRepository extends JpaRepository<Interview, UUID> {
    List<Interview> findAllByCompanyIdOrderByScheduledAtAsc(UUID companyId);
    Optional<Interview> findByIdAndCompanyId(UUID id, UUID companyId);
    List<Interview> findAllByApplicationCandidateIdOrderByScheduledAtAsc(UUID candidateId);
    List<Interview> findAllByApplicationIdOrderByScheduledAtAsc(UUID applicationId);
}
