package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfAttendancePolicy;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface WfAttendancePolicyRepository extends JpaRepository<WfAttendancePolicy, UUID> {
    Optional<WfAttendancePolicy> findByCompanyId(UUID companyId);
}
