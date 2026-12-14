package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfWorkReportAmendment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WfWorkReportAmendmentRepository extends JpaRepository<WfWorkReportAmendment, UUID> {
    List<WfWorkReportAmendment> findAllByReportIdOrderByAmendedAtDesc(UUID reportId);
}
