package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CandidateNoteRepository extends JpaRepository<CandidateNote, UUID> {
    List<CandidateNote> findAllByCandidateIdAndCompanyIdOrderByCreatedAtDesc(UUID candidateId, UUID companyId);
}
