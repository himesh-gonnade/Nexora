package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfLeaveCredit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfLeaveCreditRepository extends JpaRepository<WfLeaveCredit, UUID> {
    List<WfLeaveCredit> findAllByCompanyIdAndMembershipIdAndCreditYear(UUID companyId, UUID membershipId, int creditYear);
    List<WfLeaveCredit> findAllByCompanyIdAndMembershipId(UUID companyId, UUID membershipId);
    Optional<WfLeaveCredit> findByCompanyIdAndMembershipIdAndLeaveTypeAndPeriodKey(
            UUID companyId, UUID membershipId, String leaveType, String periodKey);
    boolean existsByCompanyIdAndMembershipIdAndLeaveTypeAndPeriodKey(
            UUID companyId, UUID membershipId, String leaveType, String periodKey);
}
