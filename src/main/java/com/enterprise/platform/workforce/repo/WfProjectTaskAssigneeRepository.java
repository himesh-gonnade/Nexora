package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfProjectTaskAssignee;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface WfProjectTaskAssigneeRepository extends JpaRepository<WfProjectTaskAssignee, UUID> {
    List<WfProjectTaskAssignee> findAllByTaskIdOrderByAssignedAtAsc(UUID taskId);
    List<WfProjectTaskAssignee> findAllByTaskIdInOrderByAssignedAtAsc(Collection<UUID> taskIds);
    List<WfProjectTaskAssignee> findAllByCompanyIdAndMembershipId(UUID companyId, UUID membershipId);
    boolean existsByTaskIdAndMembershipId(UUID taskId, UUID membershipId);
    void deleteByTaskId(UUID taskId);
}
