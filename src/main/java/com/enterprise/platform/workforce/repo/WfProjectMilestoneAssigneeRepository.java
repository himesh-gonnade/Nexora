package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfProjectMilestoneAssignee;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface WfProjectMilestoneAssigneeRepository extends JpaRepository<WfProjectMilestoneAssignee, UUID> {
    List<WfProjectMilestoneAssignee> findAllByMilestoneIdOrderByAssignedAtAsc(UUID milestoneId);
    List<WfProjectMilestoneAssignee> findAllByMilestoneIdInOrderByAssignedAtAsc(Collection<UUID> milestoneIds);
    List<WfProjectMilestoneAssignee> findAllByCompanyIdAndMembershipId(UUID companyId, UUID membershipId);
    boolean existsByMilestoneIdAndMembershipId(UUID milestoneId, UUID membershipId);
    void deleteByMilestoneId(UUID milestoneId);
}
