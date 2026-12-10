package com.enterprise.platform.hiring.candidates;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TalentPoolRepository extends JpaRepository<TalentPool, UUID> {
    List<TalentPool> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<TalentPool> findByIdAndCompanyId(UUID id, UUID companyId);
}
