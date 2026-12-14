package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfDailyWorkReport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfDailyWorkReportRepository extends JpaRepository<WfDailyWorkReport, UUID> {
    Optional<WfDailyWorkReport> findByCompanyIdAndMembershipIdAndWorkDate(UUID companyId, UUID membershipId, LocalDate workDate);
    Optional<WfDailyWorkReport> findByIdAndCompanyId(UUID id, UUID companyId);
    List<WfDailyWorkReport> findAllByCompanyIdAndMembershipIdOrderByWorkDateDesc(UUID companyId, UUID membershipId);
    List<WfDailyWorkReport> findAllByCompanyIdAndMembershipIdAndWorkDateBetweenOrderByWorkDateAsc(UUID companyId, UUID membershipId, LocalDate from, LocalDate to);
    List<WfDailyWorkReport> findAllByCompanyIdAndWorkDateBetweenOrderByWorkDateDesc(UUID companyId, LocalDate from, LocalDate to);
    List<WfDailyWorkReport> findAllByCompanyIdOrderByWorkDateDesc(UUID companyId);
}
