package com.enterprise.platform.hiring;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface JobOpeningRepository extends JpaRepository<JobOpening, UUID> {
    List<JobOpening> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<JobOpening> findByIdAndCompanyId(UUID id, UUID companyId);
    List<JobOpening> findAllByStatusOrderByPublishedAtDesc(JobStatus status);
}
