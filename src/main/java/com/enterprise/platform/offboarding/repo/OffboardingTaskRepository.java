package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingEnums.OffboardingCategory;
import com.enterprise.platform.offboarding.model.OffboardingEnums.OffboardingTaskStatus;
import com.enterprise.platform.offboarding.model.OffboardingTask;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OffboardingTaskRepository extends JpaRepository<OffboardingTask, UUID> {
    List<OffboardingTask> findAllByOffboardingCaseIdOrderBySortOrderAscCreatedAtAsc(UUID caseId);
    List<OffboardingTask> findAllByOffboardingCaseIdInOrderBySortOrderAscCreatedAtAsc(Collection<UUID> caseIds);
    List<OffboardingTask> findAllByCompanyIdAndAssignedToUserIdOrderByDueDateAscCreatedAtDesc(UUID companyId, UUID userId);
    Optional<OffboardingTask> findByIdAndCompanyId(UUID id, UUID companyId);
    long countByCompanyIdAndCategoryAndStatusIn(UUID companyId, OffboardingCategory category, Collection<OffboardingTaskStatus> statuses);
}
