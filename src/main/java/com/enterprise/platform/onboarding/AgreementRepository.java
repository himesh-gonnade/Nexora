package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AgreementRepository extends JpaRepository<Agreement, UUID> {
    List<Agreement> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<Agreement> findAllByCompanyIdAndActiveTrueOrderByCreatedAtDesc(UUID companyId);
    Optional<Agreement> findByIdAndCompanyId(UUID id, UUID companyId);
}
