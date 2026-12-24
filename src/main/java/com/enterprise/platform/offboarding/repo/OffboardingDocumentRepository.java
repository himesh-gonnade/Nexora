package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingDocument;
import com.enterprise.platform.offboarding.model.OffboardingEnums.ExitDocumentType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OffboardingDocumentRepository extends JpaRepository<OffboardingDocument, UUID> {
    List<OffboardingDocument> findAllByOffboardingCaseIdOrderByGeneratedAtDesc(UUID offboardingCaseId);
    List<OffboardingDocument> findAllByResignationRequestIdOrderByGeneratedAtDesc(UUID resignationRequestId);
    Optional<OffboardingDocument> findByIdAndCompanyId(UUID id, UUID companyId);
    boolean existsByOffboardingCaseIdAndDocumentType(UUID offboardingCaseId, ExitDocumentType documentType);
    boolean existsByResignationRequestIdAndDocumentType(UUID resignationRequestId, ExitDocumentType documentType);
}
