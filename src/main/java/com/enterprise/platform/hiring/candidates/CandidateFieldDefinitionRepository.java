package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateFieldDefinitionRepository extends JpaRepository<CandidateFieldDefinition, UUID> {
    List<CandidateFieldDefinition> findAllByCompanyIdAndDeletedFalseOrderByDisplayOrderAscCreatedAtAsc(UUID companyId);
    Optional<CandidateFieldDefinition> findByIdAndCompanyIdAndDeletedFalse(UUID id, UUID companyId);
    boolean existsByCompanyIdAndFieldNameIgnoreCaseAndDeletedFalse(UUID companyId, String fieldName);
}
