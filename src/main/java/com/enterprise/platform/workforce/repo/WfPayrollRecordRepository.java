package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfPayrollRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfPayrollRecordRepository extends JpaRepository<WfPayrollRecord, UUID> {
    List<WfPayrollRecord> findAllByPeriodIdOrderByCreatedAtAsc(UUID periodId);
    List<WfPayrollRecord> findAllByCompanyIdAndMembershipIdOrderByCreatedAtDesc(UUID companyId, UUID membershipId);
    Optional<WfPayrollRecord> findByPeriodIdAndMembershipId(UUID periodId, UUID membershipId);
    Optional<WfPayrollRecord> findByIdAndCompanyId(UUID id, UUID companyId);
}
