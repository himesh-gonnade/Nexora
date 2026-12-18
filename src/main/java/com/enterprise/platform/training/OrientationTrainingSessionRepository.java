package com.enterprise.platform.training;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OrientationTrainingSessionRepository extends JpaRepository<OrientationTrainingSession, UUID> {
    List<OrientationTrainingSession> findAllByCompanyIdOrderBySessionDateAscStartTimeAsc(UUID companyId);
    Optional<OrientationTrainingSession> findByIdAndCompanyId(UUID id, UUID companyId);
}
