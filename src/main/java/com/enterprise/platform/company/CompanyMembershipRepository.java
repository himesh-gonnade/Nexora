package com.enterprise.platform.company;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CompanyMembershipRepository extends JpaRepository<CompanyMembership, UUID> {

    @Query("""
        SELECT DISTINCT m FROM CompanyMembership m
        JOIN FETCH m.company c
        LEFT JOIN FETCH m.roles r
        LEFT JOIN FETCH r.permissions p
        LEFT JOIN FETCH m.extraPermissions ep
        WHERE m.user.id = :userId AND m.status = :status AND c.status = :companyStatus
        """)
    List<CompanyMembership> findActiveMembershipsWithRoles(
            @Param("userId") UUID userId,
            @Param("status") MembershipStatus status,
            @Param("companyStatus") CompanyStatus companyStatus
    );

    @Query("""
        SELECT DISTINCT m FROM CompanyMembership m
        JOIN FETCH m.company c
        LEFT JOIN FETCH m.roles r
        LEFT JOIN FETCH r.permissions p
        LEFT JOIN FETCH m.extraPermissions ep
        WHERE m.user.id = :userId AND m.company.id = :companyId
        """)
    Optional<CompanyMembership> findByUserIdAndCompanyIdWithRoles(
            @Param("userId") UUID userId,
            @Param("companyId") UUID companyId
    );

    List<CompanyMembership> findAllByCompanyId(UUID companyId);
    Optional<CompanyMembership> findByIdAndCompanyId(UUID id, UUID companyId);
    List<CompanyMembership> findAllByCompanyIdAndReportingManagerId(UUID companyId, UUID reportingManagerId);
    boolean existsByCompanyIdAndEmployeeIdIgnoreCase(UUID companyId, String employeeId);
    boolean existsBySourceOfferId(UUID sourceOfferId);
    Optional<CompanyMembership> findBySourceOfferId(UUID sourceOfferId);
    boolean existsBySourceCandidateRecordId(UUID sourceCandidateRecordId);
    Optional<CompanyMembership> findBySourceCandidateRecordId(UUID sourceCandidateRecordId);
    long countByCompanyId(UUID companyId);
}
