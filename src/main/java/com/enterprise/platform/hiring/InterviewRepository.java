package com.enterprise.platform.hiring;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InterviewRepository extends JpaRepository<Interview, UUID> {
    List<Interview> findAllByCompanyIdOrderByScheduledAtAsc(UUID companyId);
    List<Interview> findAllByCompanyIdAndStatusIn(UUID companyId, Collection<InterviewStatus> statuses);
    Optional<Interview> findByIdAndCompanyId(UUID id, UUID companyId);
    List<Interview> findAllByApplicationCandidateIdOrderByScheduledAtAsc(UUID candidateId);
    List<Interview> findAllByApplicationIdOrderByScheduledAtAsc(UUID applicationId);
}
