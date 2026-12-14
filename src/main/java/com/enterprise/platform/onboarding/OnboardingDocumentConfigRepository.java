package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingDocumentConfigRepository extends JpaRepository<OnboardingDocumentConfig, UUID> {
    List<OnboardingDocumentConfig> findAllByCompanyIdOrderByCategoryAscDocumentNameAsc(UUID companyId);
    List<OnboardingDocumentConfig> findAllByCompanyIdAndTemplateIsNullOrderByCategoryAscDocumentNameAsc(UUID companyId);
    List<OnboardingDocumentConfig> findAllByCompanyIdAndTemplateIdOrderByCategoryAscDocumentNameAsc(UUID companyId, UUID templateId);
    List<OnboardingDocumentConfig> findAllByCompanyIdAndActiveTrueOrderByCategoryAscDocumentNameAsc(UUID companyId);
    List<OnboardingDocumentConfig> findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderByCategoryAscDocumentNameAsc(UUID companyId);
    List<OnboardingDocumentConfig> findAllByCompanyIdAndTemplateIdAndActiveTrueOrderByCategoryAscDocumentNameAsc(UUID companyId, UUID templateId);
    Optional<OnboardingDocumentConfig> findByIdAndCompanyId(UUID id, UUID companyId);
}
