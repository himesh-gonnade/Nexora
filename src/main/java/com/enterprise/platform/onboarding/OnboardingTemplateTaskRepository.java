package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingTemplateTaskRepository extends JpaRepository<OnboardingTemplateTask, UUID> {
    List<OnboardingTemplateTask> findAllByTemplateIdAndCompanyIdOrderBySortOrderAscCreatedAtAsc(UUID templateId, UUID companyId);
    Optional<OnboardingTemplateTask> findByIdAndCompanyId(UUID id, UUID companyId);
}
