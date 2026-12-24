package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingResignationHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface OffboardingResignationHistoryRepository extends JpaRepository<OffboardingResignationHistory, UUID> {
    List<OffboardingResignationHistory> findAllByResignationRequestIdOrderByCreatedAtAsc(UUID resignationRequestId);
}
