package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingEnums.ResignationStatus;
import com.enterprise.platform.offboarding.model.OffboardingResignationRequest;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OffboardingResignationRequestRepository extends JpaRepository<OffboardingResignationRequest, UUID> {
    List<OffboardingResignationRequest> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<OffboardingResignationRequest> findAllByCompanyIdAndEmployeeUserIdOrderByCreatedAtDesc(UUID companyId, UUID employeeUserId);
    List<OffboardingResignationRequest> findAllByCompanyIdAndReportingManagerIdOrderByCreatedAtDesc(UUID companyId, UUID reportingManagerId);
    Optional<OffboardingResignationRequest> findByIdAndCompanyId(UUID id, UUID companyId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM OffboardingResignationRequest r WHERE r.id = :id AND r.company.id = :companyId")
    Optional<OffboardingResignationRequest> findByIdAndCompanyIdForUpdate(@Param("id") UUID id, @Param("companyId") UUID companyId);

    boolean existsByCompanyIdAndMembershipIdAndStatusIn(UUID companyId, UUID membershipId, Collection<ResignationStatus> statuses);
    long countByCompanyId(UUID companyId);
    Optional<OffboardingResignationRequest> findByOffboardingCaseId(UUID offboardingCaseId);
}
