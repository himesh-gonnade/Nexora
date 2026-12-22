package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfProjectMilestone;
import com.enterprise.platform.workforce.model.WorkforceEnums.MilestoneStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfProjectMilestoneRepository extends JpaRepository<WfProjectMilestone, UUID> {
    List<WfProjectMilestone> findAllByProjectIdOrderByDueDateAscCreatedAtAsc(UUID projectId);
    List<WfProjectMilestone> findAllByCompanyIdAndMembershipIdAndStatus(UUID companyId, UUID membershipId, MilestoneStatus status);
    List<WfProjectMilestone> findAllByCompanyIdAndMembershipId(UUID companyId, UUID membershipId);
    List<WfProjectMilestone> findAllByPayrollRecordId(UUID payrollRecordId);
    Optional<WfProjectMilestone> findByIdAndCompanyId(UUID id, UUID companyId);
}
