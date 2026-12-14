package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingFormFieldRepository extends JpaRepository<OnboardingFormField, UUID> {
    List<OnboardingFormField> findAllByCompanyIdOrderBySortOrderAscCreatedAtAsc(UUID companyId);
    List<OnboardingFormField> findAllByCompanyIdAndTemplateIsNullOrderBySortOrderAscCreatedAtAsc(UUID companyId);
    List<OnboardingFormField> findAllByCompanyIdAndTemplateIdOrderBySortOrderAscCreatedAtAsc(UUID companyId, UUID templateId);
    List<OnboardingFormField> findAllByCompanyIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(UUID companyId);
    List<OnboardingFormField> findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(UUID companyId);
    List<OnboardingFormField> findAllByCompanyIdAndTemplateIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(UUID companyId, UUID templateId);
    Optional<OnboardingFormField> findByIdAndCompanyId(UUID id, UUID companyId);
    boolean existsByCompanyIdAndFieldKeyIgnoreCase(UUID companyId, String fieldKey);
    boolean existsByCompanyIdAndTemplateIdAndFieldKeyIgnoreCase(UUID companyId, UUID templateId, String fieldKey);
    boolean existsByCompanyIdAndTemplateIsNullAndFieldKeyIgnoreCase(UUID companyId, String fieldKey);
}
