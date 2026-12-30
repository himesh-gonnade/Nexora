package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfLeavePolicy;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfLeavePolicyRepository extends JpaRepository<WfLeavePolicy, UUID> {
    List<WfLeavePolicy> findAllByCompanyIdOrderByLeaveTypeAsc(UUID companyId);
    Optional<WfLeavePolicy> findByCompanyIdAndLeaveType(UUID companyId, String leaveType);
}
