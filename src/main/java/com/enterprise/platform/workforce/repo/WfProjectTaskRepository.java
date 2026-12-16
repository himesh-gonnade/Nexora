package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfProjectTask;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfProjectTaskRepository extends JpaRepository<WfProjectTask, UUID> {
    List<WfProjectTask> findAllByProjectIdOrderByCreatedAtAsc(UUID projectId);
    List<WfProjectTask> findAllByCompanyIdAndAssigneeIdOrderByDueDateAsc(UUID companyId, UUID assigneeMembershipId);
    List<WfProjectTask> findAllByCompanyIdAndProjectIsNullOrderByCreatedAtDesc(UUID companyId);
    List<WfProjectTask> findAllByCompanyIdAndProjectIsNullAndAssigneeIdOrderByCreatedAtDesc(UUID companyId, UUID assigneeMembershipId);
    Optional<WfProjectTask> findByIdAndCompanyId(UUID id, UUID companyId);
}
