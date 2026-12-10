package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OrientationTemplateRepository extends JpaRepository<OrientationTemplate, UUID> {
    List<OrientationTemplate> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<OrientationTemplate> findByIdAndCompanyId(UUID id, UUID companyId);
}
