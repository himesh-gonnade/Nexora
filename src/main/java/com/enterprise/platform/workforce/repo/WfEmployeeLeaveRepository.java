package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfEmployeeLeave;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfEmployeeLeaveRepository extends JpaRepository<WfEmployeeLeave, UUID> {
    List<WfEmployeeLeave> findAllByCompanyIdOrderByStartDateDesc(UUID companyId);
    List<WfEmployeeLeave> findAllByCompanyIdAndMembershipIdOrderByStartDateDesc(UUID companyId, UUID membershipId);
    List<WfEmployeeLeave> findAllByCompanyIdAndMembershipIdAndStartDateLessThanEqualAndEndDateGreaterThanEqual(
            UUID companyId, UUID membershipId, LocalDate date1, LocalDate date2);
    Optional<WfEmployeeLeave> findByIdAndCompanyId(UUID id, UUID companyId);
}
