package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfPayrollPeriod;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfPayrollPeriodRepository extends JpaRepository<WfPayrollPeriod, UUID> {
    List<WfPayrollPeriod> findAllByCompanyIdOrderByStartDateDesc(UUID companyId);
    Optional<WfPayrollPeriod> findByIdAndCompanyId(UUID id, UUID companyId);
    Optional<WfPayrollPeriod> findByCompanyIdAndStartDateAndEndDate(UUID companyId, LocalDate start, LocalDate end);
}
