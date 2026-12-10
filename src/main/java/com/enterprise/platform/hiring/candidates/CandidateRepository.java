package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateRepository extends JpaRepository<Candidate, UUID> {
    List<Candidate> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<Candidate> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<Candidate> findByCompanyIdAndEmailIgnoreCase(UUID companyId, String email);
    Optional<Candidate> findFirstByCompanyIdAndPhone(UUID companyId, String phone);
    boolean existsByCompanyIdAndEmailIgnoreCase(UUID companyId, String email);
}
