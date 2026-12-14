package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingStageRepository extends JpaRepository<OnboardingStage, UUID> {
    List<OnboardingStage> findAllByCompanyIdOrderBySortOrderAscCreatedAtAsc(UUID companyId);
    List<OnboardingStage> findAllByCompanyIdAndTemplateIsNullOrderBySortOrderAscCreatedAtAsc(UUID companyId);
    List<OnboardingStage> findAllByCompanyIdAndTemplateIdOrderBySortOrderAscCreatedAtAsc(UUID companyId, UUID templateId);
    List<OnboardingStage> findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(UUID companyId);
    List<OnboardingStage> findAllByCompanyIdAndTemplateIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(UUID companyId, UUID templateId);
    List<OnboardingStage> findAllByCompanyIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(UUID companyId);
    Optional<OnboardingStage> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<OnboardingStage> findByCompanyIdAndCodeIgnoreCase(UUID companyId, String code);
    Optional<OnboardingStage> findByCompanyIdAndTemplateIdAndCodeIgnoreCase(UUID companyId, UUID templateId, String code);
    Optional<OnboardingStage> findByCompanyIdAndTemplateIsNullAndCodeIgnoreCase(UUID companyId, String code);
}
