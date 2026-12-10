package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateTagRepository extends JpaRepository<CandidateTag, UUID> {
    List<CandidateTag> findAllByCandidateIdAndCompanyIdOrderByTagNameAsc(UUID candidateId, UUID companyId);
    Optional<CandidateTag> findByIdAndCompanyId(UUID id, UUID companyId);
    boolean existsByCandidateIdAndTagNameIgnoreCase(UUID candidateId, String tagName);
}
