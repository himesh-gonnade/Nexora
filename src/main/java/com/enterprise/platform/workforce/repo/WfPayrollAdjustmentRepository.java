package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfPayrollAdjustment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface WfPayrollAdjustmentRepository extends JpaRepository<WfPayrollAdjustment, UUID> {
    List<WfPayrollAdjustment> findAllByPayrollRecordIdOrderByCreatedAtDesc(UUID payrollRecordId);
    List<WfPayrollAdjustment> findAllByPayrollRecordIdInOrderByCreatedAtDesc(Collection<UUID> payrollRecordIds);
}
