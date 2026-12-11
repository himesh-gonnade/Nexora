package com.enterprise.platform.onboarding;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OnboardingRecordRepository extends JpaRepository<OnboardingRecord, UUID> {
    List<OnboardingRecord> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<OnboardingRecord> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<OnboardingRecord> findByOfferId(UUID offerId);
    List<OnboardingRecord> findAllByCandidateUserIdOrderByCreatedAtDesc(UUID candidateUserId);
    Optional<OnboardingRecord> findByIdAndCandidateUserId(UUID id, UUID candidateUserId);

    @Query("""
        SELECT r FROM OnboardingRecord r
        WHERE r.candidateUser.id = :userId OR r.employeeUser.id = :userId
        ORDER BY r.createdAt DESC
        """)
    List<OnboardingRecord> findAllByOwnerUserIdOrderByCreatedAtDesc(@Param("userId") UUID userId);

    @Query("""
        SELECT r FROM OnboardingRecord r
        WHERE r.id = :id AND (r.candidateUser.id = :userId OR r.employeeUser.id = :userId)
        """)
    Optional<OnboardingRecord> findByIdAndOwnerUserId(@Param("id") UUID id, @Param("userId") UUID userId);

    List<OnboardingRecord> findAllByCompanyIdAndReportingManagerIdOrderByCreatedAtDesc(UUID companyId, UUID reportingManagerId);

    boolean existsByOfferId(UUID offerId);
}
