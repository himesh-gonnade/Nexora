package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfEmployeeCompensation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfEmployeeCompensationRepository extends JpaRepository<WfEmployeeCompensation, UUID> {
    List<WfEmployeeCompensation> findAllByCompanyIdAndActiveTrueOrderByEffectiveFromDesc(UUID companyId);
    List<WfEmployeeCompensation> findAllByCompanyIdAndMembershipIdOrderByEffectiveFromDesc(UUID companyId, UUID membershipId);
    Optional<WfEmployeeCompensation> findFirstByCompanyIdAndMembershipIdAndActiveTrueOrderByEffectiveFromDesc(UUID companyId, UUID membershipId);
    Optional<WfEmployeeCompensation> findByIdAndCompanyId(UUID id, UUID companyId);
}
