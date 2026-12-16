package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfPayrollRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfPayrollRecordRepository extends JpaRepository<WfPayrollRecord, UUID> {

    interface PeriodSummaryView {
        UUID getPeriodId();
        long getEmployeeCount();
        BigDecimal getTotalNetSalary();
    }

    List<WfPayrollRecord> findAllByPeriodIdOrderByCreatedAtAsc(UUID periodId);
    List<WfPayrollRecord> findAllByCompanyIdAndMembershipIdOrderByCreatedAtDesc(UUID companyId, UUID membershipId);
    Optional<WfPayrollRecord> findByPeriodIdAndMembershipId(UUID periodId, UUID membershipId);
    Optional<WfPayrollRecord> findByIdAndCompanyId(UUID id, UUID companyId);

    @Query("""
            SELECT r.period.id AS periodId,
                   COUNT(r) AS employeeCount,
                   COALESCE(SUM(r.netSalary), 0) AS totalNetSalary
            FROM WfPayrollRecord r
            WHERE r.period.id IN :periodIds
            GROUP BY r.period.id
            """)
    List<PeriodSummaryView> findPeriodSummariesByPeriodIdIn(@Param("periodIds") Collection<UUID> periodIds);
}
