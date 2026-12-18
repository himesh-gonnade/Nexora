package com.enterprise.platform.training;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface OrientationTrainingAssignmentRepository extends JpaRepository<OrientationTrainingAssignment, UUID> {
    List<OrientationTrainingAssignment> findAllBySessionId(UUID sessionId);
    List<OrientationTrainingAssignment> findAllByCompanyIdAndMembershipUserIdOrderBySessionSessionDateAscSessionStartTimeAsc(UUID companyId, UUID userId);
    void deleteAllBySessionId(UUID sessionId);
}
