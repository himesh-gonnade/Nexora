package com.enterprise.platform.hiring;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OfferLetterRepository extends JpaRepository<OfferLetter, UUID> {
    List<OfferLetter> findAllByCompanyIdOrderBySentAtDesc(UUID companyId);
    Optional<OfferLetter> findByIdAndCompanyId(UUID id, UUID companyId);
    List<OfferLetter> findAllByApplicationCandidateIdOrderBySentAtDesc(UUID candidateId);
    Optional<OfferLetter> findByApplicationId(UUID applicationId);
    boolean existsByCompanyIdAndApplicationCandidateIdAndStatusAndIdNot(UUID companyId, UUID candidateId, OfferStatus status, UUID offerId);
    List<OfferLetter> findAllByCompanyIdAndApplicationCandidateIdAndStatusAndIdNot(UUID companyId, UUID candidateId, OfferStatus status, UUID offerId);
}
