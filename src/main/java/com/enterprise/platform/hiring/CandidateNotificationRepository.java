package com.enterprise.platform.hiring;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateNotificationRepository extends JpaRepository<CandidateNotification, UUID> {
    List<CandidateNotification> findAllByCandidateIdOrderByCreatedAtDesc(UUID candidateId);
    long countByCandidateIdAndReadFalse(UUID candidateId);
    Optional<CandidateNotification> findByIdAndCandidateId(UUID id, UUID candidateId);
    boolean existsByDedupKey(String dedupKey);
}
