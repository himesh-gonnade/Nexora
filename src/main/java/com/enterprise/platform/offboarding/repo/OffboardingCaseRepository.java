package com.enterprise.platform.offboarding.repo;

import com.enterprise.platform.offboarding.model.OffboardingCase;
import com.enterprise.platform.offboarding.model.OffboardingEnums.OffboardingStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OffboardingCaseRepository extends JpaRepository<OffboardingCase, UUID> {
    List<OffboardingCase> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<OffboardingCase> findByIdAndCompanyId(UUID id, UUID companyId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM OffboardingCase c WHERE c.id = :id AND c.company.id = :companyId")
    Optional<OffboardingCase> findByIdAndCompanyIdForUpdate(@Param("id") UUID id, @Param("companyId") UUID companyId);
    Optional<OffboardingCase> findFirstByCompanyIdAndMembershipIdAndStatusInOrderByCreatedAtDesc(
            UUID companyId, UUID membershipId, Collection<OffboardingStatus> statuses);
    Optional<OffboardingCase> findFirstByCompanyIdAndEmployeeUserIdOrderByCreatedAtDesc(UUID companyId, UUID employeeUserId);
    boolean existsByCompanyIdAndMembershipIdAndStatusIn(UUID companyId, UUID membershipId, Collection<OffboardingStatus> statuses);
}
