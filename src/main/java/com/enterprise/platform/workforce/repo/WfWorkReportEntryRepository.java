package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfWorkReportEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

    @Query("SELECT e.task.id, COUNT(e) FROM WfWorkReportEntry e WHERE e.company.id = :companyId AND e.task.id IN :taskIds GROUP BY e.task.id")
    List<Object[]> countByTaskIdsAndCompanyId(@Param("companyId") UUID companyId, @Param("taskIds") Collection<UUID> taskIds);

    Optional<WfWorkReportEntry> findByIdAndCompanyId(UUID id, UUID companyId);
}
