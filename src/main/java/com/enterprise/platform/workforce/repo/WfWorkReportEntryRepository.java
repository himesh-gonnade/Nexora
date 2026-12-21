package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfWorkReportEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfWorkReportEntryRepository extends JpaRepository<WfWorkReportEntry, UUID> {
    List<WfWorkReportEntry> findAllByReportIdOrderByCreatedAtAsc(UUID reportId);
    List<WfWorkReportEntry> findAllByReportIdInOrderByCreatedAtAsc(Collection<UUID> reportIds);
    List<WfWorkReportEntry> findAllByCompanyIdAndApproverUserIdOrderByCreatedAtDesc(UUID companyId, UUID approverUserId);
    List<WfWorkReportEntry> findAllByTaskIdAndCompanyIdOrderByCreatedAtDesc(UUID taskId, UUID companyId);
    long countByTaskIdAndCompanyId(UUID taskId, UUID companyId);
    Optional<WfWorkReportEntry> findByIdAndCompanyId(UUID id, UUID companyId);
}
