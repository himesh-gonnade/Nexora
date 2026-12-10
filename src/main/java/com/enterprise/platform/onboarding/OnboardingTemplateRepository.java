package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingTemplateRepository extends JpaRepository<OnboardingTemplate, UUID> {
    List<OnboardingTemplate> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<OnboardingTemplate> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<OnboardingTemplate> findFirstByCompanyIdAndDefaultTemplateTrueAndActiveTrue(UUID companyId);
}
