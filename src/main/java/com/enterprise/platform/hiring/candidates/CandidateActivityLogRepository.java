package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CandidateActivityLogRepository extends JpaRepository<CandidateActivityLog, UUID> {
    List<CandidateActivityLog> findAllByCandidateIdAndCompanyIdOrderByCreatedAtDesc(UUID candidateId, UUID companyId);
}
