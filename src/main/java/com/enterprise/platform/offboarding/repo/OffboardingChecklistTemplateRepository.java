package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingChecklistTemplate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OffboardingChecklistTemplateRepository extends JpaRepository<OffboardingChecklistTemplate, UUID> {
    List<OffboardingChecklistTemplate> findAllByCompanyIdOrderByCategoryAscSortOrderAscCreatedAtAsc(UUID companyId);
    List<OffboardingChecklistTemplate> findAllByCompanyIdAndEnabledTrueOrderByCategoryAscSortOrderAscCreatedAtAsc(UUID companyId);
    Optional<OffboardingChecklistTemplate> findByIdAndCompanyId(UUID id, UUID companyId);
    long countByCompanyId(UUID companyId);
}
