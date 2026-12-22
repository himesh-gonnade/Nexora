package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfPayrollPeriod;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfPayrollPeriodRepository extends JpaRepository<WfPayrollPeriod, UUID> {
    List<WfPayrollPeriod> findAllByCompanyIdOrderByStartDateDesc(UUID companyId);
    Optional<WfPayrollPeriod> findByIdAndCompanyId(UUID id, UUID companyId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM WfPayrollPeriod p WHERE p.id = :id AND p.company.id = :companyId")
    Optional<WfPayrollPeriod> findByIdAndCompanyIdForUpdate(@Param("id") UUID id, @Param("companyId") UUID companyId);

    Optional<WfPayrollPeriod> findByCompanyIdAndStartDateAndEndDate(UUID companyId, LocalDate start, LocalDate end);
}
