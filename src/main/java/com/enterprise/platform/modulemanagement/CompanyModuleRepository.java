package com.enterprise.platform.modulemanagement;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CompanyModuleRepository extends JpaRepository<CompanyModule, UUID> {

    @Query("SELECT cm FROM CompanyModule cm JOIN FETCH cm.module WHERE cm.company.id = :companyId")
    List<CompanyModule> findAllByCompanyIdWithModule(@Param("companyId") UUID companyId);

    Optional<CompanyModule> findByCompanyIdAndModuleCode(UUID companyId, String moduleCode);

    boolean existsByCompanyIdAndModuleCodeAndEnabledTrue(UUID companyId, String moduleCode);
}
