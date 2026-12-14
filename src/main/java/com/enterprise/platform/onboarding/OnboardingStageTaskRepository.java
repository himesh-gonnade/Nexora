package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingStageTaskRepository extends JpaRepository<OnboardingStageTask, UUID> {
    List<OnboardingStageTask> findAllByCompanyIdOrderBySortOrderAscCreatedAtAsc(UUID companyId);
    List<OnboardingStageTask> findAllByCompanyIdAndTemplateIsNullOrderBySortOrderAscCreatedAtAsc(UUID companyId);
    List<OnboardingStageTask> findAllByCompanyIdAndTemplateIdOrderBySortOrderAscCreatedAtAsc(UUID companyId, UUID templateId);
    List<OnboardingStageTask> findAllByStageIdAndCompanyIdOrderBySortOrderAscCreatedAtAsc(UUID stageId, UUID companyId);
    List<OnboardingStageTask> findAllByCompanyIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(UUID companyId);
    List<OnboardingStageTask> findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(UUID companyId);
    List<OnboardingStageTask> findAllByCompanyIdAndTemplateIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(UUID companyId, UUID templateId);
    Optional<OnboardingStageTask> findByIdAndCompanyId(UUID id, UUID companyId);
    long countByStageIdAndCompanyId(UUID stageId, UUID companyId);
}
